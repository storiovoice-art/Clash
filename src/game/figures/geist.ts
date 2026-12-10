// Geist: schwebendes Gespenst mit wehendem Saum, Laterne und Schal in Teamfarbe.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const geist: FigureDef = {
  id: 'geist',
  cell: 1.7,
  stride: 0.8,
  windup: 0.35,
  recover: 0.3,
  impact: I,
  deathFx: 'pop',
  parts: {
    tail: { pivot: [0, 14], parent: 'body', z: 1, shapes: [
      { s: 'poly', pts: [-18, 6, 18, 6, 20, 30, 12, 24, 6, 34, 0, 26, -6, 34, -12, 24, -20, 30], c: 'ghost' },
    ] },
    armL: { pivot: [-16, -8], parent: 'body', z: 2, shapes: [
      { s: 'poly', pts: [-14, -12, -18, -4, -30, 6, -24, 8, -14, 2], c: 'ghostDark' },
    ] },
    body: { pivot: [0, 10], z: 3, shapes: [{ s: 'ell', x: 0, y: -6, rx: 19, ry: 24, c: 'ghost' }] },
    face: { pivot: [0, -14], parent: 'body', z: 4, view: 'front', shapes: [
      { s: 'ell', x: -6, y: -14, rx: 4, ry: 5.5, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 7, y: -14, rx: 4, ry: 5.5, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 1, y: -2, rx: 4.5, ry: 3.5, c: 'black', flat: true, noLine: true },
    ] },
    scarf: { pivot: [0, 0], parent: 'body', z: 5, shapes: [
      { s: 'rect', x: -17, y: 2, w: 34, h: 7, r: 3, c: 'team' },
      { s: 'poly', pts: [-14, 6, -8, 6, -12, 20, -18, 18], c: 'team' },
    ] },
    armR: { pivot: [16, -8], parent: 'body', z: 6, shapes: [
      { s: 'poly', pts: [14, -12, 18, -4, 30, 6, 24, 8, 14, 2], c: 'ghostDark' },
      { s: 'line', pts: [28, 6, 28, 12], w: 1.6, c: 'metalDark', noLine: true },
      { s: 'rect', x: 23, y: 12, w: 10, h: 12, r: 2, c: 'metalDark' },
      { s: 'ell', x: 28, y: 18, rx: 3, ry: 4, c: 'eyeGlow', flat: true, noLine: true },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.4,
      tracks: {
        body: loop({ y: 0 }, { y: -5 }),
        tail: loop({ sx: 1, r: -3 }, { sx: 1.06, r: 3 }),
        armL: loop({ r: 0 }, { r: 10 }),
        armR: loop({ r: 0 }, { r: -8 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        body: loop({ y: 0, r: -4 }, { y: -4 }, { y: 0, r: 4 }, { y: -4 }),
        tail: loop({ r: 8 }, { r: 0 }, { r: -8 }, { r: 0 }),
        armL: loop({ r: 15 }, { r: 0 }, { r: -10 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -80 }], [I, { r: 40, f: 6 }], [1, { r: 0 }]],
        armL: [[0, { r: 0 }], [I - 0.14, { r: 40 }], [I, { r: -30 }], [1, { r: 0 }]],
        body: [[0, { f: 0, sy: 1 }], [I - 0.14, { f: -4, sy: 1.08 }], [I, { f: 8, sy: 0.92 }], [1, { f: 0, sy: 1 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.7,
      tracks: {
        body: [[0, {}], [0.4, { sx: 1.15, sy: 0.9 }], [1, { y: -30, sx: 0.4, sy: 1.6, a: 0 }]],
        tail: [[0, {}], [1, { a: 0, sy: 0.4 }]],
        armL: [[0, {}], [1, { r: 60, a: 0 }]],
        armR: [[0, {}], [1, { r: -60, a: 0 }]],
        scarf: [[0, {}], [1, { y: 20, r: 30 }]],
      },
    },
  },
};
