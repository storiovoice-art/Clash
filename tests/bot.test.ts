import { placementOf } from '../src/logic/arena';
import { Bot } from '../src/logic/bot';
import { Match } from '../src/logic/match';
import { cfg, newMatch, setHand } from './helpers';

function stepBoth(m: Match, bots: Bot[], seconds: number) {
  const dt = 1 / 30;
  for (let i = 0; i < seconds * 30 && !m.result; i++) {
    for (const b of bots) b.update(dt);
    m.step(dt);
    const ev = m.drainEvents();
    for (const b of bots) b.onEvents(ev);
  }
}

describe('Bot', () => {
  it('wartet zu Beginn', () => {
    const m = newMatch();
    const bot = new Bot(m, 1, 'medium', 1);
    stepBoth(m, [bot], 3);
    expect(bot.playsMade).toBe(0);
  });

  it('gibt nie mehr Mana aus, als er hat (kein Schummeln)', () => {
    for (const diff of ['easy', 'medium', 'hard'] as const) {
      const m = newMatch('duel', 7);
      const bot = new Bot(m, 1, diff, 3);
      let spent = 0;
      const dt = 1 / 30;
      for (let i = 0; i < 90 * 30; i++) {
        bot.update(dt);
        m.step(dt);
        for (const ev of m.drainEvents()) if (ev.type === 'cardPlayed' && ev.team === 1) spent += ev.cost;
        expect(m.players[1].mana.value).toBeGreaterThanOrEqual(0);
      }
      const regen = cfg.balance.mana.start + 90 * cfg.balance.mana.regenPerSecond;
      expect(spent).toBeLessThanOrEqual(regen + 1e-6);
      expect(bot.playsMade).toBeGreaterThan(2);
    }
  });

  it('platziert Truppen nur auf seiner Hälfte (oder in freigeschalteter Zone)', () => {
    const m = newMatch('duel', 11);
    const bot = new Bot(m, 1, 'easy', 5);
    const dt = 1 / 30;
    for (let i = 0; i < 120 * 30; i++) {
      bot.update(dt);
      m.step(dt);
      for (const ev of m.drainEvents()) {
        // Ausnahme laut Platzierungsregeln: Koboldfass und Gräber dürfen überall hin,
        // nach gefallenem Wachturm auch die erweiterte Zone
        if (ev.type === 'cardPlayed' && ev.team === 1 && placementOf(m.card(ev.cardId)) === 'own') {
          if (ev.y > m.arena.riverTop) expect(m.zoneLanes[1][m.arena.laneOf(ev.x)]).toBe(true);
          else expect(ev.y).toBeLessThanOrEqual(m.arena.riverTop);
        }
      }
    }
  });

  it('reagiert auf Flieger mit einer Karte, die Luftziele trifft', () => {
    const m = newMatch('duel', 3);
    const bot = new Bot(m, 1, 'hard', 9);
    setHand(m, 1, ['schleimgolem', 'ritter', 'babydrache', 'skelett']);
    m.players[1].mana.value = 10;
    m.time = 20;
    m.spawnUnit(0, 'drache', 3.5, 13, { deployDelay: 0 });
    let played: string | null = null;
    for (let i = 0; i < 60 && !played; i++) {
      bot.update(0.1);
      m.step(0.1);
      for (const ev of m.drainEvents()) if (ev.type === 'cardPlayed' && ev.team === 1) played = ev.cardId;
    }
    expect(played).toBe('babydrache');
  });

  it('verteidigt die Bahn, in der der Angriff kommt', () => {
    const m = newMatch('duel', 4);
    const bot = new Bot(m, 1, 'medium', 2);
    setHand(m, 1, ['ritter', 'skelettarmee', 'armbrustschuetzin', 'skelett']);
    m.players[1].mana.value = 8;
    m.time = 20;
    m.spawnUnit(0, 'ritter', 14.5, 12, { deployDelay: 0 });
    let pos: { x: number; y: number } | null = null;
    for (let i = 0; i < 80 && !pos; i++) {
      bot.update(0.1);
      m.step(0.1);
      for (const ev of m.drainEvents()) if (ev.type === 'cardPlayed' && ev.team === 1) pos = { x: ev.x, y: ev.y };
    }
    expect(pos).not.toBeNull();
    expect(pos!.x).toBeGreaterThan(9);
  });

  it('Schwer schätzt das gegnerische Mana nur aus sichtbaren Ausspielungen', () => {
    const m = newMatch('duel', 4);
    const bot = new Bot(m, 1, 'hard', 2);
    setHand(m, 0, ['drache', 'ritter', 'skelett', 'skelettarmee']);
    m.players[0].mana.value = 10;
    bot.oppManaEstimate = 10;
    m.playCard(0, 0, 9, 22);
    bot.onEvents(m.drainEvents());
    expect(bot.oppManaEstimate).toBeCloseTo(3, 5);
  });
});
