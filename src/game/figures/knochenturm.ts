// Knochenturm: Gebäude aus Knochensäulen mit Schädel und Pfeilschleuder, Banner in Teamfarbe.
// Gebäude laufen nicht: keine Lauf-Animation.
import { loop } from './pose';
import type { FigureDef } from './types';

const I = 4 / 7;

export const knochenturm: FigureDef = {
  id: 'knochenturm',
  cell: 1.7,
  stride: 1,
  windup: 0.3,
  recover: 0.3,
  impact: I,
  muzzle: [0, -62],
  deathFx: 'debris',
  parts: {
    base: { pivot: [0, 30], z: 0, shapes: [
      { s: 'rect', x: -36, y: 20, w: 72, h: 20, r: 7, c: 'stoneDark' },
      { s: 'rect', x: -30, y: 18, w: 60, h: 8, r: 3, c: 'stone' },
    ] },
    pillars: { pivot: [0, 22], parent: 'base', z: 1, shapes: [
      { s: 'rect', x: -9, y: -22, w: 18, h: 44, r: 4, c: 'boneDark' },
      { s: 'rect', x: -29, y: -26, w: 11, h: 48, r: 5, c: 'bone' },
      { s: 'rect', x: 18, y: -26, w: 11, h: 48, r: 5, c: 'bone' },
      { s: 'ell', x: -23.5, y: -26, rx: 7.5, ry: 4.5, c: 'bone' },
      { s: 'ell', x: 23.5, y: -26, rx: 7.5, ry: 4.5, c: 'bone' },
      { s: 'ell', x: -23.5, y: 21, rx: 7.5, ry: 4.5, c: 'bone' },
      { s: 'ell', x: 23.5, y: 21, rx: 7.5, ry: 4.5, c: 'bone' },
    ] },
    bannerL: { pivot: [-24, -22], parent: 'pillars', z: 2, shapes: [
      { s: 'poly', pts: [-31, -22, -17, -22, -17, 6, -24, 1, -31, 6], c: 'team' },
      { s: 'line', pts: [-24, -16, -24, -4], w: 2, c: 'gold', noLine: true },
    ] },
    bannerR: { pivot: [24, -22], parent: 'pillars', z: 2, shapes: [
      { s: 'poly', pts: [17, -22, 31, -22, 31, 6, 24, 1, 17, 6], c: 'team' },
      { s: 'line', pts: [24, -16, 24, -4], w: 2, c: 'gold', noLine: true },
    ] },
    top: { pivot: [0, -30], parent: 'pillars', z: 3, shapes: [{ s: 'rect', x: -36, y: -36, w: 72, h: 11, r: 4, c: 'stone' }] },
    skull: { pivot: [0, -40], parent: 'top', z: 4, shapes: [
      { s: 'rect', x: -9, y: -44, w: 19, h: 9, r: 3, c: 'boneDark' },
      { s: 'ell', x: 0, y: -52, rx: 17, ry: 14, c: 'bone' },
    ] },
    eyes: { pivot: [0, -52], parent: 'skull', z: 5, view: 'front', shapes: [
      { s: 'ell', x: -6, y: -52, rx: 5, ry: 5.5, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 7, y: -52, rx: 5, ry: 5.5, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: -6, y: -52, rx: 2.4, ry: 2.4, c: 'eyeRed', flat: true, noLine: true },
      { s: 'ell', x: 7, y: -52, rx: 2.4, ry: 2.4, c: 'eyeRed', flat: true, noLine: true },
    ] },
    ballista: { pivot: [0, -62], parent: 'skull', z: 6, shapes: [
      { s: 'line', pts: [-22, -60, 0, -66, 22, -60], w: 3.4, c: 'metal' },
      { s: 'line', pts: [-21, -59, 0, -62, 21, -59], w: 1.2, c: 'white', noLine: true },
      { s: 'rect', x: -3.5, y: -72, w: 7, h: 18, r: 2, c: 'wood' },
    ] },
  },
  anims: {
    idle: {
      frames: 6,
      dur: 1.6,
      tracks: {
        eyes: loop({ a: 1 }, { a: 0.55 }),
        bannerL: loop({ sx: 1, r: 0 }, { sx: 0.9, r: 3 }),
        bannerR: loop({ sx: 0.92, r: -2 }, { sx: 1, r: 0 }),
        ballista: loop({ r: 0 }, { r: 2 }),
      },
    },
    attack: {
      frames: 8,
      tracks: {
        ballista: [[0, { f: 0, sy: 1 }], [I - 0.14, { f: -3, sy: 0.92 }], [I, { f: -8, sy: 1.08 }], [1, { f: 0, sy: 1 }]],
        skull: [[0, { r: 0 }], [I, { r: -4, y: 2 }], [1, { r: 0 }]],
        eyes: [[0, { a: 1 }], [I, { a: 1, sx: 1.25, sy: 1.25 }], [1, { a: 1 }]],
      },
    },
    death: {
      frames: 8,
      dur: 1.0,
      tracks: {
        skull: [[0, {}], [0.4, { y: -6, r: -15 }], [1, { y: 58, x: 16, r: 70 }]],
        top: [[0, {}], [0.5, { r: 10 }], [1, { y: 44, r: 25 }]],
        pillars: [[0, {}], [0.5, { sy: 0.8 }], [1, { sy: 0.35 }]],
        bannerL: [[0, {}], [1, { r: -50, y: 10 }]],
        bannerR: [[0, {}], [1, { r: 55, y: 10 }]],
      },
    },
  },
};
