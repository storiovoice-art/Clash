// Speerwerfer: schlanker Krieger in Lederschurz mit Stirnband in Teamfarbe und Wurfspeer.
// Tod: fällt nach hinten.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const speerwerfer: FigureDef = {
  id: 'speerwerfer',
  cell: 1.85,
  stride: 0.8,
  windup: 0.4,
  recover: 0.3,
  impact: I,
  muzzle: [20, -34],
  deathFx: 'dust',
  parts: {
    legL: { pivot: [-6, 14], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: -10, y: 12, w: 7, h: 24, r: 3, c: 'skinDark' },
      { s: 'ell', x: -6, y: 37, rx: 6.5, ry: 4, c: 'leather' },
    ] },
    legR: { pivot: [6, 14], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: 3, y: 12, w: 7, h: 24, r: 3, c: 'skinDark' },
      { s: 'ell', x: 8, y: 37, rx: 6.5, ry: 4, c: 'leather' },
    ] },
    hips: { pivot: [0, 12], z: 2, shapes: [
      { s: 'poly', pts: [-12, 6, 12, 6, 14, 22, 4, 18, 0, 22, -4, 18, -14, 22], c: 'leather' },
      { s: 'rect', x: -12, y: 5, w: 24, h: 4, r: 2, c: 'team' },
    ] },
    armL: { pivot: [-10, -10], parent: 'body', z: 3, shapes: [
      { s: 'rect', x: -14, y: -11, w: 6, h: 18, r: 3, c: 'skinDark' },
      { s: 'ell', x: -11, y: 8, rx: 3.6, ry: 3.6, c: 'skinDark' },
    ] },
    body: { pivot: [0, 10], parent: 'hips', z: 4, shapes: [
      { s: 'ell', x: 0, y: -4, rx: 11, ry: 14, c: 'skinDark' },
      { s: 'line', pts: [-8, -14, 8, 4], w: 2.6, c: 'leather', noLine: true },
    ] },
    pack: { pivot: [0, -6], parent: 'body', z: 4.5, view: 'back', shapes: [
      { s: 'rect', x: -10, y: -18, w: 5, h: 20, r: 2, c: 'leather' },
      { s: 'line', pts: [-8, -18, -12, -36], w: 1.8, c: 'wood', noLine: true },
      { s: 'line', pts: [-6, -18, -4, -36], w: 1.8, c: 'wood', noLine: true },
    ] },
    head: { pivot: [0, -18], parent: 'body', z: 6, shapes: [
      { s: 'ell', x: 1, y: -30, rx: 10.5, ry: 11, c: 'skinDark' },
      { s: 'poly', pts: [-10, -32, -8, -41, 4, -43, 12, -36, 11, -32, 2, -37, -4, -36], c: 'hair' },
      { s: 'rect', x: -10, y: -36, w: 22, h: 4, r: 1.5, c: 'team' },
      { s: 'poly', pts: [-10, -35, -18, -30, -16, -26, -9, -32], c: 'team' },
    ] },
    face: { pivot: [0, -30], parent: 'head', z: 7, view: 'front', shapes: [
      { s: 'ell', x: -3, y: -29, rx: 1.6, ry: 2, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 6, y: -29, rx: 1.6, ry: 2, c: 'black', flat: true, noLine: true },
      { s: 'line', pts: [0, -23, 4, -22], w: 1.3, c: 'black', noLine: true },
    ] },
    spear: { pivot: [14, 4], parent: 'armR', z: 8, zBack: 3.5, shapes: [
      { s: 'line', pts: [14, 22, 14, -40], w: 3, c: 'wood' },
      { s: 'poly', pts: [10, -38, 14, -52, 18, -38], c: 'metal' },
      { s: 'rect', x: 11, y: -38, w: 6, h: 3, r: 1, c: 'team', noLine: true },
    ] },
    armR: { pivot: [10, -10], parent: 'body', z: 9, zBack: 3.4, shapes: [
      { s: 'rect', x: 8, y: -11, w: 6, h: 16, r: 3, c: 'skinDark' },
      { s: 'ell', x: 12, y: 6, rx: 3.6, ry: 3.6, c: 'skinDark' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.5,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.03, y: -0.6 }),
        armR: loop({ r: 0 }, { r: -4 }),
        head: loop({ r: 0 }, { r: 3 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ r: -30 }, { r: 0 }, { r: 30 }, { r: 0 }),
        legR: loop({ r: 30 }, { r: 0 }, { r: -30 }, { r: 0 }),
        hips: loop({ y: 0 }, { y: -2.5 }, { y: 0 }, { y: -2.5 }),
        body: loop({ r: 4 }, { r: 6 }, { r: 4 }, { r: 6 }),
        armL: loop({ r: 22 }, { r: 0 }, { r: -22 }, { r: 0 }),
        armR: loop({ r: -8 }, { r: 0 }, { r: 8 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -150, x: -4 }], [I, { r: -30, x: 4 }], [1, { r: 0 }]],
        spear: [[0, { r: 0 }], [I - 0.14, { r: 70 }], [I - 0.01, { r: 80, a: 1 }], [I, { r: 90, a: 0 }], [0.9, { r: 0, a: 0 }], [1, { r: 0, a: 1 }]],
        body: [[0, { r: 0, f: 0 }], [I - 0.14, { r: -12, f: -3 }], [I, { r: 10, f: 6 }], [1, { r: 0, f: 0 }]],
        armL: [[0, { r: 0 }], [I - 0.14, { r: -50 }], [I, { r: 20 }], [1, { r: 0 }]],
        legL: [[0, { r: 0 }], [I, { r: -16 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.9,
      tracks: {
        hips: [[0, {}], [1, { y: 14, sy: 0.8 }]],
        body: [[0, {}], [0.4, { r: 10 }], [1, { r: -80, y: 8 }]],
        legL: [[0, {}], [1, { r: -50 }]],
        legR: [[0, {}], [1, { r: 45 }]],
        armR: [[0, {}], [1, { r: -70 }]],
        spear: [[0, {}], [1, { r: -40, a: 0.5 }]],
      },
    },
  },
};
