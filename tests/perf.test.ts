import { newMatch } from './helpers';

describe('Leistung', () => {
  it('ein Logikschritt mit 60 Einheiten dauert deutlich unter 2 ms', () => {
    const m = newMatch('duel', 3);
    for (let i = 0; i < 30; i++) m.spawnUnit(0, i % 3 ? 'skelett' : 'ritter', 1 + (i % 16), 18 + (i % 10) * 0.9, { deployDelay: 0 });
    for (let i = 0; i < 30; i++) m.spawnUnit(1, i % 3 ? 'skelett' : 'babydrache', 1 + (i % 16), 2 + (i % 10) * 0.9, { deployDelay: 0 });
    expect(m.unitCount()).toBe(60);
    const t0 = performance.now();
    const steps = 600;
    for (let i = 0; i < steps; i++) m.step(1 / 60);
    const per = (performance.now() - t0) / steps;
    console.log(`Logikschritt: ${per.toFixed(3)} ms`);
    expect(per).toBeLessThan(2);
  });
});
