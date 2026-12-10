import { describe, expect, it } from 'vitest';
import { Bot } from '../src/logic/bot';
import { effectiveDamage, effectiveSpeed } from '../src/logic/combat';
import { Match } from '../src/logic/match';
import { MemoryKV } from '../src/logic/ladder/arenaState';
import { Progression } from '../src/logic/progress/progressState';
import { getProgressionConfig, heroDef } from '../src/logic/progress/progressionConfig';
import type { Team } from '../src/logic/types';
import { cfg, clearTowers, run, setHand } from './helpers';

const pc = getProgressionConfig();
const HEROES = Object.keys(pc.heroes.cards);

function heroMatch(heroes: string[] = HEROES, botHeroes: string[] = []): Match {
  const m = new Match({ mode: 'duel', playerDeck: cfg.balance.defaultDeck, botDeck: cfg.balance.botDecks[0], seed: 7, heroes: [heroes, botHeroes] });
  clearTowers(m);
  return m;
}

function place(m: Match, team: Team, cardId: string, x: number, y: number) {
  setHand(m, team, [cardId, 'skelett', 'skelett', 'skelett']);
  m.players[team].mana.value = 10;
  const before = m.entities.length;
  const res = m.playCard(team, 0, x, y);
  expect(res.ok).toBe(true);
  return m.entities.slice(before);
}

describe('Helden: Freischaltung', () => {
  it('nur ab Mindestlevel und mit genug Münzen, kostet laut Konfiguration', () => {
    const p = new Progression(new MemoryKV(), cfg.cards.map((c) => c.id));
    expect(p.checkHero('skelett')).toMatchObject({ ok: false, reason: 'noHero' });
    expect(p.checkHero('magier')).toMatchObject({ ok: false, reason: 'level' });
    p.data.levels.magier = pc.heroes.minLevel;
    expect(p.checkHero('magier')).toMatchObject({ ok: false, reason: 'coins' });
    p.data.coins = pc.heroes.cost + 5;
    expect(p.unlockHero('magier')).toBe(true);
    expect(p.coins).toBe(5);
    expect(p.isHero('magier')).toBe(true);
    expect(p.checkHero('magier')).toMatchObject({ ok: false, reason: 'already' });
  });
});

