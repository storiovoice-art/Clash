// Babydrache: kleiner grüner Flieger mit Stummelflügeln, Halsband in Teamfarbe und Feueratem.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const babydrache: FigureDef = {
  id: 'babydrache',
  cell: 1.75,
  stride: 1,
  windup: 0.4,
  recover: 0.35,
  impact: I,
  muzzle: [34, -18],
  deathFx: 'crash',
  parts: {
    wingBack: { pivot: [-6, -10], parent: 'body', z: 0, shapes: [
      { s: 'poly', pts: [-6, -10, -30, -42, -46, -24, -34, -18, -24, -4], c: 'wingGreen' },
      { s: 'line', pts: [-8, -10, -30, -40], w: 2, c: 'dragonGreenDark', noLine: true },
    ] },
    tail: { pivot: [-12, 6], parent: 'body', z: 1, shapes: [
      { s: 'poly', pts: [-10, -2, -10, 12, -30, 18, -42, 12, -28, 6], c: 'dragonGreen' },
      { s: 'poly', pts: [-40, 12, -50, 4, -49, 18], c: 'dragonGreenDark' },
    ] },
    feet: { pivot: [0, 14], parent: 'body', z: 2, shapes: [
      { s: 'ell', x: -7, y: 17, rx: 6, ry: 5, c: 'dragonGreenDark' },
      { s: 'ell', x: 9, y: 17, rx: 6, ry: 5, c: 'dragonGreenDark' },
    ] },
    body: { pivot: [0, 4], z: 3, shapes: [{ s: 'ell', x: 0, y: 0, rx: 20, ry: 18, c: 'dragonGreen' }] },
    belly: { pivot: [0, 0], parent: 'body', z: 4, view: 'front', shapes: [{ s: 'ell', x: 5, y: 4, rx: 11, ry: 12, c: 'belly' }] },
    spikes: { pivot: [0, 0], parent: 'body', z: 4, view: 'back', shapes: [
      { s: 'poly', pts: [-10, -12, -6, -20, -2, -13], c: 'dragonGreenDark' },
      { s: 'poly', pts: [-2, -15, 2, -23, 6, -15], c: 'dragonGreenDark' },
      { s: 'poly', pts: [-17, -4, -15, -12, -9, -8], c: 'dragonGreenDark' },
    ] },
    collar: { pivot: [8, -12], parent: 'body', z: 8.6, shapes: [{ s: 'ell', x: 9, y: -12, rx: 12, ry: 5.5, rot: -22, c: 'team' }] },
    head: { pivot: [10, -14], parent: 'body', z: 9, shapes: [
      { s: 'poly', pts: [8, -31, 4, -42, 14, -33], c: 'horn' },
      { s: 'ell', x: 14, y: -23, rx: 14, ry: 12, c: 'dragonGreen' },
      { s: 'ell', x: 26, y: -20, rx: 10, ry: 7.5, c: 'dragonGreen' },
    ] },
    jaw: { pivot: [18, -15], parent: 'head', z: 8.8, shapes: [{ s: 'poly', pts: [14, -17, 33, -16, 30, -10, 17, -11], c: 'dragonGreenDark' }] },
    face: { pivot: [14, -24], parent: 'head', z: 10, view: 'front', shapes: [
      { s: 'ell', x: 14, y: -26, rx: 4.5, ry: 5, c: 'white' },
      { s: 'ell', x: 15.5, y: -25.5, rx: 2.2, ry: 3, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 31, y: -22, rx: 1.4, ry: 1.2, c: 'black', flat: true, noLine: true },
    ] },
    wingFront: { pivot: [0, -10], parent: 'body', z: 8, shapes: [
      { s: 'poly', pts: [0, -10, -10, -48, 12, -46, 14, -32, 8, -26, 6, -12], c: 'wingGreen' },
      { s: 'line', pts: [0, -10, -9, -46], w: 2.2, c: 'dragonGreenDark', noLine: true },
      { s: 'line', pts: [-8, -44, 10, -30], w: 1.6, c: 'dragonGreenDark', noLine: true },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 0.8,
      tracks: {
        wingFront: loop({ r: -20 }, { r: 15 }),
        wingBack: loop({ r: 18 }, { r: -14 }),
        body: loop({ y: 0 }, { y: -2.5 }),
        tail: loop({ r: 6 }, { r: -8 }),
        head: loop({ r: 0 }, { r: -3 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'time',
      dur: 0.42,
      tracks: {
        wingFront: loop({ r: -38 }, { r: 30 }),
        wingBack: loop({ r: 34 }, { r: -26 }),
        body: loop({ y: 1.5, r: 4 }, { y: -3, r: 6 }),
        tail: loop({ r: 10 }, { r: -10 }),
        feet: loop({ r: 8 }, { r: -4 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        head: [[0, { r: 0 }], [I - 0.14, { r: -22, f: -4 }], [I, { r: 14, f: 8 }], [1, { r: 0 }]],
        jaw: [[0, { r: 0 }], [I - 0.14, { r: 0 }], [I, { r: 32 }], [0.85, { r: 20 }], [1, { r: 0 }]],
        body: [[0, { f: 0 }], [I - 0.14, { f: -4, r: -6 }], [I, { f: 6, r: 6 }], [1, { f: 0 }]],
        wingFront: [[0, { r: 0 }], [I - 0.14, { r: -30 }], [I, { r: 20 }], [1, { r: 0 }]],
        wingBack: [[0, { r: 0 }], [I - 0.14, { r: 26 }], [I, { r: -18 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.9,
      tracks: {
        body: [[0, {}], [0.3, { r: -20, y: -4 }], [1, { r: 95, y: 8 }]],
        wingFront: [[0, {}], [0.3, { r: -40 }], [1, { r: 75 }]],
        wingBack: [[0, {}], [0.3, { r: 30 }], [1, { r: -70 }]],
        head: [[0, {}], [1, { r: 45 }]],
        jaw: [[0, {}], [0.3, { r: 30 }], [1, { r: 15 }]],
        tail: [[0, {}], [1, { r: -30 }]],
      },
    },
  },
};
