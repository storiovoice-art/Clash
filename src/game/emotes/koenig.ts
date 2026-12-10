// Der König (Herr der Knochenkrone): Robe in Teamfarbe, Hermelinkragen, weißer Bart, goldene Krone.
// Vier Emotes: weint, wütend, lacht, jubelt.
import type { PartDef } from '../figures/types';
import { loop } from '../figures/pose';
import { burst, wobble, type EmoteDef } from './types';

const TEAR = '#6ec3ff';
const MOUTH = '#5a1a22';

export const KOENIG: Record<string, PartDef> = {
  cape: { pivot: [0, -16], parent: 'body', z: 1.5, shapes: [{ s: 'poly', pts: [-17, -16, 17, -16, 25, 34, -25, 34], c: 'teamDark' }] },
  legL: { pivot: [-6, 16], parent: 'hips', z: 1, shapes: [{ s: 'ell', x: -7, y: 38, rx: 7, ry: 4.5, c: 'leather' }] },
  legR: { pivot: [6, 16], parent: 'hips', z: 1, shapes: [{ s: 'ell', x: 8, y: 38, rx: 7, ry: 4.5, c: 'leather' }] },
  hips: { pivot: [0, 12], z: 2, shapes: [{ s: 'poly', pts: [-15, 0, 15, 0, 21, 36, -21, 36], c: 'team' }] },
  hem: { pivot: [0, 34], parent: 'hips', z: 2.5, shapes: [{ s: 'rect', x: -21, y: 31, w: 42, h: 5, r: 2, c: 'gold' }] },
  body: { pivot: [0, 8], parent: 'hips', z: 4, shapes: [
    { s: 'poly', pts: [-14, -18, 14, -18, 16, 10, -16, 10], c: 'team' },
    { s: 'rect', x: -15, y: 4, w: 30, h: 5, r: 2, c: 'gold' },
  ] },
  collar: { pivot: [0, -18], parent: 'body', z: 5, shapes: [
    { s: 'ell', x: 0, y: -17, rx: 17, ry: 6, c: 'white' },
    { s: 'ell', x: -8, y: -16, rx: 1.2, ry: 1.8, c: 'black', flat: true, noLine: true },
    { s: 'ell', x: 0, y: -15, rx: 1.2, ry: 1.8, c: 'black', flat: true, noLine: true },
    { s: 'ell', x: 8, y: -16, rx: 1.2, ry: 1.8, c: 'black', flat: true, noLine: true },
  ] },
  armL: { pivot: [-13, -12], parent: 'body', z: 6, shapes: [
    { s: 'poly', pts: [-18, -14, -10, -14, -10, 4, -20, 4], c: 'teamDark' },
    { s: 'ell', x: -15, y: 7, rx: 4.5, ry: 4.5, c: 'skin' },
  ] },
  armR: { pivot: [13, -12], parent: 'body', z: 6, shapes: [
    { s: 'poly', pts: [10, -14, 18, -14, 20, 4, 10, 4], c: 'teamDark' },
    { s: 'ell', x: 15, y: 7, rx: 4.5, ry: 4.5, c: 'skin' },
  ] },
  head: { pivot: [0, -20], parent: 'body', z: 7, shapes: [
    { s: 'ell', x: -12, y: -30, rx: 3, ry: 3.6, c: 'skinDark' },
    { s: 'ell', x: 12, y: -30, rx: 3, ry: 3.6, c: 'skinDark' },
    { s: 'ell', x: 0, y: -31, rx: 12, ry: 12, c: 'skin' },
  ] },
  beard: { pivot: [0, -26], parent: 'head', z: 7.5, shapes: [{ s: 'poly', pts: [-11, -28, 11, -28, 9, -16, 0, -8, -9, -16], c: 'white' }] },
  eyes: { pivot: [0, -33], parent: 'head', z: 8, shapes: [
    { s: 'ell', x: -4.5, y: -33, rx: 1.8, ry: 2.2, c: 'black', flat: true, noLine: true },
    { s: 'ell', x: 4.5, y: -33, rx: 1.8, ry: 2.2, c: 'black', flat: true, noLine: true },
  ] },
  brows: { pivot: [0, -37], parent: 'head', z: 8, shapes: [
    { s: 'line', pts: [-7, -37.5, -2, -37], w: 1.6, c: 'black', noLine: true },
    { s: 'line', pts: [2, -37, 7, -37.5], w: 1.6, c: 'black', noLine: true },
  ] },
  mouth: { pivot: [0, -24], parent: 'head', z: 8, shapes: [{ s: 'line', pts: [-3, -24, 3, -24], w: 1.6, c: 'black', noLine: true }] },
  crown: { pivot: [0, -42], parent: 'head', z: 9, shapes: [
    { s: 'poly', pts: [-11, -40, 11, -40, 13, -54, 7, -47, 0, -58, -7, -47, -13, -54], c: 'gold' },
    { s: 'ell', x: 0, y: -45, rx: 2.4, ry: 2.4, c: 'eyeRed' },
    { s: 'ell', x: -7, y: -43, rx: 1.6, ry: 1.6, c: 'team' },
    { s: 'ell', x: 7, y: -43, rx: 1.6, ry: 1.6, c: 'team' },
  ] },
};

