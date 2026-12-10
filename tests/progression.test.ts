// Münzen, Kartenlevel, Speicher und Bot-Level.
import { Match } from '../src/logic/match';
import { MemoryKV } from '../src/logic/ladder/arenaState';
import { Rng } from '../src/logic/rng';
import type { Difficulty, ModeId } from '../src/logic/types';
import { getProgressionConfig, validateProgression } from '../src/logic/progress/progressionConfig';
import { computeReward, arenaWinReward } from '../src/logic/progress/rewards';
import { badgeColor, cardStatsAt, levelFactors, scaledSpell, totalCostTo, upgradeCost } from '../src/logic/progress/levels';
import { PROGRESS_KEY, Progression } from '../src/logic/progress/progressState';
import { botCardLevels, survivalWaveLevel } from '../src/logic/progress/botLevels';
import { matchSetup } from '../src/logic/progress/matchSetup';
import { cfg, clearTowers } from './helpers';

const pc = getProgressionConfig();
const allCards = cfg.cards.map((c) => c.id);

describe('Konfiguration', () => {
  it('progression.json ist gültig', () => {
    expect(validateProgression(pc, allCards, Object.keys(cfg.units))).toEqual([]);
    expect(pc.coins.start).toBe(50);
    expect(pc.levels.upgradeCost).toEqual([20, 40, 80, 150, 280, 500, 900, 1600, 2800]);
  });
});

describe('Belohnungen', () => {
  const base = { difficulty: 'medium' as Difficulty, surrendered: false };

  it('Arena: 20 + 5 × (Arena − 1), nur bei Sieg', () => {
    for (let a = 1; a <= 10; a++) {
      expect(computeReward({ ...base, mode: 'duel', winner: 0, arena: { kind: 'ladder', arena: a } }).total).toBe(20 + 5 * (a - 1));
      expect(computeReward({ ...base, mode: 'duel', winner: 1, arena: { kind: 'ladder', arena: a } }).total).toBe(0);
      expect(computeReward({ ...base, mode: 'duel', winner: null, arena: { kind: 'ladder', arena: a } }).total).toBe(0);
    }
    expect(arenaWinReward(1)).toBe(20);
    expect(arenaWinReward(10)).toBe(65);
    expect(arenaWinReward(null)).toBe(20);
  });

  it('Turnier: Serie × 1,5 und Bonus nach Prestige', () => {
    const map = computeReward({ ...base, mode: 'duel', winner: 0, arena: { kind: 'tournament', arena: 3, prestige: 2 } });
    expect(map.total).toBe(0); // Map gewonnen, Serie noch offen
    const series = computeReward({ ...base, mode: 'duel', winner: 0, arena: { kind: 'tournament', arena: 3, seriesWon: true, prestige: 2 } });
    expect(series.total).toBe(45);
    expect(series.lines.map((l) => l.label)).toEqual(['Serienbonus']);
    const bonus = [150, 300, 600, 1200];
    for (let p = 1; p <= 4; p++) {
      const champ = computeReward({ ...base, mode: 'duel', winner: 0, arena: { kind: 'tournament', arena: 1, seriesWon: true, champion: true, prestige: p } });
      expect(champ.total).toBe(30 + bonus[p - 1]);
      expect(champ.lines.map((l) => l.label)).toEqual(['Serienbonus', 'Turnierbonus']);
    }
  });

  it('Duell, Doppel-Mana, Zufalls-Deck: 50 % der Arena-1-Belohnung × Schwierigkeit', () => {
    const exp: Record<Difficulty, number> = { easy: 5, medium: 8, hard: 10 };
    for (const mode of ['duel', 'doubleMana', 'randomDeck'] as ModeId[]) {
      for (const d of ['easy', 'medium', 'hard'] as Difficulty[]) {
        expect(computeReward({ mode, difficulty: d, winner: 0, surrendered: false }).total).toBe(exp[d]);
        expect(computeReward({ mode, difficulty: d, winner: 1, surrendered: false }).total).toBe(0);
      }
    }
  });

  it('Überleben: 3 pro Welle, höchstens 60; Übung 0; Aufgeben 0', () => {
    expect(computeReward({ ...base, mode: 'survival', winner: null, wavesSurvived: 7 }).total).toBe(21);
    expect(computeReward({ ...base, mode: 'survival', winner: null, wavesSurvived: 40 }).total).toBe(60);
    expect(computeReward({ ...base, mode: 'survival', winner: null, wavesSurvived: 7, surrendered: true }).total).toBe(0);
    expect(computeReward({ ...base, mode: 'practice', winner: 0 }).total).toBe(0);
    expect(computeReward({ ...base, mode: 'duel', winner: 0, surrendered: true }).total).toBe(0);
    expect(computeReward({ ...base, mode: 'duel', winner: 0, surrendered: true, arena: { kind: 'ladder', arena: 5 } }).total).toBe(0);
  });

  it('Aufgeben setzt im Match die Markierung', () => {
    const m = new Match({ mode: 'duel', playerDeck: cfg.balance.defaultDeck, seed: 1 });
    m.surrender(0);
    expect(m.result!.surrendered).toBe(true);
    expect(m.result!.winner).toBe(1);
    const s = new Match({ mode: 'survival', playerDeck: cfg.balance.defaultDeck, seed: 1 });
    s.surrender(0);
    expect(s.result!.surrendered).toBe(true);
  });

  it('genau einmal pro Match gutgeschrieben', () => {
    const p = new Progression(new MemoryKV(), allCards);
    expect(p.coins).toBe(50);
    expect(p.award('m1', 25)).toBe(25);
    expect(p.award('m1', 25)).toBe(0);
    expect(p.award('m2', 10)).toBe(10);
    expect(p.coins).toBe(85);
    expect(p.data.stats.coinsEarned).toBe(35);
  });
});

