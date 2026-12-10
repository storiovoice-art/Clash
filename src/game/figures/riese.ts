// Riese: riesiger Kraftprotz mit Fäusten, Lendenschurz und Gürtel in Teamfarbe.
// Tod: stürzt nach hinten um.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const riese: FigureDef = {
  id: 'riese',
  cell: 1.75,
  stride: 0.9,
  windup: 0.6,
  recover: 0.5,
  impact: I,
  deathFx: 'dust',
  parts: {
    legL: { pivot: [-11, 12], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: -18, y: 10, w: 14, h: 26, r: 6, c: 'skin' },
      { s: 'ell', x: -11, y: 38, rx: 11, ry: 5.5, c: 'leather' },
    ] },
    legR: { pivot: [11, 12], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: 4, y: 10, w: 14, h: 26, r: 6, c: 'skin' },
      { s: 'ell', x: 12, y: 38, rx: 11, ry: 5.5, c: 'leather' },
    ] },
    hips: { pivot: [0, 10], z: 2, shapes: [
      { s: 'poly', pts: [-20, 2, 20, 2, 22, 20, 8, 24, 0, 18, -8, 24, -22, 20], c: 'leather' },
    ] },
    armL: { pivot: [-24, -16], parent: 'body', z: 3, shapes: [
      { s: 'rect', x: -32, y: -20, w: 14, h: 30, r: 6, c: 'skin' },
      { s: 'ell', x: -25, y: 14, rx: 9, ry: 9, c: 'skin' },
    ] },
    body: { pivot: [0, 6], parent: 'hips', z: 4, shapes: [
      { s: 'ell', x: 0, y: -12, rx: 26, ry: 22, c: 'skin' },
      { s: 'line', pts: [-12, -18, 12, -18], w: 2, c: 'skinDark', noLine: true },
      { s: 'line', pts: [0, -18, 0, 2], w: 2, c: 'skinDark', noLine: true },
    ] },
    belt: { pivot: [0, 4], parent: 'hips', z: 5, shapes: [
      { s: 'rect', x: -24, y: -2, w: 48, h: 9, r: 4, c: 'team' },
      { s: 'rect', x: -5, y: -3, w: 10, h: 11, r: 2, c: 'gold' },
    ] },
    strap: { pivot: [0, -12], parent: 'body', z: 5, shapes: [{ s: 'line', pts: [-20, -28, 18, 2], w: 6, c: 'teamDark' }] },
    head: { pivot: [0, -32], parent: 'body', z: 6, shapes: [
      { s: 'ell', x: 2, y: -40, rx: 14, ry: 13, c: 'skin' },
      { s: 'ell', x: -12, y: -40, rx: 4, ry: 5, c: 'skinDark' },
    ] },
    face: { pivot: [0, -40], parent: 'head', z: 6.5, view: 'front', shapes: [
      { s: 'rect', x: -7, y: -46, w: 20, h: 4, r: 2, c: 'hair', noLine: true },
      { s: 'ell', x: -1, y: -40, rx: 2, ry: 2.2, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 8, y: -40, rx: 2, ry: 2.2, c: 'black', flat: true, noLine: true },
      { s: 'line', pts: [-1, -32, 8, -32], w: 2, c: 'black', noLine: true },
    ] },
    hairBack: { pivot: [0, -44], parent: 'head', z: 6.6, view: 'back', shapes: [{ s: 'ell', x: 2, y: -46, rx: 12, ry: 7, c: 'hair' }] },
    armR: { pivot: [24, -16], parent: 'body', z: 8, zBack: 3.5, shapes: [
      { s: 'rect', x: 18, y: -20, w: 14, h: 30, r: 6, c: 'skin' },
      { s: 'ell', x: 26, y: 14, rx: 9, ry: 9, c: 'skin' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.8,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.04, y: -1 }),
        armL: loop({ r: 0 }, { r: 5 }),
        armR: loop({ r: 0 }, { r: -5 }),
        head: loop({ r: 0 }, { r: -2 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ r: -22 }, { r: 0 }, { r: 22 }, { r: 0 }),
        legR: loop({ r: 22 }, { r: 0 }, { r: -22 }, { r: 0 }),
        hips: loop({ y: 0 }, { y: -3 }, { y: 0 }, { y: -3 }),
        body: loop({ r: -4 }, { r: 0 }, { r: 4 }, { r: 0 }),
        armL: loop({ r: 18 }, { r: 0 }, { r: -18 }, { r: 0 }),
        armR: loop({ r: -18 }, { r: 0 }, { r: 18 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -160, y: -4 }], [I, { r: -20, f: 8 }], [1, { r: 0 }]],
        armL: [[0, { r: 0 }], [I - 0.14, { r: 30 }], [I, { r: -10 }], [1, { r: 0 }]],
        body: [[0, { r: 0, f: 0 }], [I - 0.14, { r: -10, f: -4, y: -2 }], [I, { r: 12, f: 8, y: 2 }], [1, { r: 0, f: 0 }]],
        head: [[0, { r: 0 }], [I, { r: 8 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 1.1,
      tracks: {
        hips: [[0, {}], [0.3, { r: 5 }], [1, { r: -85, y: 14, x: -10 }]],
        legL: [[0, {}], [1, { r: 20 }]],
        legR: [[0, {}], [1, { r: -10 }]],
        armL: [[0, {}], [0.4, { r: -40 }], [1, { r: -110 }]],
        armR: [[0, {}], [0.4, { r: -60 }], [1, { r: -150 }]],
        head: [[0, {}], [1, { r: -20 }]],
      },
    },
  },
};
