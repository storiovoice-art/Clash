import { attackDurations, attackProgress, frameAt, loopFrame, reducedFrame, walkCyclesPerSecond, phaseOffset } from '../src/game/figures/timing';
import { sampleTrack } from '../src/game/figures/pose';
import { FIGURES } from '../src/game/figures';
import { cfg, newMatch, clearTowers } from './helpers';

const fhd = cfg.balance.match.firstHitDelayFactor;
const T = { windup: 0.4, recover: 0.3, impact: 4 / 7 };

describe('Animations-Zeitverhalten', () => {
  it('Treffer-Bild genau beim Schaden (cooldown springt auf attackSpeed)', () => {
    // direkt nach dem Schlag: cooldown = attackSpeed -> Fortschritt = impact
    expect(attackProgress(1.2, 1.2, fhd, T)).toBeCloseTo(T.impact, 6);
    // kurz davor: fast impact
    expect(attackProgress(0.001, 1.2, fhd, T)!).toBeGreaterThan(T.impact - 0.01);
    expect(attackProgress(0.001, 1.2, fhd, T)!).toBeLessThanOrEqual(T.impact);
    // das Treffer-Bild der 8-Bild-Animation ist Bild 4
    expect(frameAt(attackProgress(1.2, 1.2, fhd, T)!, 8)).toBe(4);
  });

  it('Ausholen, Nachschwingen und Ruhe', () => {
    const { windup, recover } = attackDurations(1.2, fhd, T);
    // Ausholen beginnt bei 0
    expect(attackProgress(windup, 1.2, fhd, T)).toBeCloseTo(0, 6);
    // Nachschwingen endet kurz vor 1
    expect(attackProgress(1.2 - recover + 1e-6, 1.2, fhd, T)!).toBeGreaterThan(0.99);
    // dazwischen steht die Figur bereit
    expect(attackProgress((1.2 - recover + windup) / 2 + 0.01, 1.2, fhd, T)).toBeNull();
  });

  it('Aushol- und Nachschwingzeit passen sich dem Angriffstempo an', () => {
    // langsamer Angriff: Wunschwerte bleiben
    expect(attackDurations(4, fhd, { windup: 1.2, recover: 0.9, impact: 0.5 })).toEqual({ windup: 1.2, recover: 0.9 });
    // schneller Angriff: gekürzt, damit das Ausholen vor den ersten Schlag passt
    const d = attackDurations(1.0, fhd, T);
    expect(d.windup).toBeLessThanOrEqual(1.0 * fhd);
    expect(d.recover).toBeLessThanOrEqual(0.35);
    expect(d.windup + d.recover).toBeLessThanOrEqual(1.0);
  });

  it('erstes Ausholen passt in die Verzögerung vor dem ersten Schlag', () => {
    for (const [id, unit] of Object.entries(cfg.units)) {
      const def = FIGURES[id];
      expect(def, id).toBeDefined();
      const first = unit.attackSpeed * fhd;
      const { windup } = attackDurations(unit.attackSpeed, fhd, def);
      expect(windup, id).toBeLessThanOrEqual(first);
      // Beim Eintritt in den Kampf (cooldown = first) beginnt das Ausholen bei Fortschritt 0
      expect(attackProgress(first, unit.attackSpeed, fhd, def) ?? 0, id).toBeLessThanOrEqual(0.001);
    }
  });

  it('im echten Match zeigt die Figur beim Angriffs-Ereignis das Treffer-Bild', () => {
    const m = newMatch('duel', 7);
    clearTowers(m);
    const knight = m.spawnUnit(0, 'ritter', 9, 20)!;
    m.spawnUnit(1, 'ritter', 9, 18);
    const def = FIGURES.ritter;
    let checked = 0;
    for (let i = 0; i < 600 && checked < 3; i++) {
      m.events.length = 0;
      m.step(1 / 30);
      const ev = m.events.find((e) => e.type === 'attack' && e.id === knight.id);
      if (ev) {
        const p = attackProgress(knight.cooldown, knight.attackSpeed, fhd, def);
        expect(p).toBeCloseTo(def.impact, 6);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('Bildnummern', () => {
    expect(frameAt(0, 8)).toBe(0);
    expect(frameAt(1, 8)).toBe(7);
    expect(frameAt(0.5, 1)).toBe(0);
    expect(loopFrame(0, 6)).toBe(0);
    expect(loopFrame(0.999, 6)).toBe(5);
    expect(loopFrame(3.5, 6)).toBe(3);
    expect(loopFrame(-0.25, 4)).toBe(3);
    expect(reducedFrame(5, 8, false)).toBe(5);
    expect(reducedFrame(5, 8, true)).toBe(4);
    expect(reducedFrame(7, 8, true)).toBe(6);
  });

  it('Lauftempo der Animation passt zum Lauftempo der Einheit', () => {
    expect(walkCyclesPerSecond(1.35, 0.75)).toBeCloseTo(1.8, 6);
    expect(walkCyclesPerSecond(0.55, 1.3)).toBeLessThan(walkCyclesPerSecond(1.35, 0.75));
    expect(walkCyclesPerSecond(1, 0)).toBe(0);
  });

  it('Phasenverschiebung ist fest und verschieden', () => {
    const vals = Array.from({ length: 10 }, (_, i) => phaseOffset(i + 1));
    for (const v of vals) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(new Set(vals.map((v) => v.toFixed(3))).size).toBe(10);
    expect(phaseOffset(5)).toBe(phaseOffset(5));
  });

  it('Keyframes: fehlende Werte sind Ruhewerte, dazwischen wird weich übergeblendet', () => {
    const track: [number, { r?: number; sx?: number }][] = [
      [0, {}],
      [1, { r: 90, sx: 2 }],
    ];
    const a = sampleTrack(track, 0);
    expect(a.r).toBe(0);
    expect(a.sx).toBe(1);
    expect(a.a).toBe(1);
    const b = sampleTrack(track, 1);
    expect(b.r).toBe(90);
    expect(b.sx).toBe(2);
    const mid = sampleTrack(track, 0.5);
    expect(mid.r).toBeCloseTo(45, 6);
  });
});