describe('Upgrade-Kosten', () => {
  it('Kosten steigen mit jedem Level, Level 10 ist Max', () => {
    let last = 0;
    for (let l = 1; l < 10; l++) {
      const c = upgradeCost('ritter', l)!;
      expect(c).toBeGreaterThan(last);
      last = c;
    }
    expect(upgradeCost('ritter', 10)).toBeNull();
    expect(totalCostTo('ritter', 10)).toBe(6370);
  });

  it('zu wenig Münzen: kein Upgrade; Guthaben wird korrekt abgezogen; Obergrenze 10', () => {
    const kv = new MemoryKV();
    const p = new Progression(kv, allCards);
    expect(p.upgrade('ritter')).toBe(true); // 20
    expect(p.upgrade('ritter')).toBe(false); // 40 > 30
    expect(p.checkUpgrade('ritter')).toEqual({ ok: false, reason: 'coins', cost: 40, missing: 10 });
    expect(p.coins).toBe(30);
    expect(p.level('ritter')).toBe(2);
    p.data.coins = 100000;
    for (let i = 0; i < 20; i++) p.upgrade('ritter');
    expect(p.level('ritter')).toBe(10);
    expect(p.coins).toBe(100000 - (6370 - 20));
    expect(p.checkUpgrade('ritter').ok).toBe(false);
    expect(p.maxLevelCount()).toBe(1);
  });

  it('Kostenfaktor pro Karte', () => {
    const c2 = { ...pc, levels: { ...pc.levels, costFactor: { ritter: 1.5 } } };
    expect(upgradeCost('ritter', 1, c2)).toBe(30);
    expect(upgradeCost('magier', 1, c2)).toBe(20);
  });

  it('Abzeichen-Farben nach Bereich', () => {
    expect(badgeColor(1)).toBe(badgeColor(3));
    expect(badgeColor(4)).toBe(badgeColor(6));
    expect(badgeColor(7)).toBe(badgeColor(9));
    expect(new Set([badgeColor(1), badgeColor(4), badgeColor(7), badgeColor(10)]).size).toBe(4);
  });
});

