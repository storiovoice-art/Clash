// Schwarzskelett: dunkles Skelett mit Kopftuch in Teamfarbe, wirft Bombenfässer.
// Tod: zerfällt in Knochen und Bomben.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const schwarzskelett: FigureDef = {
  id: 'schwarzskelett',
  cell: 1.75,
  stride: 0.75,
  windup: 0.45,
  recover: 0.35,
  impact: I,
  muzzle: [14, -40],
  deathFx: 'bombs',
  parts: {
    legL: { pivot: [-6, 14], parent: 'pelvis', z: 1, shapes: [
      { s: 'rect', x: -9, y: 13, w: 6, h: 24, r: 3, c: 'darkBone' },
      { s: 'ell', x: -7, y: 38, rx: 7, ry: 4, c: 'darkBone' },
    ] },
    legR: { pivot: [6, 14], parent: 'pelvis', z: 1, shapes: [
      { s: 'rect', x: 4, y: 13, w: 6, h: 24, r: 3, c: 'darkBone' },
      { s: 'ell', x: 9, y: 38, rx: 7, ry: 4, c: 'darkBone' },
    ] },
    pelvis: { pivot: [0, 12], z: 2, shapes: [{ s: 'ell', x: 0, y: 13, rx: 12, ry: 7, c: 'darkBone' }] },
    armL: { pivot: [-12, -10], parent: 'body', z: 3, shapes: [
      { s: 'rect', x: -16, y: -11, w: 6, h: 22, r: 3, c: 'darkBoneDeep' },
      { s: 'ell', x: -13, y: 12, rx: 4.5, ry: 4.5, c: 'darkBoneDeep' },
    ] },
    bag: { pivot: [-10, 6], parent: 'body', z: 3.5, shapes: [
      { s: 'ell', x: -14, y: 8, rx: 7, ry: 7, c: 'black' },
      { s: 'line', pts: [-14, 1, -11, -4], w: 1.6, c: 'rope', noLine: true },
    ] },
    body: { pivot: [0, 10], parent: 'pelvis', z: 4, shapes: [
      { s: 'rect', x: -2.5, y: -2, w: 5, h: 16, r: 2, c: 'darkBoneDeep' },
      { s: 'ell', x: 0, y: -6, rx: 14, ry: 13, c: 'darkBone' },
      { s: 'line', pts: [-9, -8, 9, -8], w: 2.4, c: 'darkBoneDeep', noLine: true },
      { s: 'line', pts: [-9, -2, 9, -2], w: 2.4, c: 'darkBoneDeep', noLine: true },
    ] },
    head: { pivot: [0, -17], parent: 'body', z: 7, shapes: [
      { s: 'rect', x: -6, y: -24, w: 15, h: 9, r: 3, c: 'darkBoneDeep' },
      { s: 'ell', x: 1, y: -33, rx: 15, ry: 14, c: 'darkBone' },
    ] },
    face: { pivot: [0, -33], parent: 'head', z: 8, view: 'front', shapes: [
      { s: 'ell', x: -4, y: -32, rx: 4.5, ry: 5, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 8, y: -32, rx: 4.5, ry: 5, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: -4, y: -32, rx: 1.8, ry: 1.8, c: 'eyeGlow', flat: true, noLine: true },
      { s: 'ell', x: 8, y: -32, rx: 1.8, ry: 1.8, c: 'eyeGlow', flat: true, noLine: true },
    ] },
    bandana: { pivot: [0, -40], parent: 'head', z: 8.5, shapes: [
      { s: 'poly', pts: [-14, -38, -10, -47, 4, -50, 15, -44, 16, -38], c: 'team' },
      { s: 'poly', pts: [-13, -40, -22, -36, -18, -30], c: 'team' },
    ] },
    bomb: { pivot: [14, -6], parent: 'armR', z: 9, zBack: 3.4, shapes: [
      { s: 'rect', x: 7, y: -20, w: 15, h: 16, r: 4, c: 'woodDark' },
      { s: 'line', pts: [7, -15, 22, -15], w: 1.6, c: 'metalDark', noLine: true },
      { s: 'line', pts: [7, -9, 22, -9], w: 1.6, c: 'metalDark', noLine: true },
      { s: 'line', pts: [15, -20, 18, -27], w: 1.8, c: 'rope', noLine: true },
      { s: 'ell', x: 18.5, y: -28, rx: 2.5, ry: 2.5, c: 'fire', noLine: true, flat: true },
    ] },
    armR: { pivot: [12, -10], parent: 'body', z: 10, zBack: 3.6, shapes: [
      { s: 'rect', x: 10, y: -11, w: 6, h: 16, r: 3, c: 'darkBone' },
      { s: 'ell', x: 13.5, y: 6, rx: 4.5, ry: 4.5, c: 'darkBone' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.3,
      tracks: {
        body: loop({ sy: 1 }, { sy: 1.035, y: -0.6 }),
        head: loop({ r: 0 }, { r: -4 }),
        bomb: loop({ r: 0 }, { r: 6 }),
      },
    },
    walk: {
      frames: 8,
      mode: 'distance',
      tracks: {
        legL: loop({ r: -30 }, { r: 0 }, { r: 30 }, { r: 0 }),
        legR: loop({ r: 30 }, { r: 0 }, { r: -30 }, { r: 0 }),
        pelvis: loop({ y: 0 }, { y: -3 }, { y: 0 }, { y: -3 }),
        armL: loop({ r: 22 }, { r: 0 }, { r: -22 }, { r: 0 }),
        body: loop({ r: -3 }, { r: 0 }, { r: 3 }, { r: 0 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        armR: [[0, { r: 0 }], [I - 0.14, { r: -150 }], [I, { r: 20 }], [1, { r: 0 }]],
        bomb: [[0, { a: 1 }], [I - 0.02, { a: 1 }], [I, { a: 0 }], [0.92, { a: 0 }], [1, { a: 1 }]],
        body: [[0, { r: 0 }], [I - 0.14, { r: -10, f: -3 }], [I, { r: 10, f: 5 }], [1, { r: 0 }]],
      },
    },
    death: {
      frames: 8,
      dur: 0.75,
      tracks: {
        head: [[0, {}], [0.35, { x: -8, y: -14, r: -40 }], [1, { x: -20, y: 46, r: -130 }]],
        armR: [[0, {}], [1, { x: 10, y: 26, r: 110 }]],
        armL: [[0, {}], [1, { x: -8, y: 24, r: -100 }]],
        bomb: [[0, {}], [1, { y: 30, r: 60 }]],
        body: [[0, {}], [1, { y: 14, r: 70, sy: 0.85 }]],
        legL: [[0, {}], [1, { r: 70 }]],
        legR: [[0, {}], [1, { r: -75 }]],
        pelvis: [[0, {}], [1, { y: 10 }]],
      },
    },
  },
};
