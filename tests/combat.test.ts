import { canTarget, dealDamage, edgeDistance, findNearestTarget, type Entity } from '../src/logic/combat';
import { clearTowers, newMatch, run, tower } from './helpers';

describe('Zielwahl', () => {
  it('Bodenkämpfer greifen keine Flieger an, Fernkämpfer mit "all" schon', () => {
    const m = newMatch();
    clearTowers(m);
    const ritter = m.spawnUnit(0, 'ritter', 9, 20)!;
    const drache = m.spawnUnit(1, 'babydrache', 9, 19)!;
    const schuetzin = m.spawnUnit(0, 'armbrustschuetzin', 10, 21)!;
    expect(canTarget(ritter.targets, drache)).toBe(false);
    expect(canTarget(schuetzin.targets, drache)).toBe(true);
    expect(findNearestTarget(ritter, m.entities, 10)).toBeNull();
    expect(findNearestTarget(schuetzin, m.entities, 10)?.id).toBe(drache.id);
  });

  it('Steinkatapult trifft nur Bodenziele und Gebäude', () => {
    const m = newMatch();
    const kat = m.spawnUnit(0, 'steinkatapult', 9, 20)!;
    const flieger = m.spawnUnit(1, 'drache', 9, 18)!;
    const boden = m.spawnUnit(1, 'ritter', 9, 12)!;
    expect(canTarget(kat.targets, flieger)).toBe(false);
    expect(canTarget(kat.targets, boden)).toBe(true);
    expect(canTarget(kat.targets, tower(m, 1, 'guard', 0))).toBe(true);
  });

  it('Schleimgolem ignoriert Einheiten und läuft zu Türmen', () => {
    const m = newMatch();
    const golem = m.spawnUnit(0, 'schleimgolem', 3.5, 20)!;
    const ritter = m.spawnUnit(1, 'ritter', 3.5, 18)!;
    expect(canTarget(golem.targets, ritter)).toBe(false);
    run(m, 1.5);
    expect(golem.targetId).toBe(tower(m, 1, 'guard', 0).id);
  });

  it('wählt das nächste Ziel', () => {
    const m = newMatch();
    clearTowers(m);
    const a = m.spawnUnit(0, 'ritter', 9, 20)!;
    const near = m.spawnUnit(1, 'skelett', 9, 18)!;
    m.spawnUnit(1, 'skelett', 9, 16.5);
    expect(findNearestTarget(a, m.entities, 10)?.id).toBe(near.id);
  });

  it('läuft ohne Gegner in Sicht zum Wachturm der eigenen Bahn', () => {
    const m = newMatch();
    const r = m.spawnUnit(0, 'ritter', 15, 26)!;
    run(m, 1.5);
    expect(r.targetId).toBe(tower(m, 1, 'guard', 1).id);
    expect(r.defaultTarget).toBe(true);
  });

  it('nach Fall des Wachturms ist der Thronturm das Ziel', () => {
    const m = newMatch();
    tower(m, 1, 'guard', 0).alive = false;
    const r = m.spawnUnit(0, 'ritter', 3, 20)!;
    run(m, 1.5);
    expect(r.targetId).toBe(tower(m, 1, 'throne').id);
  });
});

