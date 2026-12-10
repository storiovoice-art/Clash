import { getArenaConfig } from '../src/logic/ladder/arenaConfig';
import { defaultProgress, JsonStore, KEYS, MemoryKV, normalizeProgress, recordResult } from '../src/logic/ladder/arenaState';
import { applyElo, arenaChange, arenaChangeText, arenaName, arenaOf, arenaProgress, eloGain, eloLoss, expectedScore, rateResult } from '../src/logic/ladder/elo';
import { ArenaService } from '../src/logic/ladder/service';

describe('ELO-Formel', () => {
  it('Erwartungswert', () => {
    expect(expectedScore(1000, 1000)).toBeCloseTo(0.5);
    expect(expectedScore(1400, 1000)).toBeCloseTo(1 / 1.1);
  });

  it('gleiche ELO: etwa +15 und −18', () => {
    expect(eloGain(800, 800)).toBe(15);
    expect(eloLoss(800, 800)).toBe(18);
  });

  it('Maximalgewinn genau 30, Maximalverlust genau 35', () => {
    expect(eloGain(0, 3000)).toBe(30);
    expect(eloLoss(3000, 0)).toBe(35);
    for (let d = -3000; d <= 3000; d += 50) {
      expect(eloGain(2000, 2000 + d)).toBeLessThanOrEqual(30);
      expect(eloLoss(2000, 2000 + d)).toBeLessThanOrEqual(35);
    }
  });

  it('Minimum 5', () => {
    expect(eloGain(3000, 0)).toBe(5);
    expect(eloLoss(0, 3000)).toBe(5);
  });

  it('Untergrenze 0', () => {
    expect(applyElo(10, -18).elo).toBe(0);
    expect(applyElo(10, -18).delta).toBe(-10);
    const r = rateResult(3, 3, false);
    expect(r.player.elo).toBe(0);
    const o = rateResult(500, 4, true);
    expect(o.opponent.elo).toBe(0);
  });

  it('Konstanten stehen in der Konfiguration', () => {
    const c = getArenaConfig().elo;
    expect(c.winK).toBe(30);
    expect(c.lossK).toBe(35);
    expect(eloGain(0, 3000, { ...c, winK: 20, winMax: 20 })).toBe(20);
  });
});

describe('Arenen', () => {
  it('Grenzen 499, 500, 4500, 6000', () => {
    expect(arenaOf(0)).toBe(1);
    expect(arenaOf(499)).toBe(1);
    expect(arenaOf(500)).toBe(2);
    expect(arenaOf(999)).toBe(2);
    expect(arenaOf(4499)).toBe(9);
    expect(arenaOf(4500)).toBe(10);
    expect(arenaOf(6000)).toBe(10);
    expect(arenaOf(99999)).toBe(10);
  });

  it('Namen aus der Konfiguration', () => {
    expect(arenaName(1)).toBe('Knochenacker');
    expect(arenaName(3)).toBe('Rabenwald');
    expect(arenaName(10)).toBe('Thron der Knochenkrone');
    expect(getArenaConfig().arenas).toHaveLength(10);
  });

  it('Fortschritt innerhalb der Arena', () => {
    expect(arenaProgress(320)).toMatchObject({ value: 320, span: 500 });
    expect(arenaProgress(820)).toMatchObject({ value: 320, span: 500 });
    expect(arenaProgress(6000).last).toBe(true);
    expect(arenaProgress(6000).ratio).toBe(1);
  });

  it('Auf- und Abstiegserkennung', () => {
    expect(arenaChange(490, 505)).toEqual({ kind: 'up', arena: 2, name: 'Nebelmoor' });
    expect(arenaChange(1005, 990)).toEqual({ kind: 'down', arena: 2, name: 'Nebelmoor' });
    expect(arenaChange(510, 530)).toBeNull();
    expect(arenaChangeText(arenaChange(990, 1010))).toBe('Aufstieg in Arena 3: Rabenwald!');
    expect(arenaChangeText(arenaChange(1010, 990))).toBe('Abstieg in Arena 2');
  });
});

