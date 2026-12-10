// Fledermaus: kleiner, schneller Flieger mit Hautflügeln und Halstuch in Teamfarbe.
// Tod: platzt weg.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const fledermaus: FigureDef = {
  id: 'fledermaus',
  cell: 2.2,
  stride: 1,
  windup: 0.2,
  recover: 0.2,
  impact: I,
  deathFx: 'pop',
  parts: {
    wingBack: { pivot: [-6, -4], parent: 'body', z: 0, shapes: [
      { s: 'poly', pts: [-6, -6, -26, -28, -44, -20, -38, -10, -44, 0, -30, -2, -20, 6], c: 'batWing' },
    ] },
    body: { pivot: [0, 4], z: 2, shapes: [
      { s: 'ell', x: 0, y: 0, rx: 13, ry: 14, c: 'bat' },
      { s: 'poly', pts: [-8, -10, -12, -24, -2, -12], c: 'bat' },
      { s: 'poly', pts: [8, -10, 12, -24, 2, -12], c: 'bat' },
    ] },
    scarf: { pivot: [0, 6], parent: 'body', z: 3, shapes: [{ s: 'rect', x: -11, y: 4, w: 22, h: 5, r: 2, c: 'team' }] },
    face: { pivot: [0, -2], parent: 'body', z: 4, view: 'front', shapes: [
      { s: 'ell', x: -4, y: -3, rx: 2.4, ry: 2.6, c: 'eyeRed', flat: true, noLine: true },
      { s: 'ell', x: 5, y: -3, rx: 2.4, ry: 2.6, c: 'eyeRed', flat: true, noLine: true },
      { s: 'poly', pts: [-1, 2, 1, 6, 3, 2], c: 'white' },
    ] },
    wingFront: { pivot: [6, -4], parent: 'body', z: 5, shapes: [
      { s: 'poly', pts: [6, -6, 26, -28, 44, -20, 38, -10, 44, 0, 30, -2, 20, 6], c: 'batWing' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 0.5,
      tracks: {
        wingFront: loop({ r: -30 }, { r: 25 }),
        wingBack: loop({ r: 30 }, { r: -25 }),
        body: loop({ y: 0 }, { y: -3 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'time',
      dur: 0.3,
      tracks: {
        wingFront: loop({ r: -36 }, { r: 30 }),
        wingBack: loop({ r: 36 }, { r: -30 }),
        body: loop({ y: 2, r: 6 }, { y: -3, r: 8 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        body: [[0, { x: 0, r: 0 }], [I - 0.14, { x: -6, r: -10 }], [I, { x: 10, r: 16, f: 4 }], [1, { x: 0, r: 0 }]],
        wingFront: [[0, { r: 0 }], [I - 0.14, { r: -40 }], [I, { r: 30 }], [1, { r: 0 }]],
        wingBack: [[0, { r: 0 }], [I - 0.14, { r: 40 }], [I, { r: -30 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.45,
      tracks: {
        body: [[0, {}], [0.4, { sx: 1.2, sy: 0.85 }], [1, { y: 14, sx: 1.4, sy: 1.4, a: 0 }]],
        wingFront: [[0, {}], [1, { r: 60, a: 0 }]],
        wingBack: [[0, {}], [1, { r: -60, a: 0 }]],
      },
    },
  },
};
