// Samurai: schneller Schwertkämpfer in dunkler Lackrüstung mit Schulterplatten in Teamfarbe,
// Helm mit goldenem Stirnschmuck und langem, leicht gebogenem Schwert. Tod: sinkt auf die Knie.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const samurai: FigureDef = {
  id: 'samurai',
  cell: 1.85,
  stride: 0.85,
  windup: 0.22,
  recover: 0.2,
  impact: I,
  deathFx: 'dust',
  parts: {
    legL: { pivot: [-7, 14], parent: 'hips', z: 1, shapes: [
      { s: 'poly', pts: [-14, 12, -2, 12, 0, 34, -14, 34], c: 'cloth' },
      { s: 'ell', x: -7, y: 37, rx: 8, ry: 4, c: 'black' },
    ] },
    legR: { pivot: [7, 14], parent: 'hips', z: 1, shapes: [
      { s: 'poly', pts: [2, 12, 14, 12, 15, 34, 1, 34], c: 'cloth' },
      { s: 'ell', x: 9, y: 37, rx: 8, ry: 4, c: 'black' },
    ] },
    hips: { pivot: [0, 12], z: 2, shapes: [
      { s: 'poly', pts: [-15, 4, 15, 4, 18, 22, -18, 22], c: 'lacquer' },
      { s: 'line', pts: [-15, 12, 15, 12], w: 1.6, c: 'team', noLine: true },
      { s: 'line', pts: [-16, 18, 16, 18], w: 1.6, c: 'team', noLine: true },
    ] },
    armL: { pivot: [-15, -12], parent: 'body', z: 3, shapes: [
      { s: 'rect', x: -20, y: -12, w: 8, h: 20, r: 3, c: 'cloth' },
      { s: 'ell', x: -16, y: 9, rx: 4.5, ry: 4.5, c: 'skin' },
    ] },
    body: { pivot: [0, 10], parent: 'hips', z: 4, shapes: [
      { s: 'ell', x: 0, y: -6, rx: 16, ry: 17, c: 'lacquer' },
      { s: 'line', pts: [-12, -12, 12, -12], w: 2, c: 'team', noLine: true },
      { s: 'line', pts: [-13, -4, 13, -4], w: 2, c: 'team', noLine: true },
      { s: 'line', pts: [-12, 4, 12, 4], w: 2, c: 'team', noLine: true },
    ] },
    sheath: { pivot: [-8, 8], parent: 'hips', z: 4.5, shapes: [
      { s: 'rect', x: -26, y: 6, w: 30, h: 4, r: 2, c: 'black' },
    ] },
    shoulders: { pivot: [0, -18], parent: 'body', z: 5, shapes: [
      { s: 'poly', pts: [-26, -22, -12, -24, -10, -10, -24, -8], c: 'team' },
      { s: 'poly', pts: [12, -24, 26, -22, 24, -8, 10, -10], c: 'team' },
    ] },
    head: { pivot: [0, -22], parent: 'body', z: 6, shapes: [
      { s: 'ell', x: 0, y: -34, rx: 11, ry: 11, c: 'skin' },
      { s: 'poly', pts: [-16, -34, -12, -46, 0, -50, 12, -46, 16, -34, 8, -40, -8, -40], c: 'lacquer' },
      { s: 'poly', pts: [-10, -46, -16, -60, -4, -48], c: 'gold' },
      { s: 'poly', pts: [10, -46, 16, -60, 4, -48], c: 'gold' },
    ] },
    hair: { pivot: [0, -36], parent: 'head', z: 6.5, view: 'back', shapes: [
      { s: 'ell', x: 0, y: -36, rx: 11, ry: 9, c: 'black' },
      { s: 'ell', x: 0, y: -46, rx: 4, ry: 4, c: 'black' },
    ] },
    face: { pivot: [0, -34], parent: 'head', z: 7, view: 'front', shapes: [
      { s: 'line', pts: [-6, -35, -2, -34], w: 1.8, c: 'black', noLine: true },
      { s: 'line', pts: [2, -34, 6, -35], w: 1.8, c: 'black', noLine: true },
      { s: 'poly', pts: [-8, -28, 8, -28, 6, -24, -6, -24], c: 'lacquer' },
    ] },
    katana: { pivot: [18, 10], parent: 'armR', z: 8, zBack: 3.5, shapes: [
      { s: 'poly', pts: [16, 8, 20, 8, 24, -30, 20, -50, 17, -30], c: 'metal' },
      { s: 'line', pts: [18, 4, 21, -40], w: 1.2, c: 'white', noLine: true, a: 0.7 },
      { s: 'ell', x: 18, y: 9, rx: 5, ry: 2, c: 'gold' },
      { s: 'rect', x: 16, y: 10, w: 4, h: 12, r: 1.5, c: 'team' },
    ] },
    armR: { pivot: [15, -12], parent: 'body', z: 9, zBack: 3.6, shapes: [
      { s: 'rect', x: 12, y: -12, w: 8, h: 20, r: 3, c: 'cloth' },
      { s: 'ell', x: 17, y: 9, rx: 4.5, ry: 4.5, c: 'skin' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.6,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.025, y: -0.6 }),
        armR: loop({ r: -20 }, { r: -24 }),
        katana: loop({ r: 20 }, { r: 24 }),
        head: loop({ r: 0 }, { r: -2 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ r: -30 }, { r: 0 }, { r: 30 }, { r: 0 }),
        legR: loop({ r: 30 }, { r: 0 }, { r: -30 }, { r: 0 }),
        hips: loop({ y: 0 }, { y: -3 }, { y: 0 }, { y: -3 }),
        body: loop({ r: 8 }, { r: 10 }, { r: 8 }, { r: 10 }),
        armL: loop({ r: 20 }, { r: 0 }, { r: -20 }, { r: 0 }),
        armR: loop({ r: -40 }, { r: -35 }, { r: -40 }, { r: -35 }),
        katana: loop({ r: 50 }, { r: 50 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: -20 }], [I - 0.14, { r: -150 }], [I, { r: 70 }], [1, { r: -20 }]],
        katana: [[0, { r: 20 }], [I - 0.14, { r: -10 }], [I, { r: 40 }], [1, { r: 20 }]],
        body: [[0, { f: 0, r: 0 }], [I - 0.14, { f: -3, r: -10 }], [I, { f: 12, r: 12 }], [1, { f: 0, r: 0 }]],
        legL: [[0, { r: 0 }], [I, { r: -20 }], [1, { r: 0 }]],
        legR: [[0, { r: 0 }], [I, { r: 18 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 1.0,
      tracks: {
        hips: [[0, {}], [0.5, { y: 10 }], [1, { y: 18, sy: 0.85 }]],
        legL: [[0, {}], [1, { r: 80 }]],
        legR: [[0, {}], [1, { r: -70 }]],
        body: [[0, {}], [0.5, { r: 20, f: 4 }], [1, { r: 70, y: 6 }]],
        armR: [[0, {}], [1, { r: 90 }]],
        katana: [[0, {}], [1, { r: 60, a: 0.6 }]],
        head: [[0, {}], [1, { r: 20 }]],
      },
    },
  },
};