describe('Arena-Fortschritt (Speicher)', () => {
  it('Start mit 0 ELO in Arena 1', () => {
    const p = defaultProgress();
    expect(p.stats.elo).toBe(0);
    expect(arenaOf(p.stats.elo)).toBe(1);
    expect(normalizeProgress(null).stats.elo).toBe(0);
    expect(normalizeProgress({ stats: { elo: -50 } }).stats.elo).toBe(0);
  });

  it('Ergebnis trägt ELO, Statistik, Serie und Verlauf ein', () => {
    const p = defaultProgress();
    p.stats.elo = 490;
    const r = recordResult(p, { kind: 'ladder', opponent: 'Thorgrim', oppElo: 490, outcome: 'win' });
    expect(r.delta).toBe(15);
    expect(p.stats.elo).toBe(505);
    expect(r.change?.kind).toBe('up');
    expect(p.stats.recordElo).toBe(505);
    expect(p.stats.highestArena).toBe(2);
    recordResult(p, { kind: 'ladder', opponent: 'Thorgrim', oppElo: 490, outcome: 'win' });
    recordResult(p, { kind: 'ladder', opponent: 'Thorgrim', oppElo: 490, outcome: 'loss' });
    expect(p.stats.wins).toBe(2);
    expect(p.stats.losses).toBe(1);
    expect(p.stats.bestStreak).toBe(2);
    expect(p.stats.streak).toBe(0);
    expect(p.history[0].outcome).toBe('loss');
    expect(p.history).toHaveLength(3);
    for (let i = 0; i < 30; i++) recordResult(p, { kind: 'ladder', opponent: 'X', oppElo: 0, outcome: 'win' });
    expect(p.history).toHaveLength(20);
  });

  it('eigene Speicherbereiche, bestehender Spielstand bleibt unberührt', () => {
    const kv = new MemoryKV();
    kv.setItem('knochenkrone.save.v1', '{"deck":[]}');
    const store = new JsonStore(kv);
    const svc = new ArenaService(store);
    svc.recordLadder('x', 'Bot', 0, 'win');
    expect(kv.getItem('knochenkrone.save.v1')).toBe('{"deck":[]}');
    expect(Object.values(KEYS)).not.toContain('knochenkrone.save.v1');
    expect(new ArenaService(store).progress.stats.elo).toBe(15);
  });

  it('Abbruch-Marker: abgebrochene Map zählt genau einmal als Niederlage', () => {
    const kv = new MemoryKV();
    const store = new JsonStore(kv);
    const svc = new ArenaService(store);
    svc.progress.stats.elo = 1000;
    svc.saveProgress();
    svc.markStart({ kind: 'ladder', botId: 'b1', opponent: 'Mork', oppElo: 1000, t: 1 });
    // App wird beendet -> neuer Start
    const again = new ArenaService(new JsonStore(kv));
    const res = again.resolveAbort();
    expect(res?.result?.delta).toBe(-18);
    expect(again.progress.stats.losses).toBe(1);
    expect(again.progress.stats.elo).toBe(982);
    // zweiter Start: nichts mehr
    const third = new ArenaService(new JsonStore(kv));
    expect(third.resolveAbort()).toBeNull();
    expect(third.progress.stats.losses).toBe(1);
    expect(third.progress.stats.elo).toBe(982);
  });

  it('regulär beendete Map löscht den Marker', () => {
    const kv = new MemoryKV();
    const svc = new ArenaService(new JsonStore(kv));
    svc.markStart({ kind: 'ladder', botId: 'b1', opponent: 'Mork', oppElo: 0, t: 1 });
    svc.recordLadder('b1', 'Mork', 0, 'win');
    svc.markEnd();
    expect(new ArenaService(new JsonStore(kv)).resolveAbort()).toBeNull();
  });
});
