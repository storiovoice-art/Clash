// Skelett: kleiner, flinker Knochenkrieger mit Kurzschwert (auch für die Skelettarmee).
// Koordinaten: 100 Einheiten = Einheitengröße, Ursprung = Standpunkt, y nach unten.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7; // Treffer-Bild 5 von 8

export const skelett: FigureDef = {
  id: 'skelett',
  cell: 1.7,
  stride: 0.75,
  windup: 0.3,
  recover: 0.25,
  impact: I,
  deathFx: 'bones',
  parts: {
    legL: { pivot: [-6, 14], parent: 'pelvis', z: 1, shapes: [
      { s: 'rect', x: -9, y: 13, w: 6, h: 24, r: 3, c: 'bone' },
      { s: 'ell', x: -7, y: 38, rx: 7, ry: 4, c: 'bone' },
    ] },
    legR: { pivot: [6, 14], parent: 'pelvis', z: 1, shapes: [
      { s: 'rect', x: 4, y: 13, w: 6, h: 24, r: 3, c: 'bone' },
      { s: 'ell', x: 9, y: 38, rx: 7, ry: 4, c: 'bone' },
    ] },
    pelvis: { pivot: [0, 12], z: 2, shapes: [{ s: 'ell', x: 0, y: 13, rx: 12, ry: 7, c: 'bone' }] },
    armL: { pivot: [-12, -10], parent: 'body', z: 3, shapes: [
      { s: 'rect', x: -16, y: -11, w: 6, h: 22, r: 3, c: 'boneDark' },
      { s: 'ell', x: -13, y: 12, rx: 4.5, ry: 4.5, c: 'boneDark' },
    ] },
    body: { pivot: [0, 10], parent: 'pelvis', z: 4, shapes: [
      { s: 'rect', x: -2.5, y: -2, w: 5, h: 16, r: 2, c: 'boneDark' },
      { s: 'ell', x: 0, y: -6, rx: 14, ry: 13, c: 'bone' },
    ] },
    ribs: { pivot: [0, 0], parent: 'body', z: 5, view: 'front', shapes: [
      { s: 'line', pts: [-9, -10, 9, -10], w: 2.6, c: 'boneDark', noLine: true },
      { s: 'line', pts: [-10, -5, 10, -5], w: 2.6, c: 'boneDark', noLine: true },
      { s: 'line', pts: [-8, 0, 8, 0], w: 2.6, c: 'boneDark', noLine: true },
    ] },
    spine: { pivot: [0, 0], parent: 'body', z: 5, view: 'back', shapes: [
      { s: 'line', pts: [0, -16, 0, 4], w: 3, c: 'boneDark', noLine: true },
      { s: 'line', pts: [-8, -9, 8, -9], w: 2.4, c: 'boneDark', noLine: true },
      { s: 'line', pts: [-8, -3, 8, -3], w: 2.4, c: 'boneDark', noLine: true },
    ] },
    belt: { pivot: [0, 10], parent: 'pelvis', z: 6, shapes: [
      { s: 'rect', x: -13, y: 6, w: 26, h: 7, r: 3, c: 'team' },
      { s: 'poly', pts: [6, 12, 12, 12, 13, 22, 7, 20], c: 'team' },
    ] },
    head: { pivot: [0, -17], parent: 'body', z: 7, shapes: [
      { s: 'rect', x: -6, y: -24, w: 15, h: 9, r: 3, c: 'boneDark' },
      { s: 'ell', x: 1, y: -33, rx: 15, ry: 14, c: 'bone' },
    ] },
    face: { pivot: [0, -17], parent: 'head', z: 8, view: 'front', shapes: [
      { s: 'ell', x: -4, y: -33, rx: 4.5, ry: 5, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 8, y: -33, rx: 4.5, ry: 5, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: -4, y: -33, rx: 1.8, ry: 1.8, c: 'eyeRed', flat: true, noLine: true },
      { s: 'ell', x: 8, y: -33, rx: 1.8, ry: 1.8, c: 'eyeRed', flat: true, noLine: true },
      { s: 'poly', pts: [2, -27, 4, -24, 0, -24], c: 'black', flat: true, noLine: true },
      { s: 'line', pts: [-3, -19, 7, -19], w: 1.6, c: 'black', noLine: true },
    ] },
    sword: { pivot: [13, 11], parent: 'armR', z: 9, zBack: 3.5, shapes: [
      { s: 'poly', pts: [11, 8, 16, 8, 17, -24, 13.5, -30, 10, -24], c: 'metal' },
      { s: 'rect', x: 7, y: 6, w: 13, h: 4.5, r: 2, c: 'gold' },
      { s: 'rect', x: 11.5, y: 10, w: 4, h: 7, r: 1.5, c: 'leather' },
    ] },
    armR: { pivot: [12, -10], parent: 'body', z: 10, zBack: 3.6, shapes: [
      { s: 'rect', x: 10, y: -11, w: 6, h: 22, r: 3, c: 'bone' },
      { s: 'ell', x: 13.5, y: 12, rx: 4.5, ry: 4.5, c: 'bone' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.4,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.035, y: -0.6 }),
        head: loop({ y: 0, r: 0 }, { y: -1.2, r: -3 }),
        armR: loop({ r: 0 }, { r: -5 }),
        armL: loop({ r: 0 }, { r: 5 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ r: -30 }, { r: 0 }, { r: 30 }, { r: 0 }),
        legR: loop({ r: 30 }, { r: 0 }, { r: -30 }, { r: 0 }),
        pelvis: loop({ y: 0 }, { y: -3 }, { y: 0 }, { y: -3 }),
        body: loop({ r: -3 }, { r: 0 }, { r: 3 }, { r: 0 }),
        armL: loop({ r: 25 }, { r: 0 }, { r: -25 }, { r: 0 }),
        armR: loop({ r: -18 }, { r: 0 }, { r: 18 }, { r: 0 }),
        head: loop({ r: 3 }, { r: 0 }, { r: -3 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -150 }], [I, { r: 40 }], [1, { r: 0 }]],
        sword: [[0, { r: 0 }], [I - 0.14, { r: -25 }], [I, { r: 20 }], [1, { r: 0 }]],
        body: [[0, { f: 0, r: 0 }], [I - 0.14, { f: -3, r: -8 }], [I, { f: 9, r: 10 }], [1, { f: 0, r: 0 }]],
        head: [[0, { r: 0 }], [I, { r: 8 }], [1, { r: 0 }]],
        armL: [[0, { r: 0 }], [I - 0.14, { r: 25 }], [I, { r: -20 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.75,
      tracks: {
        head: [[0, {}], [0.35, { x: 8, y: -16, r: 40 }], [1, { x: 22, y: 46, r: 130 }]],
        armR: [[0, {}], [0.4, { r: -60 }], [1, { x: 10, y: 26, r: 110 }]],
        armL: [[0, {}], [1, { x: -8, y: 24, r: -100 }]],
        sword: [[0, {}], [1, { r: 80 }]],
        body: [[0, {}], [0.4, { y: -4, r: -10 }], [1, { y: 14, r: -70, sy: 0.85 }]],
        legL: [[0, {}], [1, { r: 70, y: 2 }]],
        legR: [[0, {}], [1, { r: -75, y: 2 }]],
        pelvis: [[0, {}], [1, { y: 10 }]],
      },
    },
  },
};
