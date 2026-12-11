import { describe, expect, it } from 'vitest';
import { Bot } from '../src/logic/bot';
import { Match, type MatchEvent } from '../src/logic/match';
import { dropFlightTime, dropSpawnDelay, kegFlightProgress } from '../src/logic/dropFlight';
import { FireParticles, getEffectsConfig, particleLook, type FireStyle, type FxQuality } from '../src/logic/fx/fireParticles';
import { cfg, clearTowers, newMatch, setHand, tower } from './helpers';

const keg = cfg.cardById.koboldfass;
const DT = 1 / 30;

function playKeg(x: number, y: number): { m: Match; log: { t: number; ev: MatchEvent }[] } {
  const m = newMatch('duel', 4);
  m.players[0].mana.value = 10;
  setHand(m, 0, ['koboldfass', 'ritter', 'riese', 'magier']);
  const log: { t: number; ev: MatchEvent }[] = [];
  expect(m.playCard(0, 0, x, y).ok).toBe(true);
  for (const ev of m.drainEvents()) log.push({ t: m.time, ev });
  for (let i = 0; i < 3 * 30; i++) {
    m.step(DT);
    for (const ev of m.drainEvents()) log.push({ t: m.time, ev });
  }
  return { m, log };
}

describe('Koboldfass: Flugzeit', () => {
  it('Flugzeit 1,3 bis 1,9 s abhängig von der Wurfweite, Basis 1,6 s', () => {
    const f = keg.dropFlight!;
    expect(f.min).toBe(1.3);
    expect(f.max).toBe(1.9);
    expect(keg.drop).toBe(1.6);
    expect(f.spawnDelay).toBe(0.25);
    const from = { x: 9, y: 29 };
    expect(dropFlightTime(keg, from, { x: 9, y: 28 })).toBeCloseTo(1.3);
    expect(dropFlightTime(keg, from, { x: 9, y: 29 - (f.nearDist + f.farDist) / 2 })).toBeCloseTo(1.6);
    expect(dropFlightTime(keg, from, { x: 0, y: 0 })).toBeCloseTo(1.9);
    let last = 0;
    for (let d = 0; d <= 32; d++) {
      const t = dropFlightTime(keg, from, { x: 9, y: 29 - d });
      expect(t).toBeGreaterThanOrEqual(1.3);
      expect(t).toBeLessThanOrEqual(1.9);
      expect(t).toBeGreaterThanOrEqual(last);
      last = t;
    }
  });

  it('nah und weit: Landung zur Flugzeit, Kobolde exakt Landezeit + 0,25 s', () => {
    const times: number[] = [];
    for (const [x, y] of [
      [9, 22],
      [9, 11],
    ]) {
      const { m, log } = playKeg(x, y);
      const drop = log.find((l) => l.ev.type === 'drop')!.ev as Extract<MatchEvent, { type: 'drop' }>;
      const throne = tower(m, 0, 'throne');
      expect(drop.delay).toBeCloseTo(dropFlightTime(keg, { x: throne.x, y: throne.y }, { x, y }), 9);
      expect(drop.spawnDelay).toBe(dropSpawnDelay(keg));
      times.push(drop.delay);
      const land = log.find((l) => l.ev.type === 'dropLand')!;
      const spawn = log.find((l) => l.ev.type === 'dropSpawn')!;
      // Simulation: Landung im ersten Schritt ab der Landezeit
      expect(land.t).toBeGreaterThanOrEqual(drop.at + drop.delay - 1e-9);
      expect(land.t).toBeLessThan(drop.at + drop.delay + DT + 1e-9);
      expect(spawn.t).toBeGreaterThanOrEqual(drop.at + drop.delay + drop.spawnDelay - 1e-9);
      expect(spawn.t).toBeLessThan(drop.at + drop.delay + drop.spawnDelay + DT + 1e-9);
      // vorher keine Kobolde, danach 3 bis 4
      const ids = (spawn.ev as Extract<MatchEvent, { type: 'dropSpawn' }>).ids;
      expect(ids.length).toBeGreaterThanOrEqual(3);
      expect(log.filter((l) => l.ev.type === 'spawn' && l.t < spawn.t)).toHaveLength(0);
      // Anzeige: dieselbe Landezeit (Fortschritt erreicht 1 genau im Landeschritt)
      const before = land.t - DT;
      expect(kegFlightProgress(drop.at, drop.at + drop.delay, before)).toBeLessThan(1);
      expect(kegFlightProgress(drop.at, drop.at + drop.delay, land.t)).toBe(1);
    }
    expect(times[0]).toBeLessThan(times[1]);
  });

  it('Bot nutzt dieselbe Flugzeit (gleiche Spiellogik), Bot-Entscheidungen unabhängig von Effekten', () => {
    const m = new Match({ mode: 'duel', playerDeck: cfg.balance.defaultDeck, botDeck: ['koboldfass', 'ritter', 'riese', 'magier', 'skelett', 'bogenschuetzinnen', 'pfeilhagel', 'kobolde'], seed: 31 });
    const bot = new Bot(m, 1, 'hard', 32);
    const drops: Extract<MatchEvent, { type: 'drop' }>[] = [];
    for (let i = 0; i < 150 * 30 && !m.result; i++) {
      bot.update(DT);
      m.step(DT);
      const ev = m.drainEvents();
      bot.onEvents(ev);
      for (const e of ev) if (e.type === 'drop') drops.push(e);
    }
    expect(drops.length).toBeGreaterThan(0);
    for (const d of drops) expect(d.delay).toBeCloseTo(dropFlightTime(keg, { x: d.fromX, y: d.fromY }, { x: d.x, y: d.y }), 9);
  }, 30_000);
});

