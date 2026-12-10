import { ManaPool, manaMultiplier } from '../src/logic/mana';
import { cfg, newMatch, run } from './helpers';

describe('Mana', () => {
  it('regeneriert 1 Mana pro 2,5 Sekunden', () => {
    const p = new ManaPool(10, 0);
    p.regen(2.5, cfg.balance.mana.regenPerSecond, 1);
    expect(p.value).toBeCloseTo(1, 5);
  });

  it('bleibt zwischen 0 und Maximum', () => {
    const p = new ManaPool(10, 9);
    p.regen(100, 0.4, 1);
    expect(p.value).toBe(10);
    expect(p.spend(11)).toBe(false);
    expect(p.spend(10)).toBe(true);
    expect(p.value).toBe(0);
    const q = new ManaPool(10, 20);
    expect(q.value).toBe(10);
  });

  it('kann sich Karten nur mit genug Mana leisten', () => {
    const p = new ManaPool(10, 3.99);
    expect(p.canAfford(4)).toBe(false);
    expect(p.whole).toBe(3);
    p.regen(0.1, 0.4, 1);
    expect(p.canAfford(4)).toBe(true);
  });

  it('ist in der letzten Minute und in der Verlängerung doppelt so schnell', () => {
    const b = cfg.balance;
    expect(manaMultiplier(b, 'regular', 120, 1, true)).toBe(1);
    expect(manaMultiplier(b, 'regular', 60, 1, true)).toBe(2);
    expect(manaMultiplier(b, 'overtime', 30, 1, true)).toBe(2);
    expect(manaMultiplier(b, 'regular', Infinity, 3, false)).toBe(3);
  });

  it('Doppel-Mana-Modus lädt doppelt so schnell', () => {
    const a = newMatch('duel');
    const d = newMatch('doubleMana');
    a.players[0].mana.value = 0;
    d.players[0].mana.value = 0;
    run(a, 5);
    run(d, 5);
    expect(a.players[0].mana.value).toBeCloseTo(2, 1);
    expect(d.players[0].mana.value).toBeCloseTo(4, 1);
  });

  it('Match regeneriert in der letzten Minute schneller', () => {
    const m = newMatch('duel');
    m.time = m.duration - 60 + 0.01;
    m.players[0].mana.value = 0;
    run(m, 2.5);
    expect(m.players[0].mana.value).toBeCloseTo(2, 1);
  });
});
