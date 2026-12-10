import { FIGURES } from '../src/game/figures';
import { poseAt } from '../src/game/figures/pose';
import { cfg } from './helpers';

describe('Figuren-Daten', () => {
  it('jede Einheit hat eine Figur', () => {
    for (const id of Object.keys(cfg.units)) {
      expect(FIGURES[id], id).toBeDefined();
      expect(FIGURES[id].id).toBe(id);
    }
  });

  it('Teile, Keyframes und Zeitwerte sind gültig', () => {
    for (const def of Object.values(FIGURES)) {
      expect(def.impact, def.id).toBeGreaterThan(0);
      expect(def.impact, def.id).toBeLessThan(1);
      expect(def.cell, def.id).toBeGreaterThan(1);
      for (const [name, part] of Object.entries(def.parts)) {
        if (part.parent) expect(def.parts[part.parent], `${def.id}.${name} parent`).toBeDefined();
        expect(part.shapes.length, `${def.id}.${name}`).toBeGreaterThan(0);
      }
      for (const [animName, anim] of Object.entries(def.anims)) {
        if (!anim) continue;
        expect(anim.frames, `${def.id}.${animName}`).toBeGreaterThanOrEqual(2);
        for (const [part, track] of Object.entries(anim.tracks)) {
          expect(def.parts[part], `${def.id}.${animName}.${part}`).toBeDefined();
          let last = -1;
          for (const [t] of track) {
            expect(t).toBeGreaterThanOrEqual(0);
            expect(t).toBeLessThanOrEqual(1);
            expect(t).toBeGreaterThanOrEqual(last);
            last = t;
          }
        }
      }
    }
  });

  it('Einheiten (keine Gebäude) haben eine Lauf-Animation', () => {
    for (const [id, unit] of Object.entries(cfg.units)) {
      if (unit.speed > 0) expect(FIGURES[id].anims.walk, id).toBeDefined();
    }
  });

  it('Pose-Berechnung liefert alle Teile der Ansicht', () => {
    for (const def of Object.values(FIGURES)) {
      for (const view of ['front', 'back'] as const) {
        const parts = poseAt(def, def.anims.idle, 0, view);
        const expected = Object.values(def.parts).filter((p) => !p.view || p.view === view).length;
        expect(parts.length, `${def.id} ${view}`).toBe(expected);
        for (const p of parts) for (const v of p.m) expect(Number.isFinite(v)).toBe(true);
      }
    }
  });
});
