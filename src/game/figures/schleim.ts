// Schleim: kleiner hüpfender Schleim (entsteht, wenn der Schleimgolem platzt). Schleife in Teamfarbe.
import type { FigureDef } from './types';

const I = 4 / 7;

export const schleim: FigureDef = {
  id: 'schleim',
  cell: 1.7,
  stride: 0.55,
  windup: 0.3,
  recover: 0.3,
  impact: I,
  deathFx: 'slime',
  parts: {
    body: { pivot: [0, 30], z: 1, shapes: [
      { s: 'ell', x: 0, y: 10, rx: 24, ry: 20, c: 'slime' },
      { s: 'ell', x: -10, y: -1, rx: 6, ry: 3.5, rot: -25, c: 'slimeLight', flat: true, noLine: true, a: 0.9 },
    ] },
    bow: { pivot: [4, -8], parent: 'body', z: 2, shapes: [
      { s: 'poly', pts: [4, -8, -8, -16, -8, -2], c: 'team' },
      { s: 'poly', pts: [4, -8, 16, -16, 16, -2], c: 'team' },
      { s: 'ell', x: 4, y: -8, rx: 3.5, ry: 3.5, c: 'teamDark' },
    ] },
    face: { pivot: [0, 6], parent: 'body', z: 3, view: 'front', shapes: [
      { s: 'ell', x: -5, y: 7, rx: 4.5, ry: 5.5, c: 'white' },
      { s: 'ell', x: 9, y: 7, rx: 4.5, ry: 5.5, c: 'white' },
      { s: 'ell', x: -4, y: 8, rx: 2, ry: 2.8, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 10, y: 8, rx: 2, ry: 2.8, c: 'black', flat: true, noLine: true },
      { s: 'line', pts: [0, 17, 5, 18], w: 1.6, c: 'slimeDark', noLine: true },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.0,
      tracks: { body: [[0, { sx: 1.06, sy: 0.94 }], [0.5, { sx: 0.96, sy: 1.05 }], [1, { sx: 1.06, sy: 0.94 }]] },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        body: [[0, { sx: 1.15, sy: 0.85, y: 0 }], [0.25, { sx: 0.9, sy: 1.12, y: -12 }], [0.5, { sx: 1, sy: 1, y: -16 }], [0.75, { sx: 0.92, sy: 1.08, y: -6 }], [1, { sx: 1.15, sy: 0.85, y: 0 }]],
        bow: [[0, { r: 0 }], [0.5, { r: -12 }], [1, { r: 0 }]],
      },
    },
    attack: {
      frames: 8,
      tracks: {
        body: [[0, { sx: 1, sy: 1 }], [I - 0.14, { sx: 1.18, sy: 0.82, f: -4 }], [I, { sx: 0.88, sy: 1.15, f: 12 }], [1, { sx: 1, sy: 1 }]],
        bow: [[0, { r: 0 }], [I, { r: 15 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.5,
      tracks: {
        body: [[0, { sx: 1, sy: 1 }], [0.4, { sx: 1.35, sy: 0.6 }], [1, { sx: 1.9, sy: 0.25, a: 0.2 }]],
        bow: [[0, {}], [1, { y: 18, r: 50, a: 0.5 }]],
      },
    },
  },
};
