// Schleimgolem: großer wabbelnder Schleimklotz mit Steinen im Inneren und Gürtel in Teamfarbe.
// Beim Tod platzt er (die kleinen Schleime erzeugt die Spiellogik).
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const schleimgolem: FigureDef = {
  id: 'schleimgolem',
  cell: 1.7,
  stride: 0.9,
  windup: 0.7,
  recover: 0.5,
  impact: I,
  deathFx: 'slime',
  parts: {
    footL: { pivot: [-15, 30], parent: 'body', z: 0, shapes: [{ s: 'ell', x: -15, y: 33, rx: 13, ry: 7, c: 'slimeDark' }] },
    footR: { pivot: [15, 30], parent: 'body', z: 0, shapes: [{ s: 'ell', x: 16, y: 33, rx: 13, ry: 7, c: 'slimeDark' }] },
    armL: { pivot: [-26, -4], parent: 'body', z: 1, shapes: [{ s: 'ell', x: -34, y: 8, rx: 10, ry: 15, rot: 15, c: 'slimeDark' }] },
    body: { pivot: [0, 34], z: 2, shapes: [
      { s: 'ell', x: 0, y: 0, rx: 34, ry: 33, c: 'slime' },
      { s: 'ell', x: -3, y: 6, rx: 17, ry: 14, c: 'slimeDark', noLine: true, flat: true, a: 0.45 },
      { s: 'poly', pts: [-12, 4, -4, -2, 2, 6, -6, 12], c: 'stone', a: 0.85 },
      { s: 'ell', x: 8, y: 14, rx: 5, ry: 4, c: 'stoneDark', a: 0.85 },
      { s: 'ell', x: -14, y: -18, rx: 9, ry: 5, rot: -25, c: 'slimeLight', flat: true, noLine: true, a: 0.9 },
      { s: 'ell', x: 18, y: -20, rx: 3, ry: 2, c: 'slimeLight', flat: true, noLine: true, a: 0.9 },
    ] },
    belt: { pivot: [0, 16], parent: 'body', z: 3, shapes: [
      { s: 'rect', x: -33, y: 12, w: 66, h: 9, r: 4.5, c: 'team' },
      { s: 'rect', x: -5, y: 11, w: 10, h: 11, r: 2, c: 'gold' },
    ] },
    face: { pivot: [0, -12], parent: 'body', z: 4, view: 'front', shapes: [
      { s: 'ell', x: -9, y: -12, rx: 6, ry: 7, c: 'white' },
      { s: 'ell', x: 11, y: -12, rx: 6, ry: 7, c: 'white' },
      { s: 'ell', x: -7.5, y: -11, rx: 2.6, ry: 3.4, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 12.5, y: -11, rx: 2.6, ry: 3.4, c: 'black', flat: true, noLine: true },
      { s: 'poly', pts: [-6, 0, 10, 0, 6, 5, -2, 5], c: 'slimeDark' },
    ] },
    armR: { pivot: [26, -4], parent: 'body', z: 5, shapes: [{ s: 'ell', x: 34, y: 8, rx: 10, ry: 15, rot: -15, c: 'slime' }] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.4,
      tracks: {
        body: loop({ sx: 1.04, sy: 0.96 }, { sx: 0.97, sy: 1.04 }),
        armL: loop({ r: 0 }, { r: 8 }),
        armR: loop({ r: 0 }, { r: -8 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        body: loop({ sx: 1.08, sy: 0.92, r: -3 }, { sx: 0.95, sy: 1.06, r: 0 }, { sx: 1.08, sy: 0.92, r: 3 }, { sx: 0.95, sy: 1.06, r: 0 }),
        footL: loop({ y: 0 }, { y: -6 }, { y: 0 }, { y: 0 }),
        footR: loop({ y: 0 }, { y: 0 }, { y: 0 }, { y: -6 }),
        armL: loop({ r: 18 }, { r: 0 }, { r: -12 }, { r: 0 }),
        armR: loop({ r: -12 }, { r: 0 }, { r: 18 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -150, y: -8 }], [I, { r: 30, f: 8 }], [1, { r: 0 }]],
        armL: [[0, { r: 0 }], [I - 0.14, { r: 20 }], [I, { r: -10 }], [1, { r: 0 }]],
        body: [[0, { sx: 1, sy: 1 }], [I - 0.14, { sx: 0.92, sy: 1.1, f: -4 }], [I, { sx: 1.16, sy: 0.85, f: 8 }], [0.8, { sx: 0.97, sy: 1.04 }], [1, { sx: 1, sy: 1 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.8,
      tracks: {
        body: [[0, { sx: 1, sy: 1 }], [0.55, { sx: 1.3, sy: 0.72 }], [0.75, { sx: 1.5, sy: 0.6, a: 0.7 }], [1, { sx: 1.8, sy: 0.35, a: 0 }]],
        armL: [[0, {}], [0.6, { r: 40, x: -6 }], [1, { r: 70, x: -16 }]],
        armR: [[0, {}], [0.6, { r: -40, x: 6 }], [1, { r: -70, x: 16 }]],
      },
    },
  },
};
