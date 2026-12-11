import { describe, expect, it } from 'vitest';
import { simulateEconomy } from '../src/logic/progress/economySim';

const RUNS = 200;
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('Wirtschaftssimulation (kopflos)', () => {
  const runs = Array.from({ length: RUNS }, (_, i) => simulateEconomy({ seed: 1000 + i, winRate: 0.5, maxArena: 3 }));

  it('50 % Siege in Arena 1–3: erstes Upgrade nach spätestens 3 Matches', () => {
    for (const r of runs) {
      expect(r.matchesToFirstUpgrade).toBeGreaterThanOrEqual(0);
      expect(r.matchesToFirstUpgrade).toBeLessThanOrEqual(3);
    }
  });

  it('Level 7 braucht im Schnitt mindestens 30 Siege, Level 10 mindestens 100', () => {
    const l7 = avg(runs.map((r) => r.winsToLevel[7]));
    const l10 = avg(runs.map((r) => r.winsToLevel[10]));
    expect(runs.every((r) => r.winsToLevel[10] > 0)).toBe(true);
    expect(l7).toBeGreaterThanOrEqual(30);
    expect(l10).toBeGreaterThanOrEqual(100);
  });

  it('Level steigt nie ohne Siege (keine Münzen für Niederlagen)', () => {
    const r = simulateEconomy({ seed: 5, winRate: 0, maxMatches: 300 });
    // nur das Startguthaben: 50 reicht für 20 (Level 2), nicht für weitere 40 dazu
    expect(r.winsToLevel[2]).toBe(0);
    expect(r.winsToLevel[3]).toBe(-1);
  });
});
