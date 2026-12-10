import { getArenaConfig } from '../src/logic/ladder/arenaConfig';
import { JsonStore, MemoryKV } from '../src/logic/ladder/arenaState';
import { mapIcons, newSeries, recordMap, seriesWinner, simulateSeries, TEAM_MARK, isDecided } from '../src/logic/ladder/series';
import { ArenaService } from '../src/logic/ladder/service';
import {
  generateTournament,
  playerIndex,
  playerSeries,
  recordPlayerMap,
  rollPrestige,
  roundBestOf,
  trophyFor,
  type Tournament,
} from '../src/logic/ladder/tournament';
import { Rng } from '../src/logic/rng';
import { cfg } from './helpers';

const player = { name: 'Testkönig', avatar: { head: 0, headwear: 1, accessory: 1, bg: 0, frame: 0 }, elo: 1200 };

describe('Serien', () => {
  it('Bo3 endet bei 2 Siegen, Bo5 bei 3', () => {
    const rng = new Rng(1);
    const s3 = newSeries(3, rng);
    expect(s3.maps).toHaveLength(3);
    expect(new Set(s3.maps).size).toBe(3);
    expect(recordMap(s3, 0)).toBe(false);
    expect(recordMap(s3, 0)).toBe(true);
    expect(seriesWinner(s3)).toBe(0);
    expect(() => recordMap(s3, 1)).toThrow();
    const s5 = newSeries(5, rng);
    expect(new Set(s5.maps).size).toBe(5);
    for (const w of [1, 0, 1, 0]) expect(recordMap(s5, w as 0 | 1)).toBe(false);
    expect(recordMap(s5, 1)).toBe(true);
    expect(seriesWinner(s5)).toBe(1);
  });

  it('Map-Icons: Teamfarbe des Siegers, aktuelle Map, abgedunkelt, rotes Kreuz', () => {
    const s = newSeries(5, new Rng(2));
    recordMap(s, 0);
    let icons = mapIcons(s);
    expect(icons[0]).toMatchObject({ state: 'won', winner: 0, color: TEAM_MARK[0] });
    expect(icons[1].state).toBe('current');
    expect(icons.slice(2).every((i) => i.state === 'pending')).toBe(true);
    recordMap(s, 1);
    recordMap(s, 0);
    recordMap(s, 0);
    icons = mapIcons(s);
    expect(icons.map((i) => i.state)).toEqual(['won', 'won', 'won', 'won', 'skipped']);
    expect(icons[1].color).toBe(TEAM_MARK[1]);
    expect(icons[4].color).toBeNull();
    const bo1 = newSeries(1, new Rng(3), 4);
    expect(bo1.maps).toEqual([4]);
    expect(mapIcons(bo1)[0].state).toBe('current');
  });

  it('Simulierte Bot-Serien: höhere ELO gewinnt deutlich öfter', () => {
    const rng = new Rng(9);
    for (const [gap, bo] of [
      [100, 3],
      [300, 3],
      [600, 5],
      [200, 5],
    ] as [number, 3 | 5][]) {
      let hi = 0;
      const N = 400;
      for (let i = 0; i < N; i++) {
        const s = newSeries(bo, rng);
        // abwechselnd Seite A/B für den Stärkeren
        const strongA = i % 2 === 0;
        const w = simulateSeries(s, strongA ? 2000 + gap : 2000, strongA ? 2000 : 2000 + gap, rng);
        if ((w === 0) === strongA) hi++;
      }
      expect(hi / N).toBeGreaterThan(0.6);
    }
  });
});

