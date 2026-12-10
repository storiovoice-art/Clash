// Kanonenturm: Gebäude mit Holzsockel, Steinring und schwenkbarer Kanone, Wimpel in Teamfarbe.
// Gebäude laufen nicht: keine Lauf-Animation.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const kanonenturm: FigureDef = {
  id: 'kanonenturm',
  cell: 1.7,
  stride: 1,
  windup: 0.25,
  recover: 0.3,
  impact: I,
  muzzle: [40, -14],
  deathFx: 'debris',
  parts: {
    base: { pivot: [0, 30], z: 0, shapes: [
      { s: 'rect', x: -36, y: 14, w: 72, h: 24, r: 7, c: 'woodDark' },
      { s: 'line', pts: [-30, 26, 30, 26], w: 2, c: 'wood', noLine: true },
      { s: 'ell', x: 0, y: 12, rx: 34, ry: 12, c: 'stone' },
    ] },
    flag: { pivot: [-26, 6], parent: 'base', z: 1, shapes: [
      { s: 'line', pts: [-28, 10, -28, -36], w: 2.4, c: 'woodDark' },
      { s: 'poly', pts: [-28, -36, -8, -30, -28, -22], c: 'team' },
    ] },
    carriage: { pivot: [0, 6], parent: 'base', z: 2, shapes: [
      { s: 'rect', x: -18, y: -6, w: 30, h: 16, r: 4, c: 'wood' },
      { s: 'ell', x: -8, y: 10, rx: 8, ry: 8, c: 'woodDark' },
    ] },
    barrel: { pivot: [0, -8], parent: 'carriage', z: 3, shapes: [
      { s: 'rect', x: -14, y: -20, w: 50, h: 18, r: 8, c: 'metalDark' },
      { s: 'rect', x: 30, y: -22, w: 9, h: 22, r: 3, c: 'metal' },
      { s: 'rect', x: 0, y: -21, w: 5, h: 20, r: 1, c: 'teamDark' },
      { s: 'ell', x: -14, y: -11, rx: 6, ry: 6, c: 'metal' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 2,
      tracks: {
        barrel: loop({ r: 0 }, { r: -3 }),
        flag: loop({ sx: 1 }, { sx: 0.9 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        barrel: [[0, { x: 0, r: 0 }], [I - 0.14, { r: -4 }], [I, { x: -10, r: -8, f: 8 }], [1, { x: 0, r: 0 }]],
        carriage: [[0, { x: 0 }], [I, { x: -4 }], [1, { x: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.9,
      tracks: {
        barrel: [[0, {}], [0.4, { y: -14, r: -30 }], [1, { y: 28, x: 14, r: 60 }]],
        carriage: [[0, {}], [1, { y: 12, r: -20, sy: 0.7 }]],
        flag: [[0, {}], [1, { r: -80, y: 10 }]],
        base: [[0, {}], [1, { sy: 0.7, y: 8 }]],
      },
    },
  },
};
