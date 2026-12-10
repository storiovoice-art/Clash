import { buildConfig, validateConfig } from '../src/logic/config';
import cards from '../src/config/cards.json';
import balance from '../src/config/balance.json';
import { cfg } from './helpers';

describe('Konfiguration', () => {
  it('ist gültig', () => {
    expect(validateConfig(cfg)).toEqual([]);
  });

  it('enthält die 8 Pflichtkarten mit allen Werten', () => {
    for (const id of ['skelett', 'skelettarmee', 'ritter', 'babydrache', 'drache', 'steinkatapult', 'schleimgolem', 'flammentopf']) {
      const c = cfg.cardById[id];
      expect(c, id).toBeDefined();
      expect(c.name.length).toBeGreaterThan(0);
      expect(c.cost).toBeGreaterThan(0);
    }
    expect(cfg.units.babydrache.flying).toBe(true);
    expect(cfg.units.drache.flying).toBe(true);
    expect(cfg.units.steinkatapult.targets).toBe('ground');
    expect(cfg.units.schleimgolem.targets).toBe('buildings');
    expect(cfg.units.schleimgolem.deathSpawn?.count).toBeGreaterThan(1);
  });

  it('neue Karte nur per Konfiguration', () => {
    const raw = JSON.parse(JSON.stringify(cards));
    raw.units.testork = { name: 'Testork', hp: 500, damage: 50, attackSpeed: 1, range: 0.5, speed: 1, targets: 'ground', icon: 'unbekannt' };
    raw.cards.push({ id: 'testork', name: 'Testork', type: 'troop', cost: 2, unit: 'testork', count: 3, icon: 'unbekannt', color: '#fff', description: 'x' });
    const c = buildConfig(raw, balance);
    expect(c.cardById.testork.count).toBe(3);
    expect(c.units.testork.radius).toBeGreaterThan(0);
  });

  it('meldet fehlerhafte Einträge', () => {
    const raw = JSON.parse(JSON.stringify(cards));
    raw.cards.push({ id: 'kaputt', name: 'Kaputt', type: 'troop', cost: 2, unit: 'gibtsnicht', icon: 'x', color: '#fff', description: '' });
    expect(() => buildConfig(raw, balance)).toThrow(/gibtsnicht/);
  });
});