describe('Turnier', () => {
  it('Bracket mit 8 Teilnehmern und korrekten Paarungen', () => {
    const t = generateTournament(new Rng(4), player, 3, []);
    expect(t.participants).toHaveLength(8);
    expect(t.participants.filter((p) => p.isPlayer)).toHaveLength(1);
    expect(t.rounds[0]).toHaveLength(4);
    const seen = new Set<number>();
    for (const s of t.rounds[0]) {
      expect(s.b).toBe(s.a + 1);
      seen.add(s.a);
      seen.add(s.b);
      expect(s.bestOf).toBe(3);
    }
    expect(seen.size).toBe(8);
    const ids = new Set(t.participants.map((p) => p.name));
    expect(ids.size).toBe(8);
  });

  it('Bots mit mindestens 4 verschiedenen Archetypen, stärkere Archetypen bei höherem Prestige', () => {
    for (let seed = 1; seed < 40; seed++) {
      const t = generateTournament(new Rng(seed), player, 1 + (seed % 10), []);
      const arch = new Set(t.participants.filter((p) => !p.isPlayer).map((p) => p.archetype));
      expect(arch.size).toBeGreaterThanOrEqual(4);
      const tiers = getArenaConfig().tournament.prestige[t.prestige - 1].archetypeTiers;
      for (const p of t.participants) {
        if (p.isPlayer) continue;
        const a = getArenaConfig().archetypes.find((x) => x.id === p.archetype && x.deck.join() === p.deck!.join())!;
        expect(tiers).toContain(a.tier);
        for (const id of p.deck!) expect(cfg.cardById[id]).toBeDefined();
      }
    }
  });

  it('Runden halbieren sich, Finalformat nach Prestige', () => {
    expect(roundBestOf(1, 0)).toBe(3);
    expect(roundBestOf(4, 1)).toBe(3);
    expect(roundBestOf(1, 2)).toBe(3);
    expect(roundBestOf(2, 2)).toBe(3);
    expect(roundBestOf(3, 2)).toBe(5);
    expect(roundBestOf(4, 2)).toBe(5);
    for (let seed = 1; seed < 30; seed++) {
      const rng = new Rng(seed);
      const t = generateTournament(rng, player, 1 + (seed % 10), []);
      t.status = 'active';
      while (t.status === 'active') recordPlayerMap(t, true, rng);
      expect(t.status).toBe('champion');
      expect(t.rounds.map((r) => r.length)).toEqual([4, 2, 1]);
      expect(t.rounds[0].every((s) => s.bestOf === 3)).toBe(true);
      expect(t.rounds[1].every((s) => s.bestOf === 3)).toBe(true);
      expect(t.rounds[2][0].bestOf).toBe(t.prestige >= 3 ? 5 : 3);
      // Paarungen der nächsten Runde = Sieger der vorigen
      for (let r = 1; r < 3; r++)
        t.rounds[r].forEach((s, i) => {
          const w = (x: (typeof t.rounds)[0][0]) => (seriesWinner(x) === 0 ? x.a : x.b);
          expect(s.a).toBe(w(t.rounds[r - 1][i * 2]));
          expect(s.b).toBe(w(t.rounds[r - 1][i * 2 + 1]));
        });
      expect(t.rounds.flat().every(isDecided)).toBe(true);
    }
  });

  it('Prestige-Auswahl: Basis aus der Arena, +1/−1, begrenzt', () => {
    const rng = new Rng(8);
    const count = (arena: number) => {
      const c = [0, 0, 0, 0, 0];
      for (let i = 0; i < 2000; i++) c[rollPrestige(arena, rng)]++;
      return c;
    };
    const a1 = count(1);
    expect(a1[3] + a1[4]).toBe(0);
    expect(a1[2] / 2000).toBeGreaterThan(0.25);
    expect(a1[2] / 2000).toBeLessThan(0.35);
    const a5 = count(5);
    expect(a5[1] / 2000).toBeGreaterThan(0.15);
    expect(a5[3] / 2000).toBeGreaterThan(0.25);
    const a10 = count(10);
    expect(a10[3] / 2000).toBeGreaterThan(0.15);
    expect(a10[4] / 2000).toBeGreaterThan(0.75);
  });

  it('Namen eindeutig und nicht in den letzten 10 Turnieren wiederholt', () => {
    const svc = new ArenaService(new JsonStore(new MemoryKV()), 5);
    svc.saveProfile({ version: 1, name: 'Testkönig', avatar: player.avatar });
    const names: string[] = [];
    for (let i = 0; i < 60; i++) names.push(svc.newTournament().name);
    for (let i = 0; i < names.length; i++) {
      const last10 = names.slice(Math.max(0, i - 10), i);
      expect(last10).not.toContain(names[i]);
    }
    expect(svc.progress.recentTournamentNames.length).toBeLessThanOrEqual(10);
  });

  it('ELO wird pro Serie genau einmal angewendet, mit den Werten des Serien-Gegners', () => {
    const kv = new MemoryKV();
    const svc = new ArenaService(new JsonStore(kv), 6);
    svc.saveProfile({ version: 1, name: 'Testkönig', avatar: player.avatar });
    svc.progress.stats.elo = 1500;
    svc.newTournament();
    svc.joinTournament();
    const t = svc.tournament()!;
    const s = playerSeries(t)!;
    const opp = t.participants[s.a === playerIndex(t) ? s.b : s.a];
    const poolBefore = JSON.stringify(svc.bots());
    const r1 = svc.recordTournamentMap(true);
    expect(r1.rated).toBeNull();
    expect(svc.progress.stats.elo).toBe(1500);
    const r2 = svc.recordTournamentMap(true);
    expect(r2.outcome.decided).toBe(true);
    const expected = Math.max(5, Math.min(30, Math.round(30 * (1 - 1 / (1 + Math.pow(10, (opp.elo - 1500) / 400))))));
    expect(r2.rated!.delta).toBe(expected);
    expect(svc.progress.stats.elo).toBe(1500 + expected);
    expect(svc.progress.stats.wins).toBe(1);
    // Bot-Pool unverändert (keine Spiegelung bei Turnieren)
    expect(JSON.stringify(svc.bots())).toBe(poolBefore);
    expect(svc.progress.history[0].label).toMatch(/^Viertelfinale 2:0$/);
  });

  it('Speichern und Wiederherstellen mitten in einer Serie', () => {
    const kv = new MemoryKV();
    const svc = new ArenaService(new JsonStore(kv), 7);
    svc.saveProfile({ version: 1, name: 'Testkönig', avatar: player.avatar });
    svc.newTournament();
    svc.joinTournament();
    svc.recordTournamentMap(true);
    svc.recordTournamentMap(false);
    const before = svc.tournament()!;
    // App-Neustart
    const again = new ArenaService(new JsonStore(kv), 8);
    const t = again.tournament()!;
    expect(t).toEqual(before);
    expect(t.status).toBe('active');
    expect(playerSeries(t)!.winners).toHaveLength(2);
    const r = again.recordTournamentMap(true);
    expect(r.outcome.decided).toBe(true);
    expect(again.tournament()!.round).toBe(1);
  });

  it('Abbruch mitten in einer Turnier-Map zählt genau einmal als Niederlage', () => {
    const kv = new MemoryKV();
    const svc = new ArenaService(new JsonStore(kv), 7);
    svc.saveProfile({ version: 1, name: 'Testkönig', avatar: player.avatar });
    const t = svc.newTournament();
    svc.joinTournament();
    svc.markStart({ kind: 'tournament', tournamentId: t.id, round: 0, series: 0, map: 0, t: 1 });
    const a = new ArenaService(new JsonStore(kv), 8);
    a.resolveAbort();
    expect(playerSeries(a.tournament()!)!.winners).toHaveLength(1);
    const b = new ArenaService(new JsonStore(kv), 9);
    expect(b.resolveAbort()).toBeNull();
    expect(playerSeries(b.tournament()!)!.winners).toHaveLength(1);
  });

  it('Trophäe nur bei Turniersieg, mit komplettem Bracket', () => {
    const kv = new MemoryKV();
    const svc = new ArenaService(new JsonStore(kv), 12);
    svc.saveProfile({ version: 1, name: 'Testkönig', avatar: player.avatar });
    // Niederlage: keine Trophäe
    svc.newTournament();
    svc.joinTournament();
    svc.recordTournamentMap(false);
    const lost = svc.recordTournamentMap(false);
    expect(lost.outcome.won).toBe(false);
    expect(lost.trophy).toBeNull();
    expect(svc.tournament()!.status).toBe('eliminated');
    expect(svc.tournament()!.rounds.map((r) => r.length)).toEqual([4, 2, 1]);
    expect(svc.trophyCount()).toBe(0);
    // Sieg
    svc.newTournament();
    svc.joinTournament();
    let trophy = null;
    while (svc.tournament()!.status === 'active') trophy = svc.recordTournamentMap(true).trophy ?? trophy;
    expect(svc.tournament()!.status).toBe('champion');
    expect(trophy).not.toBeNull();
    expect(svc.trophyCount()).toBe(1);
    const tr = svc.trophies()[0];
    expect(tr.bracket.rounds.flat()).toHaveLength(7);
    expect(tr.bracket.participants).toHaveLength(8);
    for (const s of tr.bracket.rounds.flat()) expect(isDecided(s)).toBe(true);
    expect(svc.progress.stats.tournamentsWon).toBe(1);
    expect(svc.progress.stats.tournamentsPlayed).toBe(2);
    expect(trophyFor({ status: 'eliminated' } as Tournament)).toBeNull();
    svc.clearTrophies();
    expect(svc.trophyCount()).toBe(0);
  });

  it('Turnier verlassen zählt als ausgeschieden', () => {
    const svc = new ArenaService(new JsonStore(new MemoryKV()), 13);
    svc.saveProfile({ version: 1, name: 'Testkönig', avatar: player.avatar });
    svc.progress.stats.elo = 1000;
    svc.newTournament();
    svc.joinTournament();
    svc.recordTournamentMap(true);
    const elo = svc.progress.stats.elo;
    const r = svc.leaveTournament();
    expect(r!.delta).toBeLessThan(0);
    expect(svc.progress.stats.elo).toBeLessThanOrEqual(elo);
    expect(svc.progress.stats.losses).toBe(1);
    expect(svc.tournament()).toBeNull();
  });
});
