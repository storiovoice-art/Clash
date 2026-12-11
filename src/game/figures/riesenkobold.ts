// Riesenkobold: großer, bulliger Kobold mit Bauch, Lendenschurz in Teamfarbe und dicker Holzkeule.
// Tod: kippt schwer nach hinten um.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const riesenkobold: FigureDef = {
  id: 'riesenkobold',
  cell: 1.7,
  stride: 0.9,
  windup: 0.5,
  recover: 0.4,
  impact: I,
  deathFx: 'dust',
  parts: {
    legL: { pivot: [-12, 18], parent: 'body', z: 1, shapes: [
      { s: 'rect', x: -20, y: 14, w: 15, h: 24, r: 6, c: 'goblinDark' },
      { s: 'ell', x: -13, y: 39, rx: 12, ry: 6, c: 'leather' },
    ] },
    legR: { pivot: [12, 18], parent: 'body', z: 1, shapes: [
      { s: 'rect', x: 5, y: 14, w: 15, h: 24, r: 6, c: 'goblin' },
      { s: 'ell', x: 14, y: 39, rx: 12, ry: 6, c: 'leather' },
    ] },
    armL: { pivot: [-24, -12], parent: 'body', z: 2, shapes: [
      { s: 'rect', x: -34, y: -14, w: 13, h: 28, r: 6, c: 'goblinDark' },
      { s: 'ell', x: -28, y: 16, rx: 8, ry: 8, c: 'goblinDark' },
    ] },
    body: { pivot: [0, 16], z: 3, shapes: [
      { s: 'ell', x: 0, y: -2, rx: 28, ry: 26, c: 'goblin' },
      { s: 'ell', x: 3, y: 6, rx: 17, ry: 14, c: 'belly', a: 0.55 },
      { s: 'poly', pts: [-22, 12, 22, 12, 18, 28, 6, 24, 0, 30, -6, 24, -18, 28], c: 'team' },
      { s: 'rect', x: -24, y: 8, w: 48, h: 6, r: 3, c: 'leather' },
    ] },
    head: { pivot: [0, -26], parent: 'body', z: 5, shapes: [
      { s: 'poly', pts: [-14, -40, -44, -56, -18, -30], c: 'goblin' },
      { s: 'poly', pts: [16, -40, 46, -56, 20, -30], c: 'goblin' },
      { s: 'ell', x: 1, y: -38, rx: 18, ry: 16, c: 'goblin' },
      { s: 'poly', pts: [-14, -48, -8, -60, 8, -62, 18, -50, 2, -54], c: 'teamDark' },
    ] },
    face: { pivot: [0, -38], parent: 'head', z: 6, view: 'front', shapes: [
      { s: 'ell', x: -6, y: -40, rx: 3, ry: 3.5, c: 'eyeGlow', flat: true, noLine: true },
      { s: 'ell', x: 8, y: -40, rx: 3, ry: 3.5, c: 'eyeGlow', flat: true, noLine: true },
      { s: 'ell', x: 1, y: -33, rx: 5, ry: 3.4, c: 'goblinDark', flat: true, noLine: true },
      { s: 'poly', pts: [-8, -27, 10, -27, 6, -23, -4, -23], c: 'black', flat: true, noLine: true },
      { s: 'poly', pts: [-5, -27, -3, -23, -1, -27], c: 'white', flat: true, noLine: true },
      { s: 'poly', pts: [5, -27, 7, -23, 9, -27], c: 'white', flat: true, noLine: true },
    ] },
    club: { pivot: [30, 14], parent: 'armR', z: 7, zBack: 2.5, shapes: [
      { s: 'poly', pts: [26, 18, 34, 18, 40, -30, 30, -44, 20, -30], c: 'wood' },
      { s: 'ell', x: 30, y: -32, rx: 3, ry: 3, c: 'woodDark', flat: true, noLine: true },
      { s: 'ell', x: 34, y: -16, rx: 2.4, ry: 2.4, c: 'woodDark', flat: true, noLine: true },
    ] },
    armR: { pivot: [24, -12], parent: 'body', z: 8, zBack: 2.6, shapes: [
      { s: 'rect', x: 21, y: -14, w: 13, h: 26, r: 6, c: 'goblin' },
      { s: 'ell', x: 28, y: 14, rx: 8, ry: 8, c: 'goblin' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.6,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.03, y: -1 }),
        head: loop({ r: -2 }, { r: 2 }),
        armR: loop({ r: 0 }, { r: -5 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ r: -22 }, { r: 0 }, { r: 22 }, { r: 0 }),
        legR: loop({ r: 22 }, { r: 0 }, { r: -22 }, { r: 0 }),
        body: loop({ y: 0, r: -4 }, { y: -3, r: 0 }, { y: 0, r: 4 }, { y: -3, r: 0 }),
        armL: loop({ r: 14 }, { r: 0 }, { r: -14 }, { r: 0 }),
        armR: loop({ r: -10 }, { r: 0 }, { r: 10 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -140 }], [I, { r: 40 }], [1, { r: 0 }]],
        club: [[0, { r: 0 }], [I - 0.14, { r: -15 }], [I, { r: 25 }], [1, { r: 0 }]],
        body: [[0, { f: 0, r: 0 }], [I - 0.14, { f: -4, r: -8 }], [I, { f: 9, r: 8 }], [1, { f: 0, r: 0 }]],
        head: [[0, { r: 0 }], [I, { r: 6 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 1.1,
      tracks: {
        body: [[0, {}], [0.35, { r: 8, y: -3 }], [1, { r: -85, y: 14, sy: 0.9 }]],
        legL: [[0, {}], [1, { r: 60 }]],
        legR: [[0, {}], [1, { r: 40 }]],
        armL: [[0, {}], [1, { r: -60 }]],
        armR: [[0, {}], [0.4, { r: -40 }], [1, { r: 70 }]],
        head: [[0, {}], [1, { r: 15 }]],
      },
    },
  },
};
