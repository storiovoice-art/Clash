// Bogenschützin: flinke Fernkämpferin mit Langbogen, Pferdeschwanz und Umhang in Teamfarbe.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const bogenschuetzin: FigureDef = {
  id: 'bogenschuetzin',
  cell: 1.8,
  stride: 0.75,
  windup: 0.3,
  recover: 0.25,
  impact: I,
  muzzle: [26, -14],
  deathFx: 'dust',
  parts: {
    ponytail: { pivot: [-6, -38], parent: 'head', z: 0.5, shapes: [
      { s: 'poly', pts: [-8, -40, -20, -34, -22, -16, -14, -24, -6, -34], c: 'hair' },
    ] },
    legL: { pivot: [-6, 14], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: -10, y: 12, w: 7, h: 24, r: 3, c: 'leather' },
      { s: 'ell', x: -6, y: 37, rx: 6.5, ry: 4, c: 'woodDark' },
    ] },
    legR: { pivot: [6, 14], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: 3, y: 12, w: 7, h: 24, r: 3, c: 'leather' },
      { s: 'ell', x: 8, y: 37, rx: 6.5, ry: 4, c: 'woodDark' },
    ] },
    hips: { pivot: [0, 12], z: 2, shapes: [
      { s: 'poly', pts: [-12, 6, 12, 6, 15, 20, -15, 20], c: 'team' },
    ] },
    armL: { pivot: [-10, -10], parent: 'body', z: 3, shapes: [
      { s: 'rect', x: -14, y: -11, w: 6, h: 17, r: 3, c: 'skin' },
      { s: 'ell', x: -11, y: 7, rx: 3.6, ry: 3.6, c: 'skin' },
    ] },
    body: { pivot: [0, 10], parent: 'hips', z: 4, shapes: [
      { s: 'ell', x: 0, y: -4, rx: 12, ry: 14, c: 'wingGreen' },
      { s: 'line', pts: [-9, -14, 9, 6], w: 2.6, c: 'leather', noLine: true },
    ] },
    cape: { pivot: [0, -16], parent: 'body', z: 5, view: 'back', shapes: [
      { s: 'poly', pts: [-13, -17, 13, -17, 16, 18, 0, 14, -16, 18], c: 'team' },
    ] },
    quiver: { pivot: [0, -6], parent: 'body', z: 5.5, view: 'back', shapes: [
      { s: 'rect', x: 4, y: -22, w: 7, h: 22, r: 2, c: 'leather' },
      { s: 'line', pts: [6, -22, 4, -30], w: 1.6, c: 'white', noLine: true },
      { s: 'line', pts: [9, -22, 10, -30], w: 1.6, c: 'white', noLine: true },
    ] },
    head: { pivot: [0, -18], parent: 'body', z: 6, shapes: [
      { s: 'ell', x: 1, y: -30, rx: 11, ry: 11, c: 'skin' },
      { s: 'poly', pts: [-11, -30, -9, -40, 2, -44, 12, -39, 13, -32, 4, -37, -6, -36], c: 'hair' },
      { s: 'rect', x: -10, y: -38, w: 22, h: 3.5, r: 1.5, c: 'team' },
    ] },
    face: { pivot: [0, -30], parent: 'head', z: 7, view: 'front', shapes: [
      { s: 'ell', x: -3, y: -29, rx: 1.6, ry: 2.1, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 6, y: -29, rx: 1.6, ry: 2.1, c: 'black', flat: true, noLine: true },
      { s: 'line', pts: [0, -23, 4, -23], w: 1.3, c: 'woodDark', noLine: true },
    ] },
    bow: { pivot: [18, -4], parent: 'armR', z: 8, zBack: 3.5, shapes: [
      { s: 'line', pts: [18, -34, 26, -20, 28, -4, 26, 12, 18, 26], w: 4, c: 'wood' },
      { s: 'line', pts: [18, -34, 18, 26], w: 1, c: 'white', noLine: true },
    ] },
    arrow: { pivot: [18, -4], parent: 'bow', z: 8.5, zBack: 3.6, shapes: [
      { s: 'line', pts: [6, -4, 30, -4], w: 1.8, c: 'woodDark', noLine: true },
      { s: 'poly', pts: [30, -7, 36, -4, 30, -1], c: 'metal' },
      { s: 'poly', pts: [6, -4, 2, -8, 2, 0], c: 'team', noLine: true },
    ] },
    armR: { pivot: [10, -10], parent: 'body', z: 9, zBack: 3.4, shapes: [
      { s: 'rect', x: 8, y: -11, w: 6, h: 15, r: 3, c: 'skin' },
      { s: 'ell', x: 12, y: 5, rx: 3.6, ry: 3.6, c: 'skin' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.5,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.03, y: -0.6 }),
        ponytail: loop({ r: 0 }, { r: 8 }),
        armR: loop({ r: -30 }, { r: -34 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ r: -28 }, { r: 0 }, { r: 28 }, { r: 0 }),
        legR: loop({ r: 28 }, { r: 0 }, { r: -28 }, { r: 0 }),
        hips: loop({ y: 0 }, { y: -2.5 }, { y: 0 }, { y: -2.5 }),
        armL: loop({ r: 18 }, { r: 0 }, { r: -18 }, { r: 0 }),
        armR: loop({ r: -30 }, { r: -24 }, { r: -30 }, { r: -24 }),
        ponytail: loop({ r: 12 }, { r: -4 }, { r: 12 }, { r: -4 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: -30 }], [I - 0.14, { r: -82 }], [I, { r: -86 }], [1, { r: -30 }]],
        armL: [[0, { r: 0 }], [I - 0.14, { r: -70, x: 4 }], [I, { r: -40 }], [1, { r: 0 }]],
        arrow: [[0, { x: 0 }], [I - 0.14, { x: -8 }], [I - 0.01, { x: -8, a: 1 }], [I, { x: 20, a: 0 }], [0.9, { x: 0, a: 0 }], [1, { x: 0, a: 1 }]],
        body: [[0, { r: 0 }], [I - 0.14, { r: -6 }], [I, { r: 2, f: -2 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.9,
      tracks: {
        hips: [[0, {}], [1, { y: 14, sy: 0.8 }]],
        body: [[0, {}], [0.4, { r: -12 }], [1, { r: 75, y: 8 }]],
        legL: [[0, {}], [1, { r: 50 }]],
        legR: [[0, {}], [1, { r: -40 }]],
        armR: [[0, {}], [1, { r: 60 }]],
        bow: [[0, {}], [1, { r: 40, a: 0.6 }]],
      },
    },
  },
};