describe('Helden: Fähigkeit im Match', () => {
  it('Karte kostet dasselbe Mana, Fähigkeit kostet nichts, Abklingzeit läuft', () => {
    const m = heroMatch();
    const card = cfg.cardById.magier;
    setHand(m, 0, ['magier', 'skelett', 'skelett', 'skelett']);
    m.players[0].mana.value = 10;
    m.playCard(0, 0, 9, 24);
    expect(m.players[0].mana.value).toBeCloseTo(10 - card.cost, 5);
    const h = m.heroes(0)[0];
    expect(h.hero!.cooldown).toBe(pc.heroes.warmup);
    expect(m.useAbility(0, h.id).ok).toBe(false);
    run(m, pc.heroes.warmup + 0.1);
    const mana = m.players[0].mana.value;
    const hand = [...m.players[0].deck.hand];
    expect(m.useAbility(0, h.id).ok).toBe(true);
    expect(m.players[0].mana.value).toBe(mana);
    expect(m.players[0].deck.hand).toEqual(hand);
    expect(h.hero!.cooldown).toBe(heroDef('magier')!.cooldown);
    expect(m.useAbility(0, h.id)).toEqual({ ok: false, reason: 'cooldown' });
    run(m, 5);
    expect(h.hero!.cooldown).toBeCloseTo(heroDef('magier')!.cooldown - 5, 1);
  });

  it('jede Platzierung bringt eine eigene Fähigkeit, Tod beendet sie', () => {
    const m = heroMatch();
    place(m, 0, 'ritter', 5, 24);
    place(m, 0, 'ritter', 13, 24);
    const hs = m.heroes(0);
    expect(hs.length).toBe(2);
    expect(hs[0].hero).not.toBe(hs[1].hero);
    run(m, 3.2);
    expect(m.useAbility(0, hs[0].id).ok).toBe(true);
    expect(m.useAbility(0, hs[1].id).ok).toBe(true);
    m.damageEntity(hs[0], hs[0].hp * 10, 1);
    expect(m.useAbility(0, hs[0].id).ok).toBe(false);
    expect(m.heroes(0).map((e) => e.id)).toEqual([hs[1].id]);
  });

  it('Karte ohne Heldenstatus hat keine Fähigkeit; Gegner kann fremde Helden nicht auslösen', () => {
    const m = heroMatch([]);
    place(m, 0, 'magier', 9, 24);
    expect(m.heroes(0).length).toBe(0);
    const m2 = heroMatch();
    place(m2, 0, 'magier', 9, 24);
    run(m2, 3.2);
    expect(m2.useAbility(1, m2.heroes(0)[0].id)).toEqual({ ok: false, reason: 'team' });
  });

  it('eingefroren oder betäubt: gesperrt', () => {
    const m = heroMatch();
    place(m, 0, 'riese', 9, 24);
    run(m, 3.2);
    const h = m.heroes(0)[0];
    h.frozen = 2;
    expect(m.useAbility(0, h.id)).toEqual({ ok: false, reason: 'disabled' });
    h.frozen = 0;
    h.stun = 1;
    expect(m.useAbility(0, h.id)).toEqual({ ok: false, reason: 'disabled' });
    h.stun = 0;
    expect(m.useAbility(0, h.id).ok).toBe(true);
  });

  it('Klone haben keine Fähigkeit', () => {
    const m = heroMatch();
    const [h] = place(m, 0, 'ritter', 9, 24);
    run(m, 1.2);
    place(m, 0, 'klonzauber', h.x, h.y);
    run(m, 2);
    const clones = m.entities.filter((e) => e.clone && e.alive);
    expect(clones.length).toBeGreaterThan(0);
    expect(clones.every((c) => c.hero === null)).toBe(true);
  });

  it('Beschwörungen halten das Einheitenlimit ein', () => {
    const m = heroMatch();
    place(m, 0, 'hexe', 9, 26);
    run(m, 3.2);
    const max = cfg.balance.match.maxUnits;
    while (m.unitCount() < max - 2) m.spawnUnit(1, 'skelett', 9, 5, { deployDelay: 99 });
    const h = m.heroes(0)[0];
    expect(m.useAbility(0, h.id).ok).toBe(true);
    expect(m.unitCount()).toBe(max);
  });

  it('Wirkungen: Flammenring, Schildwall, Erdbeben, Feuerraserei, Schleimflut', () => {
    const m = heroMatch();
    const [mage] = place(m, 0, 'magier', 9, 20);
    const [knight] = place(m, 0, 'ritter', 3, 20);
    const [titan] = place(m, 0, 'riese', 15, 20);
    const [drake] = place(m, 0, 'drache', 9, 26);
    const [slime] = place(m, 0, 'schleimgolem', 3, 26);
    run(m, 3.2);
    // Gegner neben den Helden, die noch nicht loslaufen
    const foe = (x: number, y: number, unit = 'skelett') => m.spawnUnit(1, unit, x, y, { deployDelay: 99 })!;
    const f1 = foe(9, 21.5, 'ritter');
    const hp1 = f1.hp;
    m.useAbility(0, mage.id);
    expect(f1.hp).toBeLessThan(hp1);
    expect(hp1 - f1.hp).toBeCloseTo(mage.damage * 1.5, 5);

    m.useAbility(0, knight.id);
    expect(knight.shield).toBeGreaterThan(0);
    const before = knight.hp;
    m.damageEntity(knight, 100, 1);
    expect(before - knight.hp).toBeCloseTo(100 * (1 - heroDef('ritter')!.reduction!), 5);

    const ground = foe(15, 21.5, 'ritter');
    const air = foe(15.5, 21, 'fledermaus');
    m.useAbility(0, titan.id);
    expect(ground.stun).toBeGreaterThan(0);
    expect(air.stun).toBe(0);

    const base = effectiveDamage(drake);
    m.useAbility(0, drake.id);
    expect(effectiveDamage(drake)).toBeCloseTo(base * 1.8, 5);

    const slowFoe = foe(3, 27, 'ritter');
    const sp = effectiveSpeed(slowFoe);
    const units = m.unitCount();
    m.useAbility(0, slime.id);
    expect(effectiveSpeed(slowFoe)).toBeCloseTo(sp * 0.6, 5);
    expect(m.unitCount()).toBe(units + 3);
  });

  it('Schildwall lenkt Gegner auf den Helden', () => {
    const m = heroMatch();
    const [knight] = place(m, 0, 'ritter', 9, 20);
    const [archer] = place(m, 0, 'armbrustschuetze', 6, 20);
    run(m, 3.2);
    const foe = m.spawnUnit(1, 'ritter', 6.5, 18.5, { deployDelay: 0 })!;
    m.step(0.05);
    m.useAbility(0, knight.id);
    expect(foe.targetId).toBe(knight.id);
    m.step(0.5);
    expect(foe.targetId).toBe(knight.id);
    void archer;
  });

  it('Fähigkeit skaliert mit dem Kartenlevel', () => {
    const lo = new Match({ mode: 'duel', playerDeck: cfg.balance.defaultDeck, seed: 3, heroes: [['ritter'], []], levels: [{ ritter: 1 }, null] });
    const hi = new Match({ mode: 'duel', playerDeck: cfg.balance.defaultDeck, seed: 3, heroes: [['ritter'], []], levels: [{ ritter: 9 }, null] });
    for (const m of [lo, hi]) {
      clearTowers(m);
      place(m, 0, 'ritter', 9, 24);
      run(m, 3.2);
      m.useAbility(0, m.heroes(0)[0].id);
    }
    expect(hi.heroes(0)[0].shield).toBeGreaterThan(lo.heroes(0)[0].shield);
  });

  it('Bot setzt Fähigkeiten bei Gegnergruppen ein (ohne Mogeln)', () => {
    const m = new Match({ mode: 'duel', playerDeck: cfg.balance.defaultDeck, botDeck: cfg.balance.botDecks[0], seed: 9, heroes: [[], ['magier']] });
    clearTowers(m);
    const bot = new Bot(m, 1, 'hard', 3);
    bot.heroSkill = 1;
    place(m, 1, 'magier', 9, 8);
    for (let i = 0; i < 4; i++) m.spawnUnit(0, 'riese', 7.5 + i, 9.8, { deployDelay: 99 });
    const mana = m.players[1].mana.value;
    for (let i = 0; i < 60 && bot.abilitiesUsed === 0; i++) {
      // nur die Fähigkeiten prüfen, keine Karten
      m.players[1].mana.value = 0;
      bot.update(0.1);
      m.step(0.1);
    }
    expect(bot.abilitiesUsed).toBe(1);
    void mana;
  });
});
