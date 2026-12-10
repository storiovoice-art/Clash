import { Bot, tacticsForDifficulty } from '../src/logic/bot';
import { getArenaConfig } from '../src/logic/ladder/arenaConfig';
import { JsonStore, MemoryKV } from '../src/logic/ladder/arenaState';
import { createBotPool, findOpponent } from '../src/logic/ladder/botPool';
import { archetypeForQuality, botSetupForElo, strengthValue, tierWeights } from '../src/logic/ladder/botStrength';
import { randomAvatar, randomName, uniqueName } from '../src/logic/ladder/identity';
import { ArenaService } from '../src/logic/ladder/service';
import { Rng } from '../src/logic/rng';
import { Match } from '../src/logic/match';
import { cfg } from './helpers';

describe('Bot-Pool', () => {
  const pool = createBotPool(new Rng(7));

  it('etwa 50 Bots, gleichmäßig von 0 bis 5000', () => {
    expect(pool).toHaveLength(getArenaConfig().botPool.size);
    const elos = pool.map((b) => b.elo).sort((a, b) => a - b);
    expect(elos[0]).toBeLessThanOrEqual(50);
    expect(elos[elos.length - 1]).toBeGreaterThanOrEqual(4950);
    // keine großen Lücken
    for (let i = 1; i < elos.length; i++) expect(elos[i] - elos[i - 1]).toBeLessThan(160);
  });

  it('Namen eindeutig, höchstens 16 Zeichen', () => {
    const names = pool.map((b) => b.name);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) {
      expect(n.length).toBeGreaterThan(0);
      expect(n.length).toBeLessThanOrEqual(16);
    }
    const taken = new Set<string>();
    const rng = new Rng(3);
    for (let i = 0; i < 300; i++) uniqueName(rng, taken);
    expect(taken.size).toBe(300);
    for (let i = 0; i < 200; i++) expect(randomName(rng).length).toBeLessThanOrEqual(16);
  });

  it('Avatar und Emblem aus den Bausteinen', () => {
    const a = getArenaConfig().avatar;
    for (const b of pool) {
      expect(b.avatar.head).toBeLessThan(a.heads.length);
      expect(b.avatar.headwear).toBeLessThan(a.headwear.length);
      expect(b.emblem.symbol).toBeLessThan(getArenaConfig().emblem.symbols.length);
    }
  });

  it('wird beim ersten Start gespeichert und bleibt wiedererkennbar', () => {
    const kv = new MemoryKV();
    const a = new ArenaService(new JsonStore(kv), 1).bots();
    const b = new ArenaService(new JsonStore(kv), 2).bots();
    expect(b.map((x) => x.name)).toEqual(a.map((x) => x.name));
    expect(b[5].avatar).toEqual(a[5].avatar);
  });
});

describe('Matchmaking', () => {
  const pool = createBotPool(new Rng(11));

  it('Gegner im erwarteten Bereich, auch bei sehr niedriger und sehr hoher ELO', () => {
    const rng = new Rng(5);
    for (const elo of [0, 30, 480, 1500, 2600, 4200, 4999]) {
      for (let i = 0; i < 40; i++) {
        const b = findOpponent(pool, elo, null, rng);
        expect(Math.abs(b.elo - elo)).toBeLessThanOrEqual(150 + 110);
      }
    }
    for (const elo of [6000, 9000]) expect(findOpponent(pool, elo, null, rng).elo).toBeGreaterThan(4800);
  });

  it('nie zweimal derselbe Bot hintereinander', () => {
    const svc = new ArenaService(new JsonStore(new MemoryKV()), 9);
    svc.progress.stats.elo = 1200;
    let last = '';
    for (let i = 0; i < 200; i++) {
      const o = svc.findLadderOpponent();
      expect(o.bot.id).not.toBe(last);
      last = o.bot.id;
    }
  });

  it('Bot-ELO spiegelt den Spieler bei Ladder-Matches (nie unter 0)', () => {
    const svc = new ArenaService(new JsonStore(new MemoryKV()), 4);
    svc.progress.stats.elo = 1000;
    const o = svc.findLadderOpponent();
    const before = o.bot.elo;
    const r = svc.recordLadder(o.bot.id, o.bot.name, before, 'win');
    expect(svc.bots().find((b) => b.id === o.bot.id)!.elo).toBe(before - r.delta);
    const low = [...svc.bots()].sort((a, b) => a.elo - b.elo)[0];
    low.elo = 3;
    svc.progress.stats.elo = 0;
    svc.recordLadder(low.id, low.name, low.elo, 'win');
    expect(low.elo).toBe(0);
    // Gespeichert
    const again = new ArenaService(svc.store);
    expect(again.bots().find((b) => b.id === o.bot.id)!.elo).toBe(before - r.delta);
  });
});

describe('Bot-Stärke aus der ELO', () => {
  it('kontinuierlich interpoliert zwischen den Stützpunkten', () => {
    const a = getArenaConfig().botStrength.anchors.reactionTime;
    expect(strengthValue('reactionTime', 0)).toBeCloseTo(a[0]);
    expect(strengthValue('reactionTime', 250)).toBeCloseTo((a[0] + a[1]) / 2);
    expect(strengthValue('reactionTime', 4500)).toBeCloseTo(a[9]);
    expect(strengthValue('reactionTime', 7000)).toBeCloseTo(a[9]);
  });

  it('höhere ELO: schneller, weniger Fehler, mehr Taktik', () => {
    let prev = botSetupForElo(0);
    for (let elo = 250; elo <= 5000; elo += 250) {
      const s = botSetupForElo(elo);
      expect(s.profile.reactionTime).toBeLessThanOrEqual(prev.profile.reactionTime);
      expect(s.profile.mistakeChance).toBeLessThanOrEqual(prev.profile.mistakeChance);
      expect(s.tactic).toBeGreaterThanOrEqual(prev.tactic);
      expect(s.deckQuality).toBeGreaterThanOrEqual(prev.deckQuality);
      prev = s;
    }
    const low = botSetupForElo(0).tactics;
    const high = botSetupForElo(4800).tactics;
    expect(low.counterPick).toBe(false);
    expect(low.spells).toBe(false);
    expect(high.laneSwitch && high.doubleAttack && high.cardMemory && high.doubleManaAggro && high.counterPick).toBe(true);
    expect(botSetupForElo(2000).tactics.counterPick).toBe(true);
  });

  it('Deck-Qualität: niedrig einfache Decks, hoch durchdachte Archetypen', () => {
    expect(tierWeights(0)).toEqual([1, 0, 0]);
    expect(tierWeights(1)).toEqual([0, 0, 1]);
    const rng = new Rng(2);
    for (let i = 0; i < 30; i++) {
      expect(archetypeForQuality(0, rng).tier).toBe(1);
      expect(archetypeForQuality(1, rng).tier).toBe(3);
    }
    for (const a of getArenaConfig().archetypes) for (const id of a.deck) expect(cfg.cardById[id]).toBeDefined();
  });

  it('alte Stufen behalten ihr Verhalten', () => {
    const m = new Match({ mode: 'duel', playerDeck: cfg.balance.defaultDeck, seed: 1 });
    const b = new Bot(m, 1, 'hard');
    expect(b.profile).toEqual(cfg.balance.bot.hard);
    expect(b.tactics).toEqual(tacticsForDifficulty('hard'));
    expect(tacticsForDifficulty('easy').spells).toBe(false);
    void randomAvatar;
  });
});
