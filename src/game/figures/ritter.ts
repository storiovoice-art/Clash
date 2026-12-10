// Ritter: schwer gerüsteter Nahkämpfer mit Schwert, Schild (Teamfarbe), Wappenrock und Helmbusch.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const ritter: FigureDef = {
  id: 'ritter',
  cell: 1.75,
  stride: 0.8,
  windup: 0.4,
  recover: 0.3,
  impact: I,
  deathFx: 'dust',
  parts: {
    shieldBack: { pivot: [-21, 2], parent: 'armL', z: 0, view: 'back', shapes: [
      { s: 'poly', pts: [-33, -10, -11, -10, -11, 10, -22, 24, -33, 10], c: 'wood' },
      { s: 'rect', x: -24, y: -10, w: 4, h: 30, c: 'woodDark', noLine: true },
    ] },
    legL: { pivot: [-8, 14], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: -13, y: 12, w: 10, h: 25, r: 4, c: 'metalDark' },
      { s: 'ell', x: -8, y: 38, rx: 9, ry: 5, c: 'leather' },
    ] },
    legR: { pivot: [8, 14], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: 4, y: 12, w: 10, h: 25, r: 4, c: 'metalDark' },
      { s: 'ell', x: 11, y: 38, rx: 9, ry: 5, c: 'leather' },
    ] },
    hips: { pivot: [0, 12], z: 2, shapes: [{ s: 'rect', x: -16, y: 4, w: 32, h: 15, r: 6, c: 'metal' }] },
    skirt: { pivot: [0, 10], parent: 'hips', z: 3, view: 'front', shapes: [
      { s: 'poly', pts: [-11, 6, 11, 6, 13, 26, 0, 23, -13, 26], c: 'team' },
    ] },
    armL: { pivot: [-17, -12], parent: 'body', z: 4, shapes: [
      { s: 'rect', x: -23, y: -13, w: 9, h: 21, r: 4, c: 'metal' },
      { s: 'ell', x: -19, y: 9, rx: 5.5, ry: 5.5, c: 'metalDark' },
    ] },
    body: { pivot: [0, 10], parent: 'hips', z: 5, shapes: [{ s: 'ell', x: 0, y: -5, rx: 18, ry: 19, c: 'metal' }] },
    tabard: { pivot: [0, 0], parent: 'body', z: 6, view: 'front', shapes: [
      { s: 'poly', pts: [-9, -20, 9, -20, 12, 10, -12, 10], c: 'team' },
      { s: 'ell', x: 0, y: -6, rx: 4.5, ry: 5, c: 'gold' },
    ] },
    cape: { pivot: [0, -18], parent: 'body', z: 6, view: 'back', shapes: [
      { s: 'poly', pts: [-15, -20, 15, -20, 20, 24, 7, 21, 0, 25, -7, 21, -20, 24], c: 'team' },
      { s: 'line', pts: [-6, -14, -8, 20], w: 1.8, c: 'teamDark', noLine: true },
      { s: 'line', pts: [6, -14, 8, 20], w: 1.8, c: 'teamDark', noLine: true },
    ] },
    pauldrons: { pivot: [0, -16], parent: 'body', z: 7, shapes: [
      { s: 'ell', x: -17, y: -17, rx: 9, ry: 7, c: 'metal' },
      { s: 'ell', x: 17, y: -17, rx: 9, ry: 7, c: 'metal' },
    ] },
    head: { pivot: [0, -22], parent: 'body', z: 8, shapes: [
      { s: 'rect', x: -13, y: -50, w: 26, h: 30, r: 11, c: 'metal' },
      { s: 'line', pts: [0, -50, 0, -22], w: 2, c: 'metalDark', noLine: true },
    ] },
    plume: { pivot: [0, -49], parent: 'head', z: 7.5, shapes: [
      { s: 'poly', pts: [-3, -48, 2, -62, 14, -64, 22, -56, 9, -54, 5, -47], c: 'team' },
    ] },
    visor: { pivot: [0, -36], parent: 'head', z: 9, view: 'front', shapes: [
      { s: 'rect', x: -9, y: -40, w: 21, h: 6, r: 2, c: 'black', flat: true },
      { s: 'ell', x: -3, y: -37, rx: 1.6, ry: 1.6, c: 'eyeGlow', flat: true, noLine: true },
      { s: 'ell', x: 6, y: -37, rx: 1.6, ry: 1.6, c: 'eyeGlow', flat: true, noLine: true },
      { s: 'line', pts: [2, -33, 2, -25], w: 1.6, c: 'metalDark', noLine: true },
    ] },
    shield: { pivot: [-21, 2], parent: 'armL', z: 11, view: 'front', shapes: [
      { s: 'poly', pts: [-34, -10, -9, -10, -9, 10, -21.5, 25, -34, 10], c: 'gold' },
      { s: 'poly', pts: [-31, -7, -12, -7, -12, 9, -21.5, 21, -31, 9], c: 'team', noLine: true },
      { s: 'poly', pts: [-21.5, -5, -16, 3, -21.5, 12, -27, 3], c: 'white', flat: true, noLine: true, a: 0.85 },
    ] },
    sword: { pivot: [19, 11], parent: 'armR', z: 12, zBack: 4.5, shapes: [
      { s: 'poly', pts: [16, 8, 22, 8, 23, -36, 19, -44, 15, -36], c: 'metal' },
      { s: 'line', pts: [19, 4, 19, -36], w: 1.4, c: 'white', noLine: true, a: 0.6 },
      { s: 'rect', x: 11, y: 6, w: 17, h: 5, r: 2, c: 'gold' },
      { s: 'rect', x: 17, y: 11, w: 4.5, h: 9, r: 2, c: 'leather' },
      { s: 'ell', x: 19.2, y: 21, rx: 3.4, ry: 3.4, c: 'gold' },
    ] },
    armR: { pivot: [17, -12], parent: 'body', z: 13, zBack: 4.6, shapes: [
      { s: 'rect', x: 14, y: -13, w: 9, h: 21, r: 4, c: 'metal' },
      { s: 'ell', x: 19, y: 10, rx: 5.5, ry: 5.5, c: 'metalDark' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.8,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.025, y: -0.6 }),
        head: loop({ r: 0 }, { r: -2, y: -0.8 }),
        plume: loop({ r: 0 }, { r: -8 }),
        armR: loop({ r: 0 }, { r: -4 }),
        armL: loop({ r: 0 }, { r: 3 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ r: -24 }, { r: 0 }, { r: 24 }, { r: 0 }),
        legR: loop({ r: 24 }, { r: 0 }, { r: -24 }, { r: 0 }),
        hips: loop({ y: 0 }, { y: -2.5 }, { y: 0 }, { y: -2.5 }),
        body: loop({ r: -2 }, { r: 0 }, { r: 2 }, { r: 0 }),
        armL: loop({ r: 12 }, { r: 0 }, { r: -12 }, { r: 0 }),
        armR: loop({ r: -14 }, { r: 0 }, { r: 14 }, { r: 0 }),
        plume: loop({ r: 6 }, { r: -4 }, { r: 6 }, { r: -4 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -160 }], [I, { r: 55 }], [1, { r: 0 }]],
        sword: [[0, { r: 0 }], [I - 0.14, { r: -20 }], [I, { r: 25 }], [1, { r: 0 }]],
        body: [[0, { f: 0, r: 0 }], [I - 0.14, { f: -4, r: -8 }], [I, { f: 11, r: 9 }], [1, { f: 0, r: 0 }]],
        armL: [[0, { r: 0 }], [I - 0.14, { r: 10 }], [I, { r: -15, f: 3 }], [1, { r: 0 }]],
        legL: [[0, { r: 0 }], [I, { r: -14 }], [1, { r: 0 }]],
        legR: [[0, { r: 0 }], [I, { r: 12 }], [1, { r: 0 }]],
        plume: [[0, { r: 0 }], [I - 0.14, { r: 10 }], [I, { r: -12 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 1.0,
      tracks: {
        hips: [[0, {}], [0.4, { y: 6 }], [1, { y: 16, sy: 0.85 }]],
        legL: [[0, {}], [0.5, { r: 30 }], [1, { r: 70, y: -2 }]],
        legR: [[0, {}], [0.5, { r: -25 }], [1, { r: -60, y: -2 }]],
        body: [[0, {}], [0.4, { r: 10, f: 3 }], [1, { r: -78, y: 6 }]],
        head: [[0, {}], [0.6, { r: 20 }], [1, { r: 10 }]],
        armR: [[0, {}], [0.4, { r: 40 }], [1, { r: 95 }]],
        sword: [[0, {}], [1, { r: 60 }]],
        armL: [[0, {}], [1, { r: -50 }]],
      },
    },
  },
};