describe('Kampfberechnung', () => {
  it('Schaden reduziert Leben und tötet bei 0', () => {
    const e = { hp: 100, alive: true } as Entity;
    expect(dealDamage(e, 40)).toBe(false);
    expect(e.hp).toBe(60);
    expect(dealDamage(e, 70)).toBe(true);
    expect(e.hp).toBe(0);
  });

  it('Nahkämpfer töten sich nach erwarteter Trefferzahl', () => {
    const m = newMatch();
    clearTowers(m);
    const r = m.spawnUnit(0, 'ritter', 9, 20, { deployDelay: 0 })!;
    const s = m.spawnUnit(1, 'ritter', 9, 19, { deployDelay: 0 })!;
    s.damage = 0;
    // 1450 HP / 165 Schaden = 9 Treffer, 1,2 s Abstand -> ca. 10 s
    run(m, 8);
    expect(s.alive).toBe(true);
    run(m, 4);
    expect(s.alive).toBe(false);
    expect(r.hp).toBe(r.maxHp);
  });

  it('Flächenschaden trifft mehrere Gegner', () => {
    const m = newMatch();
    clearTowers(m);
    const d = m.spawnUnit(0, 'babydrache', 9, 22, { deployDelay: 0 })!;
    const sk = m.spawnFormation(1, 'skelett', 4, 9, 18.5, { deployDelay: 0 });
    for (const s of sk) s.speed = 0;
    run(m, 3);
    const dead = sk.filter((s) => !s.alive).length;
    expect(dead).toBeGreaterThanOrEqual(2);
    expect(d.alive).toBe(true);
  });

  it('Reichweite wird von Rand zu Rand gemessen', () => {
    const m = newMatch();
    clearTowers(m);
    const a = m.spawnUnit(0, 'ritter', 9, 20)!;
    const b = m.spawnUnit(1, 'ritter', 9, 21.5)!;
    expect(edgeDistance(a, b)).toBeCloseTo(0.5, 5);
  });

  it('Schleimgolem zerfällt beim Tod in kleine Schleime', () => {
    const m = newMatch();
    clearTowers(m);
    const g = m.spawnUnit(1, 'schleimgolem', 9, 10)!;
    m.damageEntity(g, 99999, 0);
    const slimes = m.entities.filter((e) => e.alive && e.defId === 'schleim');
    expect(slimes).toHaveLength(3);
    expect(slimes.every((s) => s.team === 1)).toBe(true);
  });

  it('Bodeneinheiten überqueren den Fluss nur über Brücken', () => {
    const m = newMatch();
    const r = m.spawnUnit(0, 'ritter', 9, 18, { deployDelay: 0 })!;
    let inRiverOffBridge = false;
    for (let i = 0; i < 30 * 20 && r.alive; i++) {
      m.step(1 / 30);
      if (r.y > m.arena.riverTop && r.y < m.arena.riverBottom && !m.arena.bridgeAt(r.x)) inRiverOffBridge = true;
    }
    expect(inRiverOffBridge).toBe(false);
    expect(r.y).toBeLessThan(m.arena.riverTop); // ist auf der Gegnerseite angekommen
  });

  it('Flieger fliegen direkt über den Fluss', () => {
    const m = newMatch();
    const d = m.spawnUnit(0, 'babydrache', 9, 18, { deployDelay: 0 })!;
    run(m, 4);
    expect(Math.abs(d.x - 9)).toBeLessThan(5.6);
    expect(d.y).toBeLessThan(m.arena.riverTop);
  });

  it('Zauber trifft Türme nur mit reduziertem Schaden', () => {
    const m = newMatch();
    const g = tower(m, 1, 'guard', 0);
    const sk = m.spawnUnit(1, 'ritter', g.x + 1, g.y + 1.5)!;
    m.players[0].mana.value = 10;
    m.players[0].deck.hand[0] = 'flammentopf';
    const res = m.playCard(0, 0, g.x, g.y + 1);
    expect(res.ok).toBe(true);
    run(m, 1);
    const sp = m.config.cardById.flammentopf.spell!;
    expect(g.maxHp - g.hp).toBe(Math.round(sp.damage * sp.towerDamageFactor));
    expect(sk.maxHp - sk.hp).toBeGreaterThanOrEqual(sp.damage);
  });

  it('Thronturm schießt erst nach Aktivierung', () => {
    const m = newMatch();
    const throne = tower(m, 1, 'throne');
    expect(throne.active).toBe(false);
    tower(m, 1, 'guard', 0).hp = 1;
    m.damageEntity(tower(m, 1, 'guard', 0), 10, 0);
    expect(throne.active).toBe(true);
  });

  it('Gebäude verfallen über ihre Lebensdauer', () => {
    const m = newMatch();
    const b = m.spawnUnit(0, 'knochenturm', 9, 22)!;
    run(m, 32);
    expect(b.alive).toBe(false);
  });
});