describe('Feuer- und Fass-Effekte: Partikel', () => {
  const styles: FireStyle[] = ['fireball', 'bomb', 'keg', 'blast', 'breath', 'flamering', 'frenzy'];
  const ec = getEffectsConfig();

  it('Grenzen je Effekt und insgesamt, je nach Qualität', () => {
    for (const q of ['low', 'medium', 'high'] as FxQuality[]) {
      const fx = new FireParticles();
      fx.quality = q;
      for (const s of styles) {
        const made = fx.explode(s, 9, 16, 2);
        expect(made, `${q} ${s}`).toBeLessThanOrEqual(ec.perEffect[q]);
        expect(made).toBeGreaterThan(0);
      }
      for (let i = 0; i < 50; i++) fx.explode('blast', 9, 16, 2);
      expect(fx.count).toBeLessThanOrEqual(ec.global[q]);
      expect(fx.rejected).toBeGreaterThan(0);
    }
    // Schichten: Niedrig einfach, Hoch alle Schichten
    expect(ec.layers.low.length).toBeLessThan(ec.layers.medium.length);
    expect(ec.layers.high).toEqual(expect.arrayContaining(['core', 'flame', 'smoke', 'spark', 'ring', 'splinter', 'scorch', 'light', 'ember']));
  });

  it('kein Speicherwachstum nach 100 Explosionen; Brandfleck klingt nach 2–3 s ab', () => {
    const fx = new FireParticles();
    const size = fx.pool.length;
    for (let i = 0; i < 100; i++) {
      fx.explode(styles[i % styles.length], 2 + (i % 14), 4 + (i % 20), 1.2);
      for (let k = 0; k < 6; k++) fx.update(1 / 60);
    }
    expect(fx.pool.length).toBe(size);
    expect(fx.count).toBeLessThanOrEqual(ec.global.high);
    expect(ec.scorchSeconds).toBeGreaterThanOrEqual(2);
    expect(ec.scorchSeconds).toBeLessThanOrEqual(3);
    for (let k = 0; k < 60 * 3.2; k++) fx.update(1 / 60);
    expect(fx.count).toBe(0);
    expect(fx.pool.length).toBe(size);
  });

  it('6 gleichzeitige Explosionen: Rechenzeit pro Bild klein (stabile FPS)', () => {
    const fx = new FireParticles();
    let worst = 0;
    for (let round = 0; round < 10; round++) {
      for (let i = 0; i < 6; i++) fx.explode(styles[i], 3 + (i % 3) * 6, 10 + Math.floor(i / 3) * 8, 1.4);
      for (let f = 0; f < 20; f++) {
        const t0 = performance.now();
        fx.update(1 / 60);
        for (const p of fx.pool) if (p.active) particleLook(p);
        worst = Math.max(worst, performance.now() - t0);
      }
    }
    // weit unter einem 60-FPS-Bild (16,7 ms), auch auf langsameren Geräten mit Reserve
    expect(worst).toBeLessThan(4);
  });

  it('Werte bleiben endlich, Schweife respektieren die Grenzen', () => {
    const fx = new FireParticles();
    for (let i = 0; i < 600; i++) {
      fx.trail(i % 3 === 0 ? 'fire' : i % 3 === 1 ? 'fuse' : 'keg', 9, 16, 1, 1 / 60);
      fx.update(1 / 60);
    }
    expect(fx.count).toBeLessThanOrEqual(ec.global.high);
    for (const p of fx.pool) {
      if (!p.active) continue;
      const l = particleLook(p);
      for (const v of [p.x, p.y, p.z, l.sx, l.sy, l.alpha]) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('Effekte verändern das Spiel nicht (gleicher Seed, gleiches Ergebnis)', () => {
    const run = (withFx: boolean): string => {
      const m = newMatch('duel', 12);
      clearTowers(m);
      const fx = withFx ? new FireParticles() : null;
      m.players[0].mana.value = 10;
      setHand(m, 0, ['koboldfass', 'magier', 'schwarzskelett', 'drache']);
      m.playCard(0, 0, 9, 10);
      for (let i = 0; i < 90; i++) {
        m.step(DT);
        for (const e of m.drainEvents()) if (fx && (e.type === 'dropLand' || e.type === 'impact')) fx.explode('keg', e.x, e.y, 1);
        fx?.update(DT);
      }
      return JSON.stringify(m.entities.map((e) => [e.id, e.hp, e.x.toFixed(4), e.y.toFixed(4)]));
    };
    expect(run(true)).toBe(run(false));
  });
});
