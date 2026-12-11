// Luftabwehrturm: Gebäude mit Steinsockel, Drehkranz und schräg nach oben zeigendem Doppelrohr,
// Wimpel in Teamfarbe. Schießt nur auf Flieger. Gebäude laufen nicht: keine Lauf-Animation.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const luftabwehrturm: FigureDef = {
  id: 'luftabwehrturm',
  cell: 1.75,
  stride: 1,
  windup: 0.12,
  recover: 0.12,
  impact: I,
  muzzle: [26, -52],
  deathFx: 'debris',
  parts: {
    base: { pivot: [0, 30], z: 0, shapes: [
      { s: 'rect', x: -34, y: 10, w: 68, h: 28, r: 8, c: 'stoneDark' },
      { s: 'line', pts: [-28, 22, 28, 22], w: 2, c: 'stone', noLine: true },
      { s: 'ell', x: 0, y: 10, rx: 32, ry: 12, c: 'stone' },
      { s: 'rect', x: -30, y: 28, w: 60, h: 5, r: 2, c: 'team', noLine: true },
    ] },
    flag: { pivot: [28, 6], parent: 'base', z: 1, shapes: [
      { s: 'line', pts: [28, 10, 28, -34], w: 2.4, c: 'woodDark' },
      { s: 'poly', pts: [28, -34, 46, -28, 28, -20], c: 'team' },
    ] },
    ring: { pivot: [0, 4], parent: 'base', z: 2, shapes: [
      { s: 'ell', x: 0, y: 4, rx: 20, ry: 9, c: 'metalDark' },
      { s: 'rect', x: -12, y: -10, w: 24, h: 16, r: 5, c: 'metal' },
      { s: 'rect', x: -12, y: -4, w: 24, h: 4, r: 1, c: 'teamDark', noLine: true },
    ] },
    barrels: { pivot: [0, -6], parent: 'ring', z: 3, shapes: [
      { s: 'poly', pts: [-6, -4, 2, -10, 26, -50, 18, -54], c: 'metalDark' },
      { s: 'poly', pts: [2, -2, 10, -8, 32, -46, 24, -50], c: 'metal' },
      { s: 'ell', x: 22, y: -53, rx: 4.5, ry: 3, rot: -30, c: 'black' },
      { s: 'ell', x: 28, y: -49, rx: 4.5, ry: 3, rot: -30, c: 'black' },
      { s: 'ell', x: 0, y: -6, rx: 7, ry: 7, c: 'metal' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 2.4,
      tracks: {
        barrels: loop({ r: 0 }, { r: -8 }, { r: 4 }),
        flag: loop({ sx: 1 }, { sx: 0.9 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        barrels: [[0, { r: 0 }], [I - 0.14, { r: -2 }], [I, { r: -4, x: -5, y: 5 }], [1, { r: 0 }]],
        ring: [[0, { y: 0 }], [I, { y: 2 }], [1, { y: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.9,
      tracks: {
        barrels: [[0, {}], [0.4, { y: -12, r: 20 }], [1, { y: 26, x: -10, r: 80 }]],
        ring: [[0, {}], [1, { y: 12, r: 15, sy: 0.7 }]],
        flag: [[0, {}], [1, { r: 80, y: 10 }]],
        base: [[0, {}], [1, { sy: 0.7, y: 8 }]],
      },
    },
  },
};
