// Greif: schneller Flieger mit weißem Adlerkopf, goldbraunem Löwenkörper, großen Schwingen
// und Halsband in Teamfarbe. Greift im Sturzflug mit Schnabel und Krallen an. Tod: stürzt ab.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const greif: FigureDef = {
  id: 'greif',
  cell: 2.0,
  stride: 1,
  windup: 0.3,
  recover: 0.25,
  impact: I,
  deathFx: 'crash',
  parts: {
    wingBack: { pivot: [-6, -12], parent: 'body', z: 0, shapes: [
      { s: 'poly', pts: [-6, -12, -30, -56, -58, -50, -50, -36, -60, -30, -44, -20, -50, -12, -24, -4], c: 'griffinDark' },
      { s: 'line', pts: [-30, -54, -40, -24], w: 1.6, c: 'feather', noLine: true },
    ] },
    tail: { pivot: [-22, 6], parent: 'body', z: 1, shapes: [
      { s: 'poly', pts: [-20, 2, -40, 14, -48, 4, -54, 10, -48, 18, -22, 14], c: 'griffin' },
      { s: 'ell', x: -52, y: 12, rx: 5, ry: 4, c: 'griffinDark' },
    ] },
    legs: { pivot: [0, 16], parent: 'body', z: 2, shapes: [
      { s: 'rect', x: -16, y: 12, w: 7, h: 14, r: 3, c: 'griffinDark' },
      { s: 'rect', x: 10, y: 12, w: 7, h: 14, r: 3, c: 'beak' },
      { s: 'poly', pts: [8, 26, 11, 32, 13, 26, 16, 32, 18, 26], c: 'black' },
    ] },
    body: { pivot: [0, 4], z: 3, shapes: [
      { s: 'ell', x: -2, y: 2, rx: 26, ry: 17, c: 'griffin' },
      { s: 'ell', x: 8, y: 6, rx: 12, ry: 10, c: 'belly', a: 0.6 },
    ] },
    collar: { pivot: [14, -10], parent: 'body', z: 4, shapes: [
      { s: 'ell', x: 14, y: -10, rx: 11, ry: 7, rot: -30, c: 'team' },
      { s: 'ell', x: 18, y: -6, rx: 2.4, ry: 2.4, c: 'gold' },
    ] },
    neck: { pivot: [16, -12], parent: 'body', z: 5, shapes: [
      { s: 'ell', x: 20, y: -20, rx: 10, ry: 13, rot: 25, c: 'feather' },
    ] },
    head: { pivot: [22, -28], parent: 'neck', z: 6, shapes: [
      { s: 'ell', x: 24, y: -32, rx: 12, ry: 11, c: 'feather' },
      { s: 'poly', pts: [32, -36, 46, -30, 40, -24, 32, -26], c: 'beak' },
      { s: 'poly', pts: [14, -38, 8, -46, 18, -42], c: 'feather' },
    ] },
    face: { pivot: [26, -34], parent: 'head', z: 7, view: 'front', shapes: [
      { s: 'ell', x: 26, y: -35, rx: 2.4, ry: 2.6, c: 'eyeGlow', flat: true, noLine: true },
      { s: 'ell', x: 26.5, y: -35, rx: 1.1, ry: 1.6, c: 'black', flat: true, noLine: true },
    ] },
    wingFront: { pivot: [0, -12], parent: 'body', z: 8, shapes: [
      { s: 'poly', pts: [0, -12, -8, -64, 20, -62, 16, -48, 26, -44, 14, -32, 18, -22, 6, -10], c: 'griffin' },
      { s: 'line', pts: [-6, -60, 10, -14], w: 1.6, c: 'griffinDark', noLine: true },
      { s: 'line', pts: [16, -48, 6, -24], w: 1.4, c: 'feather', noLine: true },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 0.8,
      tracks: {
        wingFront: loop({ r: -20 }, { r: 16 }),
        wingBack: loop({ r: 18 }, { r: -14 }),
        body: loop({ y: 0 }, { y: -3 }),
        tail: loop({ r: 6 }, { r: -6 }),
        neck: loop({ r: 0 }, { r: -4 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'time',
      dur: 0.5,
      tracks: {
        wingFront: loop({ r: -38 }, { r: 30 }),
        wingBack: loop({ r: 34 }, { r: -26 }),
        body: loop({ y: 2, r: 4 }, { y: -4, r: 7 }),
        tail: loop({ r: 10 }, { r: -10 }),
        neck: loop({ r: -3 }, { r: 3 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        neck: [[0, { r: 0 }], [I - 0.14, { r: -28, f: -4 }], [I, { r: 22, f: 8 }], [1, { r: 0 }]],
        legs: [[0, { r: 0 }], [I - 0.14, { r: -30 }], [I, { r: 30, f: 6 }], [1, { r: 0 }]],
        body: [[0, { f: 0 }], [I - 0.14, { f: -6, r: -8 }], [I, { f: 8, r: 8 }], [1, { f: 0 }]],
        wingFront: [[0, { r: 0 }], [I - 0.14, { r: -36 }], [I, { r: 24 }], [1, { r: 0 }]],
        wingBack: [[0, { r: 0 }], [I - 0.14, { r: 30 }], [I, { r: -20 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 1.0,
      tracks: {
        body: [[0, {}], [0.3, { r: -16, y: -4 }], [1, { r: 85, y: 10 }]],
        wingFront: [[0, {}], [0.3, { r: -40 }], [1, { r: 75 }]],
        wingBack: [[0, {}], [0.3, { r: 30 }], [1, { r: -70 }]],
        neck: [[0, {}], [1, { r: 45 }]],
        tail: [[0, {}], [1, { r: -30 }]],
      },
    },
  },
};