/** Hände vor dem Gesicht (gleiche Arme, nur weiter vorn gezeichnet). */
const armsFront: Record<string, PartDef> = {
  armL: { ...KOENIG.armL, z: 9.5 },
  armR: { ...KOENIG.armR, z: 9.5 },
};

const happyEyes: PartDef = {
  pivot: [0, -33],
  parent: 'head',
  z: 8,
  shapes: [
    { s: 'line', pts: [-7, -32, -4.5, -35, -2, -32], w: 1.8, c: 'black', noLine: true },
    { s: 'line', pts: [2, -32, 4.5, -35, 7, -32], w: 1.8, c: 'black', noLine: true },
  ],
};

const tear = (x: number): PartDef => ({ pivot: [x, -31], parent: 'head', z: 9.8, shapes: [{ s: 'ell', x, y: -31, rx: 2, ry: 3, c: TEAR }] });
const puff = (x: number): PartDef => ({ pivot: [x, -31], parent: 'head', z: 9.8, shapes: [{ s: 'ell', x, y: -31, rx: 4, ry: 3.5, c: 'white', a: 0.85 }] });
const sparkle = (x: number, y: number): PartDef => ({
  pivot: [x, y],
  parent: 'crown',
  z: 9.9,
  shapes: [{ s: 'poly', pts: [x, y - 5, x + 1.5, y - 1.5, x + 5, y, x + 1.5, y + 1.5, x, y + 5, x - 1.5, y + 1.5, x - 5, y, x - 1.5, y - 1.5], c: 'eyeGlow' }],
});

export const koenigWeint: EmoteDef = {
  id: 'koenig_weint',
  base: KOENIG,
  hide: ['eyes', 'mouth'],
  particles: ['tearL1', 'tearL2', 'tearR1', 'tearR2'],
  dur: 2,
  parts: {
    ...armsFront,
    eyesShut: { pivot: [0, -33], parent: 'head', z: 8, shapes: [
      { s: 'line', pts: [-7, -34, -4.5, -32, -2, -34], w: 1.8, c: 'black', noLine: true },
      { s: 'line', pts: [2, -34, 4.5, -32, 7, -34], w: 1.8, c: 'black', noLine: true },
    ] },
    sad: { pivot: [0, -22], parent: 'head', z: 8, shapes: [{ s: 'ell', x: 0, y: -21, rx: 4, ry: 2.6, c: MOUTH, flat: true }] },
    tearL1: tear(-6),
    tearL2: tear(-6),
    tearR1: tear(6),
    tearR2: tear(6),
  },
  tracks: {
    armL: loop({ r: -158 }, { r: -150 }, { r: -162 }, { r: -150 }),
    armR: loop({ r: 158 }, { r: 150 }, { r: 162 }, { r: 150 }),
    head: loop({ r: 0, y: 0 }, { r: -3, y: 1 }, { r: 3, y: 0 }, { r: -2, y: 1 }),
    body: loop({ sy: 1 }, { sy: 1.03, y: -0.6 }, { sy: 1 }, { sy: 1.03, y: -0.6 }),
    tearL1: burst(0.05, 0.5, -14, 12),
    tearL2: burst(0.5, 0.95, -18, 8),
    tearR1: burst(0.25, 0.7, 14, 12),
    tearR2: burst(0.7, 1, 16, 8),
  },
};

