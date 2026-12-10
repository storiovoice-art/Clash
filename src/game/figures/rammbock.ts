// Rammbock: fahrbarer Rammbalken mit Widderkopf aus Metall, Dach in Teamfarbe und vier Rädern.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const rammbock: FigureDef = {
  id: 'rammbock',
  cell: 1.7,
  stride: 1.1,
  windup: 0.5,
  recover: 0.45,
  impact: I,
  deathFx: 'debris',
  parts: {
    wheelBack: { pivot: [-18, 24], parent: 'frame', z: 0, shapes: [
      { s: 'ell', x: -18, y: 24, rx: 10, ry: 10, c: 'woodDark' },
      { s: 'line', pts: [-26, 24, -10, 24], w: 2, c: 'wood', noLine: true },
      { s: 'line', pts: [-18, 16, -18, 32], w: 2, c: 'wood', noLine: true },
    ] },
    frame: { pivot: [0, 20], z: 1, shapes: [
      { s: 'rect', x: -34, y: 12, w: 68, h: 10, r: 3, c: 'woodDark' },
      { s: 'line', pts: [-28, 12, -20, -18], w: 5, c: 'wood' },
      { s: 'line', pts: [28, 12, 20, -18], w: 5, c: 'wood' },
    ] },
    log: { pivot: [0, 0], parent: 'frame', z: 2, shapes: [
      { s: 'rect', x: -40, y: -6, w: 70, h: 16, r: 7, c: 'wood' },
      { s: 'line', pts: [-30, 2, 20, 2], w: 1.6, c: 'woodDark', noLine: true },
      { s: 'rect', x: -14, y: -7, w: 5, h: 18, r: 1, c: 'metalDark' },
      { s: 'rect', x: 10, y: -7, w: 5, h: 18, r: 1, c: 'metalDark' },
      { s: 'poly', pts: [28, -10, 42, -8, 48, 2, 42, 12, 28, 14], c: 'metal' },
      { s: 'line', pts: [38, -8, 34, -16, 42, -18], w: 3, c: 'metalDark' },
    ] },
    roof: { pivot: [0, -20], parent: 'frame', z: 3, shapes: [
      { s: 'poly', pts: [-36, -14, 0, -36, 36, -14, 30, -12, 0, -28, -30, -12], c: 'team' },
      { s: 'line', pts: [-30, -14, 30, -14], w: 3, c: 'teamDark', noLine: true },
    ] },
    wheelFront: { pivot: [18, 24], parent: 'frame', z: 4, shapes: [
      { s: 'ell', x: 18, y: 24, rx: 10, ry: 10, c: 'woodDark' },
      { s: 'line', pts: [10, 24, 26, 24], w: 2, c: 'wood', noLine: true },
      { s: 'line', pts: [18, 16, 18, 32], w: 2, c: 'wood', noLine: true },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.4,
      tracks: {
        log: loop({ x: 0 }, { x: -1.5 }),
        roof: loop({ y: 0 }, { y: -0.8 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        wheelBack: loop({ r: 0 }, { r: 90 }, { r: 180 }, { r: 270 }),
        wheelFront: loop({ r: 0 }, { r: 90 }, { r: 180 }, { r: 270 }),
        frame: loop({ y: 0 }, { y: -1.5 }, { y: 0 }, { y: -1.5 }),
        log: loop({ x: 0, r: 0 }, { x: -1, r: -1 }, { x: 0, r: 0 }, { x: -1, r: 1 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        log: [[0, { x: 0 }], [I - 0.14, { x: -14 }], [I, { x: 14, f: 6 }], [1, { x: 0 }]],
        frame: [[0, { r: 0 }], [I, { r: 2 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.9,
      tracks: {
        roof: [[0, {}], [0.4, { y: -10, r: -20 }], [1, { y: 30, x: -14, r: -70 }]],
        log: [[0, {}], [1, { y: 14, r: 14 }]],
        wheelFront: [[0, {}], [1, { x: 16, y: 8, r: 120 }]],
        wheelBack: [[0, {}], [1, { x: -14, y: 6, r: -90 }]],
        frame: [[0, {}], [1, { y: 6, sy: 0.6 }]],
      },
    },
  },
};
