// Drache: großer roter Flieger mit Hörnern, Rückenstacheln, Sattel in Teamfarbe und starkem Feueratem.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const drache: FigureDef = {
  id: 'drache',
  cell: 1.85,
  stride: 1,
  windup: 0.5,
  recover: 0.45,
  impact: I,
  muzzle: [44, -26],
  deathFx: 'crash',
  parts: {
    wingBack: { pivot: [-8, -14], parent: 'body', z: 0, shapes: [
      { s: 'poly', pts: [-8, -14, -36, -62, -64, -42, -54, -30, -44, -26, -30, -10], c: 'wing' },
      { s: 'line', pts: [-10, -14, -36, -60], w: 2.6, c: 'dragonRedDark', noLine: true },
      { s: 'line', pts: [-36, -60, -54, -30], w: 1.8, c: 'dragonRedDark', noLine: true },
    ] },
    tail: { pivot: [-16, 8], parent: 'body', z: 1, shapes: [
      { s: 'poly', pts: [-14, -4, -14, 14, -40, 22, -58, 14, -38, 6], c: 'dragonRed' },
      { s: 'poly', pts: [-56, 14, -68, 4, -66, 22], c: 'dragonRedDark' },
    ] },
    legs: { pivot: [0, 18], parent: 'body', z: 2, shapes: [
      { s: 'ell', x: -10, y: 22, rx: 8, ry: 6, c: 'dragonRedDark' },
      { s: 'ell', x: 13, y: 22, rx: 8, ry: 6, c: 'dragonRedDark' },
      { s: 'poly', pts: [-15, 26, -13, 30, -11, 26, -9, 30, -7, 26], c: 'horn' },
      { s: 'poly', pts: [8, 26, 10, 30, 12, 26, 14, 30, 16, 26], c: 'horn' },
    ] },
    body: { pivot: [0, 6], z: 3, shapes: [{ s: 'ell', x: 0, y: 0, rx: 27, ry: 23, c: 'dragonRed' }] },
    belly: { pivot: [0, 0], parent: 'body', z: 4, view: 'front', shapes: [
      { s: 'ell', x: 8, y: 6, rx: 14, ry: 15, c: 'belly' },
      { s: 'line', pts: [0, 0, 16, 0], w: 1.4, c: 'boneDark', noLine: true },
      { s: 'line', pts: [0, 8, 17, 8], w: 1.4, c: 'boneDark', noLine: true },
    ] },
    saddle: { pivot: [0, -14], parent: 'body', z: 8.5, shapes: [
      { s: 'poly', pts: [-16, -18, 6, -22, 10, -6, -14, -2], c: 'team' },
      { s: 'line', pts: [-15, -10, 8, -14], w: 2, c: 'gold', noLine: true },
    ] },
    spikes: { pivot: [0, 0], parent: 'body', z: 4, shapes: [
      { s: 'poly', pts: [-22, -12, -20, -24, -14, -16], c: 'horn' },
      { s: 'poly', pts: [-26, 0, -30, -10, -21, -6], c: 'horn' },
    ] },
    neck: { pivot: [12, -14], parent: 'body', z: 8.7, shapes: [{ s: 'ell', x: 16, y: -20, rx: 10, ry: 13, rot: 30, c: 'dragonRed' }] },
    head: { pivot: [18, -26], parent: 'neck', z: 9, shapes: [
      { s: 'poly', pts: [10, -40, 0, -58, 18, -44], c: 'horn' },
      { s: 'poly', pts: [20, -42, 18, -60, 28, -42], c: 'horn' },
      { s: 'ell', x: 20, y: -32, rx: 15, ry: 12, c: 'dragonRed' },
      { s: 'ell', x: 35, y: -28, rx: 13, ry: 8.5, c: 'dragonRed' },
    ] },
    jaw: { pivot: [24, -24], parent: 'head', z: 8.8, shapes: [{ s: 'poly', pts: [20, -25, 46, -24, 42, -17, 23, -18], c: 'dragonRedDark' }] },
    face: { pivot: [20, -32], parent: 'head', z: 10, view: 'front', shapes: [
      { s: 'poly', pts: [12, -36, 24, -38, 22, -33, 13, -32], c: 'eyeGlow' },
      { s: 'ell', x: 20, y: -35, rx: 1.6, ry: 2.2, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 43, y: -31, rx: 1.8, ry: 1.4, c: 'black', flat: true, noLine: true },
    ] },
    wingFront: { pivot: [-2, -14], parent: 'body', z: 8, shapes: [
      { s: 'poly', pts: [-2, -14, -12, -68, 18, -64, 18, -48, 10, -44, 8, -28, 2, -14], c: 'wing' },
      { s: 'line', pts: [-2, -14, -11, -66], w: 3, c: 'dragonRedDark', noLine: true },
      { s: 'line', pts: [-11, -66, 16, -48], w: 2, c: 'dragonRedDark', noLine: true },
      { s: 'line', pts: [-11, -66, 8, -30], w: 2, c: 'dragonRedDark', noLine: true },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.1,
      tracks: {
        wingFront: loop({ r: -18 }, { r: 14 }),
        wingBack: loop({ r: 16 }, { r: -12 }),
        body: loop({ y: 0 }, { y: -3 }),
        tail: loop({ r: 5 }, { r: -7 }),
        neck: loop({ r: 0 }, { r: -4 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'time',
      dur: 0.6,
      tracks: {
        wingFront: loop({ r: -36 }, { r: 28 }),
        wingBack: loop({ r: 32 }, { r: -24 }),
        body: loop({ y: 2, r: 3 }, { y: -3.5, r: 5 }),
        tail: loop({ r: 9 }, { r: -9 }),
        neck: loop({ r: -2 }, { r: 3 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        neck: [[0, { r: 0 }], [I - 0.14, { r: -24, f: -4 }], [I, { r: 16, f: 8 }], [1, { r: 0 }]],
        jaw: [[0, { r: 0 }], [I - 0.14, { r: 0 }], [I, { r: 34 }], [0.85, { r: 24 }], [1, { r: 0 }]],
        body: [[0, { f: 0 }], [I - 0.14, { f: -5, r: -5 }], [I, { f: 6, r: 5 }], [1, { f: 0 }]],
        wingFront: [[0, { r: 0 }], [I - 0.14, { r: -28 }], [I, { r: 18 }], [1, { r: 0 }]],
        wingBack: [[0, { r: 0 }], [I - 0.14, { r: 24 }], [I, { r: -16 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 1.1,
      tracks: {
        body: [[0, {}], [0.3, { r: -18, y: -4 }], [1, { r: 90, y: 10 }]],
        wingFront: [[0, {}], [0.3, { r: -40 }], [1, { r: 80 }]],
        wingBack: [[0, {}], [0.3, { r: 30 }], [1, { r: -75 }]],
        neck: [[0, {}], [1, { r: 50 }]],
        jaw: [[0, {}], [0.3, { r: 30 }], [1, { r: 12 }]],
        tail: [[0, {}], [1, { r: -35 }]],
      },
    },
  },
};
