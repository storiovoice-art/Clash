// Hexe: grünliche Haut, dunkles Kleid, Tuch in Teamfarbe, krummer Hut, Giftkugel in der Hand.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const hexe: FigureDef = {
  id: 'hexe',
  cell: 1.8,
  stride: 0.7,
  windup: 0.4,
  recover: 0.35,
  impact: I,
  muzzle: [24, -16],
  deathFx: 'dust',
  parts: {
    legL: { pivot: [-6, 16], parent: 'hips', z: 1, shapes: [{ s: 'ell', x: -7, y: 38, rx: 7, ry: 4.5, c: 'black' }] },
    legR: { pivot: [6, 16], parent: 'hips', z: 1, shapes: [{ s: 'ell', x: 8, y: 38, rx: 7, ry: 4.5, c: 'black' }] },
    hips: { pivot: [0, 12], z: 2, shapes: [{ s: 'poly', pts: [-13, 0, 13, 0, 18, 36, 9, 32, 0, 36, -9, 32, -18, 36], c: 'cloth' }] },
    armL: { pivot: [-11, -12], parent: 'body', z: 3, shapes: [
      { s: 'rect', x: -15, y: -13, w: 7, h: 18, r: 3, c: 'cloth' },
      { s: 'ell', x: -11, y: 7, rx: 4, ry: 4, c: 'witchSkin' },
    ] },
    body: { pivot: [0, 8], parent: 'hips', z: 4, shapes: [
      { s: 'poly', pts: [-12, -18, 12, -18, 14, 8, -14, 8], c: 'cloth' },
      { s: 'poly', pts: [-14, -18, 14, -18, 8, -4, 0, 0, -8, -4], c: 'team' },
    ] },
    head: { pivot: [0, -20], parent: 'body', z: 6, shapes: [
      { s: 'ell', x: 1, y: -29, rx: 11, ry: 11, c: 'witchSkin' },
      { s: 'poly', pts: [-11, -30, -13, -14, -6, -20], c: 'hair' },
      { s: 'poly', pts: [12, -30, 14, -14, 8, -20], c: 'hair' },
    ] },
    face: { pivot: [0, -28], parent: 'head', z: 6.5, view: 'front', shapes: [
      { s: 'ell', x: -3, y: -30, rx: 1.8, ry: 2.2, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 6, y: -30, rx: 1.8, ry: 2.2, c: 'black', flat: true, noLine: true },
      { s: 'poly', pts: [1, -29, 6, -23, 1, -24], c: 'witchSkin' },
    ] },
    hat: { pivot: [0, -37], parent: 'head', z: 7, shapes: [
      { s: 'ell', x: 1, y: -37, rx: 20, ry: 5, c: 'black' },
      { s: 'poly', pts: [-10, -38, 12, -38, 8, -54, 20, -62, 0, -58], c: 'black' },
      { s: 'rect', x: -10, y: -43, w: 21, h: 4, r: 2, c: 'team' },
    ] },
    orb: { pivot: [16, -2], parent: 'armR', z: 8, zBack: 3.5, shapes: [
      { s: 'ell', x: 17, y: -6, rx: 7, ry: 7, c: 'poison' },
      { s: 'ell', x: 15, y: -8, rx: 2.5, ry: 2.5, c: 'white', noLine: true, flat: true, a: 0.8 },
    ] },
    armR: { pivot: [11, -12], parent: 'body', z: 9, zBack: 3.6, shapes: [
      { s: 'rect', x: 8, y: -13, w: 7, h: 13, r: 3, c: 'cloth' },
      { s: 'ell', x: 13, y: 0, rx: 4, ry: 4, c: 'witchSkin' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.5,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.03, y: -0.6 }),
        orb: loop({ sx: 1, sy: 1 }, { sx: 1.15, sy: 1.15 }),
        hat: loop({ r: 0 }, { r: -4 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ x: -4 }, { y: -2 }, { x: 4 }, { y: -2 }),
        legR: loop({ x: 4 }, { y: -2 }, { x: -4 }, { y: -2 }),
        hips: loop({ y: 0, r: -2 }, { y: -2 }, { y: 0, r: 2 }, { y: -2 }),
        armL: loop({ r: 18 }, { r: 0 }, { r: -18 }, { r: 0 }),
        hat: loop({ r: 3 }, { r: 0 }, { r: -3 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -120 }], [I, { r: 20, f: 4 }], [1, { r: 0 }]],
        orb: [[0, { a: 1 }], [I - 0.05, { a: 1, sx: 1.3, sy: 1.3 }], [I, { a: 0 }], [0.9, { a: 0 }], [1, { a: 1 }]],
        body: [[0, { r: 0 }], [I - 0.14, { r: -6, f: -3 }], [I, { r: 8, f: 4 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.8,
      tracks: {
        hips: [[0, {}], [1, { y: 10, sy: 0.8 }]],
        body: [[0, {}], [0.4, { r: -10 }], [1, { r: -80, y: 8 }]],
        hat: [[0, {}], [0.5, { y: -12, r: 30 }], [1, { x: 24, y: 40, r: 100 }]],
        orb: [[0, {}], [0.5, { a: 0.5 }], [1, { a: 0 }]],
      },
    },
  },
};
