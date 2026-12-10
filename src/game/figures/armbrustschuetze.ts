// Armbrustschütze: einzelner, leicht gerüsteter Schütze mit Eisenhut, Wappenrock in Teamfarbe und Armbrust.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const armbrustschuetze: FigureDef = {
  id: 'armbrustschuetze',
  cell: 1.75,
  stride: 0.75,
  windup: 0.35,
  recover: 0.35,
  impact: I,
  muzzle: [30, -6],
  deathFx: 'dust',
  parts: {
    legL: { pivot: [-6, 14], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: -10, y: 12, w: 8, h: 24, r: 3, c: 'leather' },
      { s: 'ell', x: -6, y: 37, rx: 7, ry: 4.5, c: 'woodDark' },
    ] },
    legR: { pivot: [6, 14], parent: 'hips', z: 1, shapes: [
      { s: 'rect', x: 3, y: 12, w: 8, h: 24, r: 3, c: 'leather' },
      { s: 'ell', x: 9, y: 37, rx: 7, ry: 4.5, c: 'woodDark' },
    ] },
    hips: { pivot: [0, 12], z: 2, shapes: [{ s: 'rect', x: -12, y: 6, w: 24, h: 12, r: 5, c: 'woodDark' }] },
    armL: { pivot: [-11, -10], parent: 'body', z: 3, shapes: [
      { s: 'rect', x: -15, y: -11, w: 7, h: 18, r: 3, c: 'metalDark' },
      { s: 'ell', x: -11, y: 8, rx: 4, ry: 4, c: 'skin' },
    ] },
    body: { pivot: [0, 10], parent: 'hips', z: 4, shapes: [
      { s: 'ell', x: 0, y: -4, rx: 13, ry: 15, c: 'metalDark' },
      { s: 'poly', pts: [-10, -14, 10, -14, 12, 12, -12, 12], c: 'team' },
      { s: 'line', pts: [0, -12, 0, 10], w: 2.4, c: 'teamLight', noLine: true },
    ] },
    quiver: { pivot: [0, -6], parent: 'body', z: 5.5, view: 'back', shapes: [
      { s: 'rect', x: -12, y: -20, w: 7, h: 22, r: 2, c: 'leather' },
      { s: 'line', pts: [-10, -20, -12, -28], w: 1.6, c: 'metal', noLine: true },
    ] },
    head: { pivot: [0, -18], parent: 'body', z: 6, shapes: [
      { s: 'ell', x: 1, y: -30, rx: 12, ry: 12, c: 'skin' },
      { s: 'poly', pts: [-18, -34, -10, -38, -8, -46, 10, -46, 12, -38, 20, -34], c: 'metal' },
    ] },
    face: { pivot: [0, -30], parent: 'head', z: 7, view: 'front', shapes: [
      { s: 'ell', x: -2, y: -29, rx: 1.7, ry: 2.2, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 7, y: -29, rx: 1.7, ry: 2.2, c: 'black', flat: true, noLine: true },
      { s: 'poly', pts: [-6, -24, 10, -24, 6, -18, -2, -18], c: 'hair' },
    ] },
    crossbow: { pivot: [14, -2], parent: 'armR', z: 8, zBack: 7, shapes: [
      { s: 'rect', x: 6, y: -5, w: 26, h: 6, r: 2, c: 'woodDark' },
      { s: 'line', pts: [26, -17, 30, -2, 26, 13], w: 3, c: 'metal' },
      { s: 'line', pts: [26, -16, 18, -2, 26, 12], w: 1.2, c: 'white', noLine: true },
    ] },
    armR: { pivot: [11, -10], parent: 'body', z: 9, zBack: 7.5, shapes: [
      { s: 'rect', x: 8, y: -11, w: 7, h: 14, r: 3, c: 'metalDark' },
      { s: 'ell', x: 13, y: 0, rx: 4, ry: 4, c: 'skin' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.5,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.03, y: -0.5 }),
        head: loop({ r: 0 }, { r: -3 }),
        armR: loop({ r: 0 }, { r: -3 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ r: -28 }, { r: 0 }, { r: 28 }, { r: 0 }),
        legR: loop({ r: 28 }, { r: 0 }, { r: -28 }, { r: 0 }),
        hips: loop({ y: 0 }, { y: -2.5 }, { y: 0 }, { y: -2.5 }),
        armL: loop({ r: 20 }, { r: 0 }, { r: -20 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -12, f: 3 }], [I, { r: -16, x: -4, f: -2 }], [0.85, { r: 25 }], [1, { r: 0 }]],
        crossbow: [[0, { r: 0 }], [I, { r: -6 }], [0.85, { r: 20 }], [1, { r: 0 }]],
        body: [[0, { f: 0 }], [I - 0.14, { f: 3 }], [I, { f: -4, r: -4 }], [1, { f: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.8,
      tracks: {
        hips: [[0, {}], [1, { y: 12, sy: 0.85 }]],
        body: [[0, {}], [0.4, { r: 12, f: 3 }], [1, { r: 80, y: 6 }]],
        legL: [[0, {}], [1, { r: 60 }]],
        legR: [[0, {}], [1, { r: -50 }]],
        armR: [[0, {}], [1, { r: -80 }]],
        head: [[0, {}], [1, { r: 20 }]],
      },
    },
  },
};
