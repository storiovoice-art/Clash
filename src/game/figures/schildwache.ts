// Schildwache: stämmige Wache mit großem Turmschild in Teamfarbe, Eisenhelm und kurzem Streitkolben.
// Tod: sinkt hinter den Schild.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const schildwache: FigureDef = {
  id: 'schildwache',
  cell: 1.75,
  stride: 0.7,
  windup: 0.4,
  recover: 0.3,
  impact: I,
  deathFx: 'dust',
  parts: {
    shieldBack: { pivot: [-20, 0], parent: 'armL', z: 0, view: 'back', shapes: [
      { s: 'rect', x: -38, y: -20, w: 26, h: 44, r: 5, c: 'wood' },
      { s: 'rect', x: -27, y: -20, w: 4, h: 44, c: 'woodDark', noLine: true },
    ] },
    legL: { pivot: [-9, 14], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: -15, y: 12, w: 12, h: 24, r: 4, c: 'metalDark' },
      { s: 'ell', x: -9, y: 37, rx: 10, ry: 5, c: 'leather' },
    ] },
    legR: { pivot: [9, 14], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: 4, y: 12, w: 12, h: 24, r: 4, c: 'metalDark' },
      { s: 'ell', x: 11, y: 37, rx: 10, ry: 5, c: 'leather' },
    ] },
    hips: { pivot: [0, 12], z: 2, shapes: [{ s: 'rect', x: -18, y: 4, w: 36, h: 15, r: 6, c: 'leather' }] },
    armL: { pivot: [-18, -12], parent: 'body', z: 3, shapes: [
      { s: 'rect', x: -24, y: -13, w: 10, h: 21, r: 4, c: 'metal' },
      { s: 'ell', x: -20, y: 9, rx: 6, ry: 6, c: 'metalDark' },
    ] },
    body: { pivot: [0, 10], parent: 'hips', z: 4, shapes: [
      { s: 'ell', x: 0, y: -5, rx: 20, ry: 19, c: 'metalDark' },
      { s: 'poly', pts: [-12, -18, 12, -18, 14, 8, -14, 8], c: 'team' },
      { s: 'rect', x: -14, y: 2, w: 28, h: 5, r: 2, c: 'leather' },
    ] },
    head: { pivot: [0, -22], parent: 'body', z: 6, shapes: [
      { s: 'ell', x: 0, y: -34, rx: 12, ry: 12, c: 'skin' },
      { s: 'poly', pts: [-17, -30, -14, -44, 0, -50, 14, -44, 17, -30, 10, -36, -10, -36], c: 'metal' },
      { s: 'rect', x: -2, y: -36, w: 4, h: 12, r: 1, c: 'metal' },
    ] },
    face: { pivot: [0, -32], parent: 'head', z: 7, view: 'front', shapes: [
      { s: 'ell', x: -5, y: -31, rx: 1.7, ry: 2.1, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 5, y: -31, rx: 1.7, ry: 2.1, c: 'black', flat: true, noLine: true },
      { s: 'poly', pts: [-8, -26, 8, -26, 6, -21, -6, -21], c: 'hair' },
    ] },
    mace: { pivot: [20, 10], parent: 'armR', z: 8, zBack: 4.5, shapes: [
      { s: 'rect', x: 18, y: -16, w: 5, h: 28, r: 2, c: 'wood' },
      { s: 'ell', x: 20.5, y: -20, rx: 8, ry: 8, c: 'metal' },
      { s: 'poly', pts: [14, -24, 20.5, -32, 27, -24], c: 'metalDark' },
    ] },
    armR: { pivot: [18, -12], parent: 'body', z: 9, zBack: 4.6, shapes: [
      { s: 'rect', x: 14, y: -13, w: 10, h: 21, r: 4, c: 'metal' },
      { s: 'ell', x: 19, y: 10, rx: 6, ry: 6, c: 'metalDark' },
    ] },
    shield: { pivot: [-20, 0], parent: 'armL', z: 11, view: 'front', shapes: [
      { s: 'rect', x: -40, y: -22, w: 30, h: 50, r: 6, c: 'metal' },
      { s: 'rect', x: -36, y: -18, w: 22, h: 42, r: 4, c: 'team', noLine: true },
      { s: 'poly', pts: [-25, -12, -18, 3, -25, 18, -32, 3], c: 'white', flat: true, noLine: true, a: 0.85 },
      { s: 'ell', x: -25, y: 3, rx: 3, ry: 3, c: 'gold' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.8,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.02, y: -0.6 }),
        armL: loop({ r: 0 }, { r: 2 }),
        armR: loop({ r: 0 }, { r: -4 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ r: -20 }, { r: 0 }, { r: 20 }, { r: 0 }),
        legR: loop({ r: 20 }, { r: 0 }, { r: -20 }, { r: 0 }),
        hips: loop({ y: 0 }, { y: -2 }, { y: 0 }, { y: -2 }),
        body: loop({ r: -2 }, { r: 0 }, { r: 2 }, { r: 0 }),
        armL: loop({ r: 4 }, { r: 0 }, { r: -4 }, { r: 0 }),
        armR: loop({ r: -12 }, { r: 0 }, { r: 12 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -130 }], [I, { r: 40 }], [1, { r: 0 }]],
        mace: [[0, { r: 0 }], [I - 0.14, { r: -15 }], [I, { r: 20 }], [1, { r: 0 }]],
        armL: [[0, { r: 0 }], [I - 0.14, { r: -6, f: -2 }], [I, { r: 8, f: 6 }], [1, { r: 0 }]],
        body: [[0, { f: 0 }], [I - 0.14, { f: -3, r: -5 }], [I, { f: 7, r: 6 }], [1, { f: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 1.0,
      tracks: {
        hips: [[0, {}], [0.4, { y: 6 }], [1, { y: 16, sy: 0.85 }]],
        legL: [[0, {}], [1, { r: 70 }]],
        legR: [[0, {}], [1, { r: -60 }]],
        body: [[0, {}], [0.4, { r: 8 }], [1, { r: -75, y: 6 }]],
        armL: [[0, {}], [1, { r: -30, y: 6 }]],
        armR: [[0, {}], [1, { r: 90 }]],
      },
    },
  },
};