export const koenigWuetend: EmoteDef = {
  id: 'koenig_wuetend',
  base: KOENIG,
  hide: ['brows', 'mouth'],
  particles: ['steamL1', 'steamL2', 'steamR1', 'steamR2'],
  dur: 2,
  parts: {
    flush: { pivot: [0, -31], parent: 'head', z: 7.2, shapes: [{ s: 'ell', x: 0, y: -31, rx: 12, ry: 12, c: '#e0402f', flat: true, noLine: true }] },
    angryBrows: { pivot: [0, -37], parent: 'head', z: 8.2, shapes: [
      { s: 'line', pts: [-8, -39, -2, -35.5], w: 2.2, c: 'black', noLine: true },
      { s: 'line', pts: [2, -35.5, 8, -39], w: 2.2, c: 'black', noLine: true },
    ] },
    frown: { pivot: [0, -23], parent: 'head', z: 8.2, shapes: [{ s: 'line', pts: [-4, -22, 0, -25, 4, -22], w: 1.8, c: 'black', noLine: true }] },
    steamL1: puff(-14),
    steamL2: puff(-14),
    steamR1: puff(14),
    steamR2: puff(14),
  },
  tracks: {
    flush: [[0, { a: 0.15 }], [0.35, { a: 0.6 }], [0.7, { a: 0.65 }], [1, { a: 0.15 }]],
    hips: wobble('x', 1.4, 10),
    armL: loop({ r: 60 }, { r: 50 }),
    armR: loop({ r: -60 }, { r: -50 }),
    head: wobble('r', 2.5, 8),
    steamL1: burst(0.1, 0.55, -10, -16, 1.8),
    steamL2: burst(0.55, 1, -8, -18, 1.8),
    steamR1: burst(0.3, 0.75, 10, -16, 1.8),
    steamR2: burst(0.75, 1, 8, -14, 1.6),
  },
};

export const koenigLacht: EmoteDef = {
  id: 'koenig_lacht',
  base: KOENIG,
  hide: ['eyes', 'mouth'],
  particles: ['laughL', 'laughR'],
  dur: 1.8,
  parts: {
    happyEyes,
    open: { pivot: [0, -21], parent: 'head', z: 8.1, shapes: [{ s: 'ell', x: 0, y: -21, rx: 5.5, ry: 4.5, c: MOUTH, flat: true }] },
    laughL: tear(-8),
    laughR: tear(8),
  },
  tracks: {
    head: loop({ r: -6, y: -2, sy: 0.96 }, { r: 4, y: -1, sy: 0.98 }, { r: -6, y: -3, sy: 0.95 }, { r: 2, y: -1 }),
    body: wobble('r', 4, 6),
    armL: loop({ r: -40 }, { r: -48 }),
    armR: loop({ r: 40 }, { r: 48 }),
    open: loop({ sy: 1 }, { sy: 0.6 }, { sy: 1 }, { sy: 0.6 }, { sy: 1 }, { sy: 0.6 }),
    laughL: burst(0.2, 0.7, -12, -4),
    laughR: burst(0.45, 0.95, 12, -4),
  },
};

export const koenigJubelt: EmoteDef = {
  id: 'koenig_jubelt',
  base: KOENIG,
  hide: ['mouth'],
  particles: ['spark1', 'spark2', 'spark3'],
  dur: 1.8,
  parts: {
    smile: { pivot: [0, -23], parent: 'head', z: 8.1, shapes: [{ s: 'line', pts: [-4, -24, 0, -21, 4, -24], w: 1.8, c: 'black', noLine: true }] },
    glint: { pivot: [-4, -50], parent: 'crown', z: 9.5, shapes: [{ s: 'ell', x: -4, y: -50, rx: 1.8, ry: 4, c: 'white', flat: true, noLine: true }] },
    spark1: sparkle(-16, -56),
    spark2: sparkle(15, -58),
    spark3: sparkle(0, -66),
  },
  tracks: {
    hips: loop({ y: 0 }, { y: -6 }, { y: 0 }, { y: -6 }),
    armL: loop({ r: 165 }, { r: 140 }, { r: 168 }, { r: 140 }),
    armR: loop({ r: -165 }, { r: -140 }, { r: -168 }, { r: -140 }),
    glint: [[0, { a: 0 }], [0.2, { a: 1, x: 0 }], [0.45, { a: 0, x: 8 }], [0.6, { a: 0 }], [0.75, { a: 1 }], [0.95, { a: 0, x: 8 }], [1, { a: 0 }]],
    spark1: burst(0, 0.5, -4, -6, 1.4),
    spark2: burst(0.3, 0.8, 4, -6, 1.4),
    spark3: burst(0.55, 1, 0, -6, 1.4),
  },
};
