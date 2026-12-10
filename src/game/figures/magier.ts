// Magier: Robe in Teamfarbe, Spitzhut, weißer Bart, Stab mit Feuerkugel.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const magier: FigureDef = {
  id: 'magier',
  cell: 1.8,
  stride: 0.75,
  windup: 0.4,
  recover: 0.35,
  impact: I,
  muzzle: [26, -44],
  deathFx: 'dust',
  parts: {
    legL: { pivot: [-6, 16], parent: 'hips', z: 1, shapes: [{ s: 'ell', x: -7, y: 38, rx: 7, ry: 4.5, c: 'leather' }] },
    legR: { pivot: [6, 16], parent: 'hips', z: 1, shapes: [{ s: 'ell', x: 8, y: 38, rx: 7, ry: 4.5, c: 'leather' }] },
    hips: { pivot: [0, 12], z: 2, shapes: [{ s: 'poly', pts: [-14, 0, 14, 0, 19, 36, -19, 36], c: 'team' }] },
    hem: { pivot: [0, 34], parent: 'hips', z: 2.5, shapes: [{ s: 'rect', x: -19, y: 31, w: 38, h: 5, r: 2, c: 'gold' }] },
    armL: { pivot: [-12, -12], parent: 'body', z: 3, shapes: [
      { s: 'poly', pts: [-16, -14, -9, -14, -8, 6, -19, 6], c: 'teamDark' },
      { s: 'ell', x: -13, y: 8, rx: 4, ry: 4, c: 'skin' },
    ] },
    body: { pivot: [0, 8], parent: 'hips', z: 4, shapes: [
      { s: 'poly', pts: [-13, -18, 13, -18, 15, 10, -15, 10], c: 'team' },
      { s: 'rect', x: -14, y: 4, w: 28, h: 5, r: 2, c: 'leather' },
    ] },
    head: { pivot: [0, -20], parent: 'body', z: 6, shapes: [{ s: 'ell', x: 1, y: -29, rx: 11, ry: 11, c: 'skin' }] },
    beard: { pivot: [0, -24], parent: 'head', z: 6.5, view: 'front', shapes: [
      { s: 'poly', pts: [-9, -27, 11, -27, 7, -10, 1, -4, -5, -10], c: 'white' },
      { s: 'ell', x: -3, y: -31, rx: 1.7, ry: 2, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 6, y: -31, rx: 1.7, ry: 2, c: 'black', flat: true, noLine: true },
    ] },
    hat: { pivot: [0, -36], parent: 'head', z: 7, shapes: [
      { s: 'ell', x: 1, y: -36, rx: 19, ry: 5, c: 'teamDark' },
      { s: 'poly', pts: [-11, -37, 13, -37, 6, -54, 14, -66, -2, -56], c: 'teamDark' },
      { s: 'rect', x: -11, y: -42, w: 23, h: 5, r: 2, c: 'gold' },
    ] },
    staff: { pivot: [14, -4], parent: 'armR', z: 8, zBack: 3.5, shapes: [
      { s: 'rect', x: 12, y: -40, w: 4.5, h: 76, r: 2, c: 'wood' },
      { s: 'ell', x: 14, y: -44, rx: 7, ry: 7, c: 'fire' },
      { s: 'ell', x: 12.5, y: -46, rx: 3, ry: 3, c: 'eyeGlow', noLine: true, flat: true },
    ] },
    armR: { pivot: [12, -12], parent: 'body', z: 9, zBack: 3.6, shapes: [
      { s: 'poly', pts: [9, -14, 16, -14, 19, 2, 9, 2], c: 'teamDark' },
      { s: 'ell', x: 14, y: -2, rx: 4, ry: 4, c: 'skin' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.6,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.03, y: -0.6 }),
        head: loop({ r: 0 }, { r: -3 }),
        staff: loop({ r: 0 }, { r: 4 }),
        hat: loop({ r: 0 }, { r: 3 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ x: -4 }, { y: -2 }, { x: 4 }, { y: -2 }),
        legR: loop({ x: 4 }, { y: -2 }, { x: -4 }, { y: -2 }),
        hips: loop({ y: 0, r: -2 }, { y: -2 }, { y: 0, r: 2 }, { y: -2 }),
        armL: loop({ r: 15 }, { r: 0 }, { r: -15 }, { r: 0 }),
        staff: loop({ r: -6 }, { r: 0 }, { r: 6 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -70 }], [I, { r: 30, f: 4 }], [1, { r: 0 }]],
        staff: [[0, { r: 0 }], [I - 0.14, { r: -20, sx: 1.05 }], [I, { r: 15 }], [1, { r: 0 }]],
        body: [[0, { r: 0, f: 0 }], [I - 0.14, { r: -6, f: -3 }], [I, { r: 8, f: 5 }], [1, { r: 0, f: 0 }]],
        armL: [[0, { r: 0 }], [I, { r: -30 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.8,
      tracks: {
        hips: [[0, {}], [1, { y: 10, sy: 0.8 }]],
        body: [[0, {}], [0.4, { r: 10 }], [1, { r: 80, y: 8 }]],
        hat: [[0, {}], [0.5, { y: -14, r: -30 }], [1, { x: -26, y: 40, r: -100 }]],
        staff: [[0, {}], [1, { r: 90, y: 10 }]],
        armL: [[0, {}], [1, { r: -70 }]],
      },
    },
  },
};
