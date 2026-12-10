// Gräber: stämmiger Bergmann mit Spitzhacke, Grubenhelm mit Lampe und Weste in Teamfarbe.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const graeber: FigureDef = {
  id: 'graeber',
  cell: 1.75,
  stride: 0.75,
  windup: 0.35,
  recover: 0.3,
  impact: I,
  deathFx: 'dust',
  parts: {
    legL: { pivot: [-7, 14], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: -11, y: 12, w: 9, h: 22, r: 3, c: 'leather' },
      { s: 'ell', x: -7, y: 36, rx: 8, ry: 4.5, c: 'woodDark' },
    ] },
    legR: { pivot: [7, 14], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: 3, y: 12, w: 9, h: 22, r: 3, c: 'leather' },
      { s: 'ell', x: 9, y: 36, rx: 8, ry: 4.5, c: 'woodDark' },
    ] },
    hips: { pivot: [0, 12], z: 2, shapes: [{ s: 'rect', x: -14, y: 5, w: 28, h: 12, r: 5, c: 'leather' }] },
    armL: { pivot: [-13, -8], parent: 'body', z: 3, shapes: [
      { s: 'rect', x: -18, y: -10, w: 8, h: 20, r: 3, c: 'skin' },
      { s: 'ell', x: -14, y: 11, rx: 5, ry: 5, c: 'skin' },
    ] },
    body: { pivot: [0, 10], parent: 'hips', z: 4, shapes: [
      { s: 'ell', x: 0, y: -4, rx: 16, ry: 16, c: 'cloth' },
      { s: 'poly', pts: [-14, -12, -4, -16, -2, 10, -14, 8], c: 'team' },
      { s: 'poly', pts: [14, -12, 4, -16, 2, 10, 14, 8], c: 'team' },
    ] },
    head: { pivot: [0, -18], parent: 'body', z: 6, shapes: [
      { s: 'ell', x: 1, y: -29, rx: 12, ry: 12, c: 'skin' },
      { s: 'poly', pts: [-14, -30, -10, -42, 4, -46, 14, -40, 16, -30], c: 'metalDark' },
      { s: 'rect', x: -16, y: -32, w: 34, h: 4, r: 2, c: 'metalDark' },
    ] },
    lamp: { pivot: [8, -40], parent: 'head', z: 6.5, view: 'front', shapes: [
      { s: 'ell', x: 8, y: -40, rx: 4, ry: 3.5, c: 'eyeGlow', flat: true },
    ] },
    face: { pivot: [0, -26], parent: 'head', z: 7, view: 'front', shapes: [
      { s: 'ell', x: -2, y: -26, rx: 1.7, ry: 2.2, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 7, y: -26, rx: 1.7, ry: 2.2, c: 'black', flat: true, noLine: true },
      { s: 'poly', pts: [-8, -22, 12, -22, 8, -12, 2, -9, -4, -12], c: 'hair' },
    ] },
    pick: { pivot: [14, 0], parent: 'armR', z: 8, zBack: 3.2, shapes: [
      { s: 'line', pts: [14, 2, 14, -34], w: 3.4, c: 'wood' },
      { s: 'poly', pts: [-2, -32, 14, -40, 32, -32, 30, -30, 14, -35, 0, -29], c: 'metal' },
    ] },
    armR: { pivot: [13, -8], parent: 'body', z: 9, zBack: 3.4, shapes: [
      { s: 'rect', x: 10, y: -10, w: 8, h: 14, r: 3, c: 'skin' },
      { s: 'ell', x: 14, y: 3, rx: 5, ry: 5, c: 'skin' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.4,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.035, y: -0.6 }),
        head: loop({ r: 0 }, { r: -3 }),
        pick: loop({ r: 0 }, { r: 5 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ r: -26 }, { r: 0 }, { r: 26 }, { r: 0 }),
        legR: loop({ r: 26 }, { r: 0 }, { r: -26 }, { r: 0 }),
        hips: loop({ y: 0 }, { y: -2.5 }, { y: 0 }, { y: -2.5 }),
        armL: loop({ r: 20 }, { r: 0 }, { r: -20 }, { r: 0 }),
        body: loop({ r: -3 }, { r: 0 }, { r: 3 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -120, y: -3 }], [I, { r: 40, f: 4 }], [1, { r: 0 }]],
        pick: [[0, { r: 0 }], [I - 0.14, { r: -30 }], [I, { r: 50 }], [1, { r: 0 }]],
        body: [[0, { r: 0, f: 0 }], [I - 0.14, { r: -8, f: -3 }], [I, { r: 10, f: 5 }], [1, { r: 0, f: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.8,
      tracks: {
        hips: [[0, {}], [1, { y: 12, sy: 0.85 }]],
        body: [[0, {}], [0.4, { r: 14, f: 3 }], [1, { r: 85, y: 6 }]],
        legL: [[0, {}], [1, { r: 60 }]],
        legR: [[0, {}], [1, { r: -50 }]],
        pick: [[0, {}], [1, { r: 90, y: 20 }]],
        head: [[0, {}], [1, { r: 20 }]],
      },
    },
  },
};
