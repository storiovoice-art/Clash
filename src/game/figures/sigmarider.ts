// Sigma Rider: Reiter auf braunem Pferd mit großem Kriegshammer, Wappenrock und Helmbusch in Teamfarbe.
// Galoppiert direkt auf Türme zu. Tod: Pferd und Reiter kippen um.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const sigmarider: FigureDef = {
  id: 'sigmarider',
  cell: 2.0,
  stride: 1.5,
  windup: 0.35,
  recover: 0.3,
  impact: I,
  deathFx: 'dust',
  parts: {
    tail: { pivot: [-30, -2], parent: 'horse', z: 0, shapes: [
      { s: 'poly', pts: [-30, -6, -46, 0, -52, 18, -40, 10, -32, 4], c: 'mane' },
    ] },
    legBL: { pivot: [-20, 10], parent: 'horse', z: 1, shapes: [
      { s: 'rect', x: -24, y: 8, w: 8, h: 26, r: 3, c: 'horseDark' },
      { s: 'rect', x: -25, y: 32, w: 10, h: 5, r: 2, c: 'black' },
    ] },
    legFL: { pivot: [20, 10], parent: 'horse', z: 1, shapes: [
      { s: 'rect', x: 16, y: 8, w: 8, h: 26, r: 3, c: 'horseDark' },
      { s: 'rect', x: 15, y: 32, w: 10, h: 5, r: 2, c: 'black' },
    ] },
    horse: { pivot: [0, 6], z: 2, shapes: [
      { s: 'ell', x: 0, y: 2, rx: 32, ry: 15, c: 'horse' },
      { s: 'poly', pts: [-14, -10, 14, -10, 18, 12, -18, 12], c: 'team' },
      { s: 'line', pts: [-14, 8, 16, 8], w: 2, c: 'gold', noLine: true },
    ] },
    legBR: { pivot: [-14, 10], parent: 'horse', z: 3, shapes: [
      { s: 'rect', x: -18, y: 8, w: 8, h: 26, r: 3, c: 'horse' },
      { s: 'rect', x: -19, y: 32, w: 10, h: 5, r: 2, c: 'black' },
    ] },
    legFR: { pivot: [26, 10], parent: 'horse', z: 3, shapes: [
      { s: 'rect', x: 22, y: 8, w: 8, h: 26, r: 3, c: 'horse' },
      { s: 'rect', x: 21, y: 32, w: 10, h: 5, r: 2, c: 'black' },
    ] },
    neck: { pivot: [24, -6], parent: 'horse', z: 4, shapes: [
      { s: 'poly', pts: [18, -8, 32, -36, 44, -32, 36, -2], c: 'horse' },
      { s: 'poly', pts: [20, -10, 30, -38, 26, -40, 16, -12], c: 'mane' },
    ] },
    horseHead: { pivot: [38, -32], parent: 'neck', z: 5, shapes: [
      { s: 'ell', x: 46, y: -32, rx: 14, ry: 8, rot: 25, c: 'horse' },
      { s: 'poly', pts: [34, -40, 36, -50, 41, -40], c: 'horseDark' },
      { s: 'rect', x: 38, y: -36, w: 16, h: 3, r: 1, c: 'teamDark', noLine: true },
    ] },
    horseEye: { pivot: [44, -34], parent: 'horseHead', z: 5.5, view: 'front', shapes: [
      { s: 'ell', x: 43, y: -35, rx: 2, ry: 2, c: 'black', flat: true, noLine: true },
    ] },
    rider: { pivot: [-2, -12], parent: 'horse', z: 6, shapes: [
      { s: 'ell', x: -2, y: -24, rx: 12, ry: 14, c: 'metal' },
      { s: 'poly', pts: [-9, -34, 7, -34, 10, -12, -10, -12], c: 'team' },
      { s: 'rect', x: -8, y: -14, w: 14, h: 10, r: 4, c: 'leather' },
    ] },
    riderArmL: { pivot: [-10, -32], parent: 'rider', z: 5.8, shapes: [
      { s: 'rect', x: -15, y: -33, w: 7, h: 18, r: 3, c: 'metalDark' },
      { s: 'ell', x: -11, y: -14, rx: 4, ry: 4, c: 'leather' },
    ] },
    riderHead: { pivot: [-2, -38], parent: 'rider', z: 7, shapes: [
      { s: 'ell', x: -1, y: -46, rx: 10, ry: 10, c: 'skin' },
      { s: 'poly', pts: [-12, -46, -10, -58, 0, -62, 10, -58, 12, -46, 6, -50, -6, -50], c: 'metal' },
      { s: 'poly', pts: [-2, -60, 4, -72, 16, -70, 8, -60], c: 'team' },
    ] },
    riderFace: { pivot: [0, -46], parent: 'riderHead', z: 7.5, view: 'front', shapes: [
      { s: 'ell', x: -4, y: -46, rx: 1.6, ry: 2, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 4, y: -46, rx: 1.6, ry: 2, c: 'black', flat: true, noLine: true },
      { s: 'line', pts: [-4, -40, 4, -40], w: 1.6, c: 'hair', noLine: true },
    ] },
    hammer: { pivot: [12, -20], parent: 'riderArmR', z: 8.5, zBack: 5.9, shapes: [
      { s: 'rect', x: 10, y: -64, w: 5, h: 48, r: 2, c: 'wood' },
      { s: 'rect', x: 0, y: -76, w: 26, h: 16, r: 4, c: 'metalDark' },
      { s: 'rect', x: 2, y: -73, w: 4, h: 10, r: 1, c: 'gold', noLine: true },
    ] },
    riderArmR: { pivot: [8, -32], parent: 'rider', z: 9, zBack: 6.5, shapes: [
      { s: 'rect', x: 6, y: -33, w: 7, h: 16, r: 3, c: 'metal' },
      { s: 'ell', x: 11, y: -16, rx: 4.2, ry: 4.2, c: 'leather' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.4,
      tracks: {
        horse: loop({ y: 0 }, { y: -1 }),
        neck: loop({ r: 0 }, { r: -5 }),
        tail: loop({ r: 0 }, { r: 10 }),
        rider: loop({ r: 0 }, { r: -2 }),
        riderArmR: loop({ r: 0 }, { r: -5 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legFL: loop({ r: -40 }, { r: -10 }, { r: 30 }, { r: 0 }),
        legFR: loop({ r: -25 }, { r: 10 }, { r: 35 }, { r: -10 }),
        legBL: loop({ r: 30 }, { r: 0 }, { r: -35 }, { r: -5 }),
        legBR: loop({ r: 40 }, { r: 10 }, { r: -25 }, { r: 0 }),
        horse: loop({ y: 0, r: -3 }, { y: -5, r: 0 }, { y: -2, r: 4 }, { y: -4, r: 0 }),
        neck: loop({ r: 6 }, { r: -4 }, { r: -8 }, { r: 2 }),
        tail: loop({ r: -10 }, { r: 15 }, { r: 25 }, { r: 5 }),
        rider: loop({ r: 2, y: 1 }, { r: -2, y: -1 }, { r: 2, y: 1 }, { r: -2, y: -1 }),
        riderArmR: loop({ r: -10 }, { r: 0 }, { r: -10 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        riderArmR: [[0, { r: 0 }], [I - 0.14, { r: -150 }], [I, { r: 60 }], [1, { r: 0 }]],
        hammer: [[0, { r: 0 }], [I - 0.14, { r: -25 }], [I, { r: 30 }], [1, { r: 0 }]],
        rider: [[0, { r: 0, f: 0 }], [I - 0.14, { r: -10, f: -3 }], [I, { r: 12, f: 8 }], [1, { r: 0, f: 0 }]],
        neck: [[0, { r: 0 }], [I - 0.14, { r: -12 }], [I, { r: 6 }], [1, { r: 0 }]],
        legFL: [[0, { r: 0 }], [I - 0.14, { r: -30 }], [I, { r: 0 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 1.0,
      tracks: {
        horse: [[0, {}], [0.4, { r: -10, y: -3 }], [1, { r: 80, y: 12 }]],
        legFL: [[0, {}], [1, { r: -50 }]],
        legFR: [[0, {}], [1, { r: -35 }]],
        legBL: [[0, {}], [1, { r: 40 }]],
        legBR: [[0, {}], [1, { r: 55 }]],
        neck: [[0, {}], [1, { r: 30 }]],
        rider: [[0, {}], [0.5, { r: -30, y: -6 }], [1, { r: -70, x: -12, y: 8 }]],
        riderArmR: [[0, {}], [1, { r: 80 }]],
      },
    },
  },
};