describe('Levelwirkung', () => {
  const spawn = (unit: string, level: number) => {
    const m = new Match({ mode: 'practice', playerDeck: cfg.balance.defaultDeck, seed: 2 });
    clearTowers(m);
    return m.spawnUnit(0, unit, 9, 20, { level })!;
  };

  it('Leben und Schaden +7 % pro Level, alles andere gleich', () => {
    for (const unit of ['ritter', 'magier', 'riese', 'kanonenturm', 'hexe']) {
      const a = spawn(unit, 1);
      for (const l of [2, 5, 10]) {
        const b = spawn(unit, l);
        expect(b.maxHp).toBeCloseTo(a.maxHp * (1 + 0.07 * (l - 1)), 6);
        expect(b.damage).toBeCloseTo(a.damage * (1 + 0.07 * (l - 1)), 6);
        for (const k of ['range', 'speed', 'attackSpeed', 'radius', 'splashRadius', 'sightRange', 'projectileSpeed', 'mass', 'flying', 'targets'] as const) expect(b[k]).toBe(a[k]);
        if (a.poison) expect(b.poison!.dps).toBeCloseTo(a.poison.dps * (1 + 0.07 * (l - 1)), 6);
      }
    }
  });

  it('Manakosten und Anzahl der Einheiten bleiben gleich', () => {
    for (const lv of [1, 10]) {
      const levels = Object.fromEntries(allCards.map((id) => [id, lv]));
      const m = new Match({ mode: 'practice', playerDeck: ['skelettarmee', 'ritter', 'koboldfass', 'fledermausschwarm', 'drache', 'magier', 'riese', 'hexe'], seed: 5, levels: [levels, null] });
      const hand = m.players[0].deck.hand;
      const i = hand.indexOf(hand.find((id) => m.card(id).type === 'troop' && (m.card(id).count ?? 1) > 1) ?? hand[0]);
      const card = m.card(hand[i]);
      m.players[0].mana.value = 10;
      const before = m.unitCount();
      expect(m.playCard(0, i, 9, 24).ok).toBe(true);
      m.step(1 / 30);
      expect(10 - m.players[0].mana.value).toBeCloseTo(card.cost, 1);
      if (!card.drop) expect(m.unitCount() - before).toBe(card.count ?? 1);
    }
  });

  it('Zauber: Hauptwert +7 %, Dauer +3 %, Radius gleich', () => {
    for (const c of cfg.cards.filter((x) => x.type === 'spell')) {
      const s1 = c.spell!;
      const s5 = scaledSpell(s1, 5);
      expect(s5.radius).toBe(s1.radius);
      expect(s5.delay).toBe(s1.delay);
      expect(s5.damage).toBeCloseTo(s1.damage * 1.28, 6);
      if (s1.duration) expect(s5.duration).toBeCloseTo(s1.duration * 1.12, 6);
      if (s1.cloneHpFactor) expect(s5.cloneHpFactor).toBeCloseTo(s1.cloneHpFactor * 1.28, 6);
      if (s1.speedMultiplier) expect(s5.speedMultiplier).toBe(s1.speedMultiplier);
    }
  });

  it('Anzeige rundet erst am Ende', () => {
    const f = levelFactors(4);
    expect(f.hp).toBeCloseTo(1.21, 9);
    const st = cardStatsAt(cfg.cardById.ritter, 4, cfg);
    expect(st.hp).toBe(Math.round(1450 * 1.21));
    expect(st.damage).toBe(Math.round(165 * 1.21));
  });

  it('Level 1 verändert nichts am Match (gleicher Seed, gleiches Ergebnis)', () => {
    const run = (levels?: [Record<string, number>, Record<string, number>]) => {
      const m = new Match({ mode: 'duel', playerDeck: cfg.balance.defaultDeck, seed: 77, levels });
      m.players[0].mana.value = 10;
      m.playCard(0, 0, 4, 22);
      for (let i = 0; i < 30 * 40; i++) m.step(1 / 30);
      return m.entities.map((e) => `${e.id}:${e.hp}`).join(',');
    };
    expect(run()).toBe(run([{}, {}]));
  });
});

describe('Bot-Level', () => {
  it('Duell und Doppel-Mana nach Schwierigkeit', () => {
    const rng = new Rng(3);
    const ranges: Record<Difficulty, [number, number]> = { easy: [1, 3], medium: [4, 6], hard: [7, 9] };
    for (const d of ['easy', 'medium', 'hard'] as Difficulty[]) {
      for (const mode of ['duel', 'doubleMana'] as ModeId[]) {
        const s = matchSetup({ mode, difficulty: d, playerLevels: { ritter: 9 }, playerHeroes: [], botDeck: allCards, allCardIds: allCards }, rng);
        const vals = Object.values(s.levels[1]);
        expect(vals.length).toBe(allCards.length);
        for (const v of vals) {
          expect(v).toBeGreaterThanOrEqual(ranges[d][0]);
          expect(v).toBeLessThanOrEqual(ranges[d][1]);
        }
        expect(s.levels[0].ritter).toBe(9);
      }
    }
  });

  it('Arena: Arena-Stufe ±1, begrenzt; Turnier-Aufschlag nach Prestige', () => {
    const rng = new Rng(4);
    for (let a = 1; a <= 10; a++) {
      const lv = Object.values(botCardLevels(allCards, { kind: 'arena', botArena: a }, rng));
      for (const v of lv) {
        expect(v).toBeGreaterThanOrEqual(Math.max(1, a - 1));
        expect(v).toBeLessThanOrEqual(Math.min(10, a + 1));
      }
    }
    const t = Object.values(botCardLevels(allCards, { kind: 'arena', botArena: 5, prestige: 4 }, rng));
    for (const v of t) expect(v).toBeGreaterThanOrEqual(6);
    const s = matchSetup({ mode: 'duel', difficulty: 'hard', playerLevels: {}, playerHeroes: [], botDeck: ['ritter', 'magier'], allCardIds: allCards, arena: { botElo: 2100 } }, rng);
    for (const v of Object.values(s.levels[1])) expect([4, 5, 6]).toContain(v);
  });

  it('Überleben: Welle 1 = Level 1, alle 3 Wellen +1, höchstens 10', () => {
    expect([1, 2, 3, 4, 6, 7, 28, 100].map((w) => survivalWaveLevel(w))).toEqual([1, 1, 1, 2, 2, 3, 10, 10]);
    const m = new Match({ mode: 'survival', playerDeck: cfg.balance.defaultDeck, seed: 9, waveLevels: true });
    for (let w = 0; w < 4; w++) m.waves!.startWave();
    const lv = m.entities.filter((e) => e.waveId === 4).map((e) => e.level);
    expect(lv.length).toBeGreaterThan(0);
    for (const v of lv) expect(v).toBe(2);
  });

  it('Übung: Bot auf Spielerlevel; Zufalls-Deck: beide Seiten Level 5, keine Helden', () => {
    const rng = new Rng(5);
    const p = matchSetup({ mode: 'practice', difficulty: 'medium', playerLevels: { ritter: 6, magier: 3 }, playerHeroes: [], botDeck: allCards, allCardIds: allCards }, rng);
    expect(p.levels[1].ritter).toBe(6);
    expect(p.levels[1].magier).toBe(3);
    expect(p.levels[1].skelett).toBe(1);
    const r = matchSetup({ mode: 'randomDeck', difficulty: 'hard', playerLevels: { ritter: 9 }, playerHeroes: ['ritter'], botDeck: allCards, allCardIds: allCards }, rng);
    for (const id of allCards) {
      expect(r.levels[0][id]).toBe(5);
      expect(r.levels[1][id]).toBe(5);
    }
    expect(r.heroes).toEqual([[], []]);
  });
});

