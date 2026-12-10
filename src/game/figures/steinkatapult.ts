// Steinkatapult: Holzgestell auf zwei Rädern mit Wurfarm, Stein im Korb und Fahne in Teamfarbe.
import type { FigureDef } from './types';

const I = 4 / 7;
const spin = (deg: number): [number, { r: number }][] => [
  [0, { r: 0 }],
  [0.25, { r: deg / 4 }],
  [0.5, { r: deg / 2 }],
  [0.75, { r: (deg * 3) / 4 }],
  [1, { r: deg }],
];

const wheel = (x: number, y: number) => [
  { s: 'ell' as const, x, y, rx: 13, ry: 13, c: 'wood' },
  { s: 'ell' as const, x, y, rx: 8.5, ry: 8.5, c: 'woodDark', noLine: true, flat: true },
  { s: 'line' as const, pts: [x - 11, y, x + 11, y], w: 3, c: 'wood', noLine: true },
  { s: 'line' as const, pts: [x, y - 11, x, y + 11], w: 3, c: 'wood', noLine: true },
  { s: 'ell' as const, x, y, rx: 3.5, ry: 3.5, c: 'metal' },
];

export const steinkatapult: FigureDef = {
  id: 'steinkatapult',
  cell: 1.85,
  stride: 1.3,
  windup: 1.2,
  recover: 0.9,
  impact: I,
  deathFx: 'debris',
  parts: {
    wheelBack: { pivot: [-18, 26], parent: 'frame', z: 0, shapes: wheel(-18, 26) },
    flag: { pivot: [-28, -48], parent: 'frame', z: 1, shapes: [
      { s: 'line', pts: [-28, 16, -28, -50], w: 3.2, c: 'wood' },
      { s: 'poly', pts: [-28, -50, -6, -45, -12, -40, -6, -35, -28, -33], c: 'team' },
    ] },
    frame: { pivot: [0, 20], z: 2, shapes: [
      { s: 'rect', x: -34, y: 12, w: 68, h: 10, r: 3, c: 'wood' },
      { s: 'poly', pts: [-9, 14, -3, -22, 5, -22, 11, 14], c: 'woodDark' },
      { s: 'rect', x: -8, y: -25, w: 16, h: 6, r: 2, c: 'wood' },
      { s: 'line', pts: [-24, 14, -4, -6], w: 2, c: 'rope', noLine: true },
    ] },
    arm: { pivot: [1, -20], parent: 'frame', z: 3, shapes: [
      { s: 'rect', x: -36, y: -23, w: 40, h: 6, r: 3, c: 'wood' },
      { s: 'ell', x: -38, y: -25, rx: 10, ry: 6.5, c: 'woodDark' },
      { s: 'ell', x: 1, y: -20, rx: 3.2, ry: 3.2, c: 'metal' },
    ] },
    stone: { pivot: [-38, -30], parent: 'arm', z: 4, shapes: [{ s: 'ell', x: -38, y: -31, rx: 7.5, ry: 6.5, c: 'stone' }] },
    wheelFront: { pivot: [20, 26], parent: 'frame', z: 5, shapes: wheel(20, 26) },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.8,
      tracks: {
        flag: [[0, { r: 0, sx: 1 }], [0.5, { r: -4, sx: 0.9 }], [1, { r: 0, sx: 1 }]],
        arm: [[0, { r: 0 }], [0.5, { r: -1.5 }], [1, { r: 0 }]],
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        wheelBack: spin(360),
        wheelFront: spin(360),
        frame: [[0, { y: 0, r: 0 }], [0.25, { y: -1.5, r: 1 }], [0.5, { y: 0, r: 0 }], [0.75, { y: -1.5, r: -1 }], [1, { y: 0, r: 0 }]],
        flag: [[0, { r: 4, sx: 0.85 }], [0.5, { r: -2, sx: 1 }], [1, { r: 4, sx: 0.85 }]],
      },
    },
    attack: {
      frames: 8,
      tracks: {
        arm: [[0, { r: 0 }], [I - 0.14, { r: -14 }], [I, { r: 150 }], [0.8, { r: 120 }], [1, { r: 0 }]],
        stone: [[0, { a: 1 }], [I - 0.01, { a: 1 }], [I, { a: 0 }], [0.95, { a: 0 }], [1, { a: 1 }]],
        frame: [[0, { f: 0, sy: 1 }], [I - 0.14, { f: 0, sy: 0.97 }], [I, { f: -7, sy: 1.03, r: -3 }], [0.8, { f: -2, r: 1 }], [1, { f: 0, sy: 1 }]],
        wheelBack: [[0, { r: 0 }], [I, { r: -25 }], [1, { r: 0 }]],
        wheelFront: [[0, { r: 0 }], [I, { r: -25 }], [1, { r: 0 }]],
        flag: [[0, { r: 0 }], [I, { r: 12 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 1.0,
      tracks: {
        arm: [[0, {}], [0.3, { r: 60, y: -8 }], [1, { r: 150, x: 18, y: 26 }]],
        stone: [[0, {}], [0.3, { x: 6, y: 10 }], [1, { x: 14, y: 48, a: 0.9 }]],
        wheelBack: [[0, {}], [1, { x: -20, y: 4, r: -200 }]],
        wheelFront: [[0, {}], [1, { x: 22, y: 6, r: 220 }]],
        frame: [[0, {}], [0.3, { r: -6, y: -4 }], [1, { r: 14, y: 14, sy: 0.85 }]],
        flag: [[0, {}], [1, { r: -80 }]],
      },
    },
  },
};
