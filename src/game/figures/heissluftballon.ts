// Heißluftballon: großer Stoffballon mit Streifen in Teamfarbe, Seilen und Weidenkorb voller Bomben.
// Wirft Bomben senkrecht nach unten. Tod: Hülle fällt in sich zusammen, der Korb stürzt ab.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const heissluftballon: FigureDef = {
  id: 'heissluftballon',
  cell: 2.1,
  stride: 1,
  windup: 0.5,
  recover: 0.45,
  impact: I,
  muzzle: [0, 34],
  deathFx: 'crash',
  parts: {
    ropes: { pivot: [0, 6], parent: 'basket', z: 1, shapes: [
      { s: 'line', pts: [-26, -14, -14, 16], w: 1.6, c: 'rope', noLine: true },
      { s: 'line', pts: [26, -14, 14, 16], w: 1.6, c: 'rope', noLine: true },
      { s: 'line', pts: [-9, -10, -6, 16], w: 1.4, c: 'rope', noLine: true },
      { s: 'line', pts: [9, -10, 6, 16], w: 1.4, c: 'rope', noLine: true },
    ] },
    envelope: { pivot: [0, -8], parent: 'basket', z: 2, shapes: [
      { s: 'ell', x: 0, y: -40, rx: 36, ry: 38, c: 'balloon' },
      { s: 'poly', pts: [-36, -40, -12, -78, -6, -78, -18, -40, -12, -8, -20, -10], c: 'team' },
      { s: 'poly', pts: [36, -40, 12, -78, 6, -78, 18, -40, 12, -8, 20, -10], c: 'team' },
      { s: 'poly', pts: [-5, -78, 5, -78, 6, -40, 4, -6, -4, -6, -6, -40], c: 'teamDark' },
      { s: 'rect', x: -14, y: -10, w: 28, h: 7, r: 3, c: 'woodDark' },
    ] },
    patch: { pivot: [0, -40], parent: 'envelope', z: 2.5, view: 'front', shapes: [
      { s: 'ell', x: -22, y: -50, rx: 6, ry: 5, c: 'balloon', a: 0.9 },
      { s: 'line', pts: [-26, -50, -18, -50], w: 1.2, c: 'rope', noLine: true },
    ] },
    basket: { pivot: [0, 24], z: 3, shapes: [
      { s: 'poly', pts: [-16, 14, 16, 14, 12, 34, -12, 34], c: 'wood' },
      { s: 'line', pts: [-15, 20, 15, 20], w: 1.6, c: 'woodDark', noLine: true },
      { s: 'line', pts: [-13, 27, 13, 27], w: 1.6, c: 'woodDark', noLine: true },
      { s: 'rect', x: -18, y: 11, w: 36, h: 5, r: 2, c: 'woodDark' },
    ] },
    bombs: { pivot: [0, 12], parent: 'basket', z: 2.8, shapes: [
      { s: 'ell', x: -7, y: 10, rx: 5, ry: 5, c: 'black' },
      { s: 'ell', x: 6, y: 9, rx: 5, ry: 5, c: 'black' },
    ] },
    bomb: { pivot: [0, 30], parent: 'basket', z: 2.9, shapes: [
      { s: 'ell', x: 0, y: 40, rx: 6, ry: 6, c: 'black' },
      { s: 'line', pts: [2, 34, 5, 30], w: 1.6, c: 'rope', noLine: true },
      { s: 'ell', x: 5.5, y: 29.5, rx: 2, ry: 2, c: 'fire', flat: true, noLine: true },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 2.2,
      tracks: {
        basket: loop({ r: -3, y: 0 }, { r: 3, y: -2 }),
        envelope: loop({ sx: 1, sy: 1 }, { sx: 1.03, sy: 0.98 }),
        bomb: loop({ y: -14 }, { y: -14 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'time',
      dur: 1.6,
      tracks: {
        basket: loop({ r: -5, y: 0 }, { r: 0, y: -3 }, { r: 5, y: 0 }, { r: 0, y: -3 }),
        envelope: loop({ r: 3, sx: 1 }, { r: 0, sx: 1.03 }, { r: -3, sx: 1 }, { r: 0, sx: 1.03 }),
        bomb: loop({ y: -14 }, { y: -14 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        basket: [[0, { r: 0 }], [I - 0.14, { r: -6 }], [I, { r: 5, y: -3 }], [1, { r: 0 }]],
        bomb: [[0, { y: -14 }], [I - 0.14, { y: -6 }], [I, { y: 8 }], [I + 0.12, { y: 16, a: 0 }], [0.95, { y: -14, a: 0 }], [1, { y: -14 }]],
        envelope: [[0, { sy: 1 }], [I, { sy: 1.04 }], [1, { sy: 1 }]],
      },
    },
    death: {
      frames: 8,
      dur: 1.2,
      tracks: {
        envelope: [[0, {}], [0.3, { sx: 1.1, sy: 0.85 }], [1, { sx: 0.6, sy: 0.25, y: 30, r: 25 }]],
        ropes: [[0, {}], [1, { sy: 0.5, a: 0 }]],
        basket: [[0, {}], [0.5, { r: 20 }], [1, { r: 60, y: 8 }]],
        bomb: [[0, { a: 0 }], [1, { a: 0 }]],
      },
    },
  },
};