describe('Speichern und Laden', () => {
  it('neue Daten werden gespeichert und geladen', () => {
    const kv = new MemoryKV();
    const p = new Progression(kv, allCards);
    p.data.coins = 5000;
    p.upgrade('magier');
    p.award('x', 7);
    p.setMusicKit('taverne');
    const q = new Progression(kv, allCards);
    expect(q.coins).toBe(5000 - 20 + 7);
    expect(q.level('magier')).toBe(2);
    expect(q.data.musicKit).toBe('taverne');
    expect(q.data.stats.coinsEarned).toBe(7);
    expect(q.award('x', 7)).toBe(0);
  });

  it('frühere Spielstände bleiben gültig: alles auf Level 1 mit 50 Münzen', () => {
    const kv = new MemoryKV();
    kv.setItem('knochenkrone.save.v1', JSON.stringify({ version: 1, deck: cfg.balance.defaultDeck, stats: { wins: 3 } }));
    const p = new Progression(kv, allCards);
    expect(p.coins).toBe(50);
    for (const id of allCards) expect(p.level(id)).toBe(1);
    expect(p.data.heroes).toEqual([]);
    // der alte Spielstand bleibt unverändert
    p.award('a', 10);
    expect(JSON.parse(kv.getItem('knochenkrone.save.v1')!).stats.wins).toBe(3);
  });

  it('kaputte oder fremde Werte werden bereinigt', () => {
    const kv = new MemoryKV();
    kv.setItem(PROGRESS_KEY, JSON.stringify({ coins: -5, levels: { ritter: 99, unbekannt: 4, magier: 'x' }, heroes: ['ritter', 'skelett', 'ritter'] }));
    const p = new Progression(kv, allCards);
    expect(p.coins).toBe(0);
    expect(p.level('ritter')).toBe(10);
    expect(p.data.levels.unbekannt).toBeUndefined();
    expect(p.level('magier')).toBe(1);
    expect(p.data.heroes).toEqual(['ritter']);
    kv.setItem(PROGRESS_KEY, '{kaputt');
    expect(new Progression(kv, allCards).coins).toBe(50);
  });

  it('Zurücksetzen betrifft nur Münzen, Level und Helden', () => {
    const kv = new MemoryKV();
    const p = new Progression(kv, allCards);
    p.data.coins = 9999;
    p.data.levels.ritter = 8;
    p.data.heroes = ['ritter'];
    p.award('t', 100);
    p.setMusicKit('katakomben');
    p.resetEconomy();
    const q = new Progression(kv, allCards);
    expect(q.coins).toBe(50);
    expect(q.level('ritter')).toBe(1);
    expect(q.data.heroes).toEqual([]);
    expect(q.data.musicKit).toBe('katakomben');
    expect(q.data.stats.coinsEarned).toBe(100);
  });
});
