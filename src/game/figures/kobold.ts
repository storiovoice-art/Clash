// Kobold: kleiner, flinker grüner Kerl mit langen Ohren, Dolch und Kappe in Teamfarbe.
// Tod: platzt weg.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const kobold: FigureDef = {
  id: 'kobold',
  cell: 1.75,
  stride: 0.7,
  windup: 0.25,
  recover: 0.2,
  impact: I,
  deathFx: 'pop',
  parts: {
    legL: { pivot: [-6, 16], parent: 'body', z: 1, shapes: [
      { s: 'rect', x: -9, y: 14, w: 6, h: 18, r: 3, c: 'goblin' },
      { s: 'ell', x: -7, y: 34, rx: 7, ry: 4, c: 'leather' },
    ] },
    legR: { pivot: [6, 16], parent: 'body', z: 1, shapes: [
      { s: 'rect', x: 4, y: 14, w: 6, h: 18, r: 3, c: 'goblin' },
      { s: 'ell', x: 9, y: 34, rx: 7, ry: 4, c: 'leather' },
    ] },
    armL: { pivot: [-11, 0], parent: 'body', z: 2, shapes: [
      { s: 'rect', x: -16, y: -1, w: 6, h: 16, r: 3, c: 'goblinDark' },
      { s: 'ell', x: -13, y: 16, rx: 4, ry: 4, c: 'goblinDark' },
    ] },
    body: { pivot: [0, 14], z: 3, shapes: [
      { s: 'ell', x: 0, y: 6, rx: 13, ry: 13, c: 'leather' },
      { s: 'rect', x: -12, y: 12, w: 24, h: 5, r: 2, c: 'team' },
    ] },
    head: { pivot: [0, -6], parent: 'body', z: 5, shapes: [
      { s: 'poly', pts: [-10, -16, -30, -26, -12, -8], c: 'goblin' },
      { s: 'poly', pts: [12, -16, 32, -26, 14, -8], c: 'goblin' },
      { s: 'ell', x: 1, y: -14, rx: 13, ry: 12, c: 'goblin' },
      { s: 'poly', pts: [-11, -20, -6, -30, 6, -32, 14, -22], c: 'team' },
    ] },
    face: { pivot: [0, -14], parent: 'head', z: 6, view: 'front', shapes: [
      { s: 'ell', x: -3, y: -14, rx: 2.5, ry: 3, c: 'eyeGlow', flat: true, noLine: true },
      { s: 'ell', x: 7, y: -14, rx: 2.5, ry: 3, c: 'eyeGlow', flat: true, noLine: true },
      { s: 'ell', x: 3, y: -8, rx: 3, ry: 2.2, c: 'goblinDark', flat: true, noLine: true },
      { s: 'line', pts: [-2, -4, 8, -4], w: 1.4, c: 'black', noLine: true },
    ] },
    dagger: { pivot: [14, 12], parent: 'armR', z: 7, zBack: 2.5, shapes: [
      { s: 'poly', pts: [12, 10, 16, 10, 15, -8, 14, -12, 13, -8], c: 'metal' },
      { s: 'rect', x: 10, y: 9, w: 8, h: 3, r: 1, c: 'woodDark' },
    ] },
    armR: { pivot: [11, 0], parent: 'body', z: 8, zBack: 2.6, shapes: [
      { s: 'rect', x: 10, y: -1, w: 6, h: 14, r: 3, c: 'goblin' },
      { s: 'ell', x: 13.5, y: 14, rx: 4, ry: 4, c: 'goblin' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.0,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.05, y: -1 }),
        head: loop({ r: -3 }, { r: 3 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ r: -34 }, { r: 0 }, { r: 34 }, { r: 0 }),
        legR: loop({ r: 34 }, { r: 0 }, { r: -34 }, { r: 0 }),
        body: loop({ y: 0, r: 6 }, { y: -4, r: 8 }, { y: 0, r: 6 }, { y: -4, r: 8 }),
        armL: loop({ r: 30 }, { r: 0 }, { r: -30 }, { r: 0 }),
        armR: loop({ r: -20 }, { r: 0 }, { r: 20 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -110 }], [I, { r: 30, x: 4 }], [1, { r: 0 }]],
        body: [[0, { r: 0, f: 0 }], [I - 0.14, { r: -8, f: -2 }], [I, { r: 12, f: 6 }], [1, { r: 0, f: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.45,
      tracks: {
        body: [[0, {}], [0.4, { sx: 1.25, sy: 0.8 }], [1, { sx: 1.5, sy: 1.5, a: 0 }]],
        head: [[0, {}], [1, { y: -16, a: 0 }]],
        legL: [[0, {}], [1, { r: -50, a: 0 }]],
        legR: [[0, {}], [1, { r: 50, a: 0 }]],
        armL: [[0, {}], [1, { r: -80, a: 0 }]],
        armR: [[0, {}], [1, { r: 80, a: 0 }]],
      },
    },
  },
};
