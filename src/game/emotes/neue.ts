// Emotes mit den Figuren der Stufe-8-Karten (gleiche Teile, Farben und Umrandungen wie im Match).
import type { PartDef } from '../figures/types';
import { loop } from '../figures/pose';
import { between, burst, wobble, type EmoteDef } from './types';

const MOUTH = '#5a1a22';
const TEAR = '#6ec3ff';
const HEART = '#ff5a7a';

const dot = (x: number, y: number, parent: string, c: string, r = 2.2, z = 12): PartDef => ({
  pivot: [x, y],
  parent,
  z,
  shapes: [{ s: 'ell', x, y, rx: r, ry: r, c, flat: true }],
});

const star = (x: number, y: number, parent: string, c = 'eyeGlow', r = 4.5): PartDef => ({
  pivot: [x, y],
  parent,
  z: 12,
  shapes: [{ s: 'poly', pts: [x, y - r, x + r * 0.3, y - r * 0.3, x + r, y, x + r * 0.3, y + r * 0.3, x, y + r, x - r * 0.3, y + r * 0.3, x - r, y, x - r * 0.3, y - r * 0.3], c }],
});

const heart = (x: number, y: number, parent: string, r = 4): PartDef => ({
  pivot: [x, y],
  parent,
  z: 12,
  shapes: [
    { s: 'ell', x: x - r * 0.5, y: y - r * 0.3, rx: r * 0.6, ry: r * 0.6, c: HEART, noLine: true },
    { s: 'ell', x: x + r * 0.5, y: y - r * 0.3, rx: r * 0.6, ry: r * 0.6, c: HEART, noLine: true },
    { s: 'poly', pts: [x - r, y - r * 0.1, x + r, y - r * 0.1, x, y + r], c: HEART, noLine: true },
  ],
});

const puff = (x: number, y: number, parent: string, r = 6, c = 'stone'): PartDef => ({
  pivot: [x, y],
  parent,
  z: 0.5,
  shapes: [{ s: 'ell', x, y, rx: r, ry: r * 0.6, c, a: 0.8 }],
});

/** Musiknote aus Linien */
const note = (x: number, y: number, parent: string): PartDef => ({
  pivot: [x, y],
  parent,
  z: 12,
  shapes: [
    { s: 'ell', x, y, rx: 2.6, ry: 2, c: 'white' },
    { s: 'line', pts: [x + 2.4, y, x + 2.4, y - 9, x + 6, y - 7], w: 1.6, c: 'white' },
  ],
});

/** Kleine "Zzz" */
const zed = (x: number, y: number, parent: string, s = 1): PartDef => ({
  pivot: [x, y],
  parent,
  z: 12,
  shapes: [{ s: 'line', pts: [x - 3 * s, y - 3 * s, x + 3 * s, y - 3 * s, x - 3 * s, y + 3 * s, x + 3 * s, y + 3 * s], w: 1.8, c: 'white' }],
});

// ---------------------------------------------------------------- Sigma Rider

export const sigmariderAufbaeumen: EmoteDef = {
  id: 'sigmarider_baeumt',
  base: 'sigmarider',
  particles: ['dustL', 'dustR', 'spark'],
  dur: 2,
  parts: {
    dustL: puff(-24, 36, 'horse', 7),
    dustR: puff(20, 36, 'horse', 7),
    spark: star(13, -70, 'hammer', 'white', 5),
  },
  tracks: {
    horse: [[0, { r: 0 }], [0.2, { r: -22, y: -4 }], [0.55, { r: -20, y: -4 }], [0.7, { r: 0, y: 0 }], [1, { r: 0 }]],
    legFL: [[0, { r: 0 }], [0.2, { r: -50 }], [0.35, { r: -20 }], [0.5, { r: -50 }], [0.7, { r: 0 }], [1, { r: 0 }]],
    legFR: [[0, { r: 0 }], [0.2, { r: -30 }], [0.35, { r: -60 }], [0.5, { r: -30 }], [0.7, { r: 0 }], [1, { r: 0 }]],
    neck: [[0, { r: 0 }], [0.2, { r: -10 }], [0.55, { r: -14 }], [0.7, { r: 0 }], [1, { r: 0 }]],
    tail: loop({ r: 0 }, { r: 18 }, { r: 0 }, { r: 18 }),
    rider: [[0, { r: 0 }], [0.2, { r: 16 }], [0.55, { r: 16 }], [0.7, { r: 0 }], [1, { r: 0 }]],
    riderArmR: [[0, { r: 0 }], [0.2, { r: -120 }], [0.55, { r: -130 }], [0.75, { r: 0 }], [1, { r: 0 }]],
    spark: burst(0.25, 0.6, 0, 0, 1.8),
    dustL: burst(0.68, 0.98, -10, -2, 1.8),
    dustR: burst(0.7, 1, 10, -2, 1.8),
  },
};

export const sigmariderGrinst: EmoteDef = {
  id: 'sigmarider_grinst',
  base: 'sigmarider',
  hide: ['riderFace'],
  particles: ['shine1', 'shine2'],
  dur: 2.2,
  parts: {
    cool: { pivot: [0, -46], parent: 'riderHead', z: 7.5, shapes: [
      { s: 'rect', x: -9, y: -49, w: 8, h: 4.5, r: 1.5, c: 'black' },
      { s: 'rect', x: 1, y: -49, w: 8, h: 4.5, r: 1.5, c: 'black' },
      { s: 'line', pts: [-1, -47, 1, -47], w: 1.4, c: 'black', noLine: true },
      { s: 'line', pts: [-4, -41, 1, -39, 5, -42], w: 1.6, c: 'hair', noLine: true },
    ] },
    shine1: star(-6, -48, 'riderHead', 'white', 3),
    shine2: star(6, -48, 'riderHead', 'white', 3),
  },
  tracks: {
    riderHead: [[0, { r: 0 }], [0.2, { r: -8 }], [0.5, { r: -8 }], [0.65, { r: 4 }], [1, { r: 0 }]],
    riderArmR: loop({ r: -20 }, { r: -30 }),
    horse: loop({ y: 0 }, { y: -1 }),
    neck: loop({ r: 0 }, { r: -6 }),
    tail: loop({ r: 0 }, { r: 12 }),
    shine1: burst(0.2, 0.5, 0, 0, 1.6),
    shine2: burst(0.5, 0.8, 0, 0, 1.6),
  },
};

// ---------------------------------------------------------------- Samurai

export const samuraiVerbeugt: EmoteDef = {
  id: 'samurai_verbeugt',
  base: 'samurai',
  particles: ['petal1', 'petal2', 'petal3'],
  dur: 2.2,
  parts: {
    petal1: dot(-20, -56, 'hips', '#ffb7d0', 2.6),
    petal2: dot(4, -64, 'hips', '#ffb7d0', 2.2),
    petal3: dot(22, -52, 'hips', '#ffb7d0', 2.4),
  },
  tracks: {
    body: [[0, { r: 0 }], [0.25, { r: 34, y: 2 }], [0.6, { r: 34, y: 2 }], [0.8, { r: 0 }], [1, { r: 0 }]],
    head: [[0, { r: 0 }], [0.25, { r: 10 }], [0.6, { r: 10 }], [0.8, { r: 0 }], [1, { r: 0 }]],
    armL: [[0, { r: 0 }], [0.25, { r: -14 }], [0.6, { r: -14 }], [0.8, { r: 0 }], [1, { r: 0 }]],
    armR: [[0, { r: -20 }], [0.25, { r: 10 }], [0.6, { r: 10 }], [0.8, { r: -20 }], [1, { r: -20 }]],
    katana: loop({ r: 20 }, { r: 20 }),
    petal1: burst(0.1, 0.7, -8, 30, 1.2),
    petal2: burst(0.3, 0.9, 6, 34, 1.2),
    petal3: burst(0.45, 1, -4, 28, 1.2),
  },
};

export const samuraiKlinge: EmoteDef = {
  id: 'samurai_klinge',
  base: 'samurai',
  particles: ['glint', 'slash'],
  dur: 1.8,
  parts: {
    glint: star(21, -44, 'katana', 'white', 6),
    slash: { pivot: [30, -20], parent: 'body', z: 12, shapes: [
      { s: 'line', pts: [8, -50, 30, -30, 40, 0], w: 3, c: 'white', a: 0.85 },
    ] },
  },
  tracks: {
    armR: [[0, { r: -20 }], [0.2, { r: -150 }], [0.55, { r: -150 }], [0.65, { r: 60 }], [0.85, { r: -20 }], [1, { r: -20 }]],
    katana: [[0, { r: 20 }], [0.2, { r: -6 }], [0.55, { r: -6 }], [0.65, { r: 40 }], [0.85, { r: 20 }], [1, { r: 20 }]],
    body: [[0, { r: 0 }], [0.2, { r: -6 }], [0.55, { r: -6 }], [0.65, { r: 10, f: 6 }], [0.85, { r: 0, f: 0 }], [1, { r: 0 }]],
    glint: burst(0.25, 0.5, 0, 0, 1.6),
    slash: between(0.63, 0.75),
  },
};

// ---------------------------------------------------------------- Heißluftballon

export const ballonSchwebt: EmoteDef = {
  id: 'ballon_schwebt',
  base: 'heissluftballon',
  particles: ['heart1', 'heart2', 'heart3'],
  dur: 2.2,
  parts: {
    smile: { pivot: [0, -40], parent: 'envelope', z: 9, shapes: [
      { s: 'ell', x: -7, y: -44, rx: 2.4, ry: 3, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 7, y: -44, rx: 2.4, ry: 3, c: 'black', flat: true, noLine: true },
      { s: 'line', pts: [-7, -34, 0, -30, 7, -34], w: 2, c: 'black', noLine: true },
    ] },
    heart1: heart(-24, -60, 'basket', 4),
    heart2: heart(24, -64, 'basket', 3.5),
    heart3: heart(0, -78, 'basket', 3.8),
  },
  tracks: {
    basket: loop({ y: 0, r: -4 }, { y: -6, r: 0 }, { y: 0, r: 4 }, { y: -6, r: 0 }),
    envelope: loop({ sx: 1, sy: 1 }, { sx: 1.04, sy: 0.97 }),
    heart1: burst(0, 0.5, -6, -16, 1.3),
    heart2: burst(0.3, 0.8, 6, -16, 1.3),
    heart3: burst(0.55, 1, 0, -16, 1.3),
  },
};

export const ballonBombe: EmoteDef = {
  id: 'ballon_bombe',
  base: 'heissluftballon',
  particles: ['boom', 'smoke1', 'smoke2'],
  dur: 2,
  parts: {
    boom: { pivot: [0, 70], parent: 'basket', z: 12, shapes: [
      { s: 'poly', pts: [0, 54, 6, 64, 18, 60, 12, 70, 20, 80, 6, 76, 0, 88, -6, 76, -20, 80, -12, 70, -18, 60, -6, 64], c: 'fire' },
      { s: 'ell', x: 0, y: 70, rx: 7, ry: 7, c: 'eyeGlow', noLine: true },
    ] },
    smoke1: puff(-10, 70, 'basket', 8, 'white'),
    smoke2: puff(10, 70, 'basket', 8, 'white'),
  },
  tracks: {
    basket: [[0, { y: 0 }], [0.3, { y: 0 }], [0.4, { y: -6 }], [0.6, { y: 0 }], [1, { y: 0 }]],
    bomb: [[0, { y: 0, a: 1 }], [0.08, { y: 18 }], [0.3, { y: 40, r: 30 }], [0.33, { y: 40, a: 0 }], [0.9, { y: 0, a: 0 }], [1, { y: 0, a: 1 }]],
    boom: [[0, { a: 0, sx: 0.3, sy: 0.3 }], [0.3, { a: 0, sx: 0.3, sy: 0.3 }], [0.38, { a: 1, sx: 1.1, sy: 1.1 }], [0.55, { a: 1, sx: 1.2, sy: 1.2 }], [0.65, { a: 0, sx: 1.3, sy: 1.3 }], [1, { a: 0 }]],
    smoke1: burst(0.4, 0.9, -12, -10, 1.8),
    smoke2: burst(0.42, 0.92, 12, -10, 1.8),
  },
};

// ---------------------------------------------------------------- Kobold

export const koboldLacht: EmoteDef = {
  id: 'kobold_lacht',
  base: 'kobold',
  hide: ['face'],
  particles: ['tear1', 'tear2'],
  dur: 1.6,
  parts: {
    laugh: { pivot: [2, -12], parent: 'head', z: 6, shapes: [
      { s: 'line', pts: [-6, -14, -3, -17, 0, -14], w: 1.7, c: 'black', noLine: true },
      { s: 'line', pts: [4, -14, 7, -17, 10, -14], w: 1.7, c: 'black', noLine: true },
      { s: 'ell', x: 3, y: -8, rx: 3, ry: 2.2, c: 'goblinDark', flat: true, noLine: true },
    ] },
    mouth: { pivot: [3, -4], parent: 'head', z: 6.2, shapes: [{ s: 'poly', pts: [-3, -5, 9, -5, 6, 1, 0, 1], c: MOUTH, flat: true }] },
    tear1: dot(-7, -12, 'head', TEAR, 2),
    tear2: dot(13, -12, 'head', TEAR, 2),
  },
  tracks: {
    body: wobble('r', 4, 6),
    head: loop({ r: -10, y: -1 }, { r: 2 }, { r: -10, y: -1 }, { r: 2 }),
    mouth: loop({ sy: 1 }, { sy: 0.5 }, { sy: 1 }, { sy: 0.5 }, { sy: 1 }, { sy: 0.5 }),
    armL: loop({ r: 40 }, { r: 20 }),
    armR: loop({ r: -40 }, { r: -20 }),
    tear1: burst(0.1, 0.6, -8, -4, 1.1),
    tear2: burst(0.4, 0.9, 8, -4, 1.1),
  },
};

export const koboldWeint: EmoteDef = {
  id: 'kobold_weint',
  base: 'kobold',
  hide: ['face', 'dagger'],
  particles: ['tear1', 'tear2', 'tear3', 'tear4'],
  dur: 1.8,
  parts: {
    sad: { pivot: [2, -12], parent: 'head', z: 6, shapes: [
      { s: 'line', pts: [-6, -15, -3, -13, 0, -15], w: 1.7, c: 'black', noLine: true },
      { s: 'line', pts: [4, -15, 7, -13, 10, -15], w: 1.7, c: 'black', noLine: true },
      { s: 'ell', x: 3, y: -8, rx: 3, ry: 2.2, c: 'goblinDark', flat: true, noLine: true },
      { s: 'line', pts: [-2, -2, 3, -5, 8, -2], w: 1.6, c: 'black', noLine: true },
    ] },
    tear1: dot(-4, -12, 'head', TEAR, 2.2),
    tear2: dot(8, -12, 'head', TEAR, 2.2),
    tear3: dot(-4, -12, 'head', TEAR, 2),
    tear4: dot(8, -12, 'head', TEAR, 2),
  },
  tracks: {
    body: loop({ y: 0, sy: 1 }, { y: 1, sy: 0.96 }),
    head: wobble('r', 3, 6, { y: 1 }),
    armL: loop({ r: 130 }, { r: 120 }),
    armR: loop({ r: -130 }, { r: -120 }),
    tear1: burst(0, 0.5, -10, 6, 1.2),
    tear2: burst(0.1, 0.6, 10, 6, 1.2),
    tear3: burst(0.5, 1, -12, 4, 1.2),
    tear4: burst(0.6, 1, 12, 4, 1.2),
  },
};

// ---------------------------------------------------------------- Riesenkobold

export const riesenkoboldTrommelt: EmoteDef = {
  id: 'riesenkobold_trommelt',
  base: 'riesenkobold',
  hide: ['club'],
  particles: ['bang1', 'bang2', 'dust'],
  dur: 1.6,
  parts: {
    bang1: star(-26, -2, 'body', 'white', 5),
    bang2: star(28, -2, 'body', 'white', 5),
    dust: puff(0, 46, 'body', 10),
  },
  tracks: {
    armL: loop({ r: 30 }, { r: -30 }, { r: 30 }, { r: -30 }),
    armR: loop({ r: 30 }, { r: -30 }, { r: 30 }, { r: -30 }),
    body: loop({ y: 0, sx: 1 }, { y: -2, sx: 1.04 }, { y: 0, sx: 1 }, { y: -2, sx: 1.04 }),
    head: loop({ r: -6 }, { r: 6 }),
    bang1: loop({ a: 1, sx: 1.2, sy: 1.2 }, { a: 0, sx: 0.5, sy: 0.5 }, { a: 1, sx: 1.2, sy: 1.2 }, { a: 0, sx: 0.5, sy: 0.5 }),
    bang2: loop({ a: 0, sx: 0.5, sy: 0.5 }, { a: 1, sx: 1.2, sy: 1.2 }, { a: 0, sx: 0.5, sy: 0.5 }, { a: 1, sx: 1.2, sy: 1.2 }),
    dust: burst(0.1, 0.9, 0, -4, 2),
  },
};

export const riesenkoboldGaehnt: EmoteDef = {
  id: 'riesenkobold_gaehnt',
  base: 'riesenkobold',
  hide: ['face'],
  particles: ['z1', 'z2', 'z3'],
  dur: 2.4,
  parts: {
    sleepy: { pivot: [1, -36], parent: 'head', z: 6, shapes: [
      { s: 'line', pts: [-9, -40, -3, -40], w: 2, c: 'black', noLine: true },
      { s: 'line', pts: [5, -40, 11, -40], w: 2, c: 'black', noLine: true },
      { s: 'ell', x: 1, y: -33, rx: 5, ry: 3.4, c: 'goblinDark', flat: true, noLine: true },
    ] },
    yawn: { pivot: [1, -25], parent: 'head', z: 6.2, shapes: [{ s: 'ell', x: 1, y: -25, rx: 6, ry: 5, c: MOUTH, flat: true }] },
    z1: zed(20, -56, 'head', 1),
    z2: zed(26, -64, 'head', 1.3),
    z3: zed(32, -74, 'head', 1.6),
  },
  tracks: {
    yawn: [[0, { sx: 0.5, sy: 0.3 }], [0.3, { sx: 1, sy: 1.4 }], [0.55, { sx: 1, sy: 1.4 }], [0.7, { sx: 0.6, sy: 0.3 }], [1, { sx: 0.5, sy: 0.3 }]],
    head: [[0, { r: 0 }], [0.3, { r: -12 }], [0.55, { r: -12 }], [0.75, { r: 4 }], [1, { r: 0 }]],
    armL: [[0, { r: 0 }], [0.3, { r: 150 }], [0.55, { r: 155 }], [0.75, { r: 0 }], [1, { r: 0 }]],
    armR: [[0, { r: 0 }], [0.3, { r: -150 }], [0.55, { r: -155 }], [0.75, { r: 0 }], [1, { r: 0 }]],
    body: [[0, { sy: 1 }], [0.3, { sy: 1.05, y: -2 }], [0.55, { sy: 1.05, y: -2 }], [0.75, { sy: 1 }], [1, { sy: 1 }]],
    z1: burst(0.6, 0.85, 2, -4, 1.1),
    z2: burst(0.68, 0.93, 3, -4, 1.1),
    z3: burst(0.76, 1, 4, -4, 1.1),
  },
};

// ---------------------------------------------------------------- Greif

export const greifKreischt: EmoteDef = {
  id: 'greif_kreischt',
  base: 'greif',
  particles: ['wave1', 'wave2', 'feather1', 'feather2'],
  dur: 1.8,
  parts: {
    beakOpen: { pivot: [34, -28], parent: 'head', z: 6.5, shapes: [{ s: 'poly', pts: [32, -28, 44, -24, 32, -22], c: 'beak' }] },
    wave1: { pivot: [52, -32], parent: 'head', z: 12, shapes: [{ s: 'line', pts: [50, -40, 55, -32, 50, -24], w: 2, c: 'white' }] },
    wave2: { pivot: [58, -32], parent: 'head', z: 12, shapes: [{ s: 'line', pts: [56, -44, 62, -32, 56, -20], w: 2, c: 'white' }] },
    feather1: dot(-10, -50, 'body', 'feather', 2.8),
    feather2: dot(16, -56, 'body', 'feather', 2.4),
  },
  tracks: {
    neck: [[0, { r: 0 }], [0.2, { r: -24 }], [0.6, { r: -22 }], [0.8, { r: 0 }], [1, { r: 0 }]],
    beakOpen: [[0, { r: 0 }], [0.2, { r: 22 }], [0.6, { r: 22 }], [0.75, { r: 0 }], [1, { r: 0 }]],
    wingFront: loop({ r: -40 }, { r: 20 }, { r: -40 }, { r: 20 }),
    wingBack: loop({ r: 36 }, { r: -18 }, { r: 36 }, { r: -18 }),
    body: loop({ y: 0 }, { y: -4 }),
    tail: loop({ r: 10 }, { r: -10 }),
    wave1: between(0.22, 0.6),
    wave2: between(0.3, 0.62),
    feather1: burst(0.2, 0.8, -8, 26, 1.1),
    feather2: burst(0.4, 1, 8, 28, 1.1),
  },
};

// ---------------------------------------------------------------- Bogenschützin

export const bogenschuetzinZwinkert: EmoteDef = {
  id: 'bogenschuetzin_zwinkert',
  base: 'bogenschuetzin',
  particles: ['heart1', 'heart2'],
  dur: 2,
  parts: {
    wink: { pivot: [6, -29], parent: 'head', z: 7.2, shapes: [{ s: 'line', pts: [3.5, -29, 6, -27.5, 8.5, -29], w: 1.7, c: 'black', noLine: true }] },
    lid: { pivot: [6, -29], parent: 'head', z: 7.1, shapes: [{ s: 'ell', x: 6, y: -29, rx: 2.4, ry: 2.8, c: 'skin', noLine: true }] },
    smile: { pivot: [2, -23], parent: 'head', z: 7.2, shapes: [{ s: 'line', pts: [-1, -24, 2, -22, 5, -24], w: 1.5, c: 'woodDark', noLine: true }] },
    heart1: heart(-14, -46, 'head', 4),
    heart2: heart(16, -50, 'head', 3.4),
  },
  tracks: {
    lid: between(0.3, 0.7),
    wink: between(0.3, 0.7),
    head: [[0, { r: 0 }], [0.3, { r: -8 }], [0.7, { r: -8 }], [0.85, { r: 0 }], [1, { r: 0 }]],
    ponytail: loop({ r: 0 }, { r: 16 }, { r: 0 }, { r: 16 }),
    armL: [[0, { r: 0 }], [0.25, { r: 120 }], [0.7, { r: 110 }], [0.9, { r: 0 }], [1, { r: 0 }]],
    armR: loop({ r: -30 }, { r: -34 }),
    heart1: burst(0.3, 0.8, -6, -14, 1.3),
    heart2: burst(0.45, 0.95, 6, -14, 1.3),
  },
};

export const bogenschuetzinTrifft: EmoteDef = {
  id: 'bogenschuetzin_trifft',
  base: 'bogenschuetzin',
  particles: ['target', 'hit'],
  dur: 2,
  parts: {
    target: { pivot: [64, -6], parent: 'hips', z: 12, shapes: [
      { s: 'ell', x: 64, y: -6, rx: 10, ry: 10, c: 'white' },
      { s: 'ell', x: 64, y: -6, rx: 6.5, ry: 6.5, c: '#e0402f', noLine: true },
      { s: 'ell', x: 64, y: -6, rx: 3, ry: 3, c: 'white', noLine: true },
    ] },
    hit: star(64, -6, 'hips', 'eyeGlow', 7),
  },
  tracks: {
    armR: [[0, { r: -30 }], [0.15, { r: -90 }], [0.45, { r: -92 }], [0.5, { r: -90 }], [0.8, { r: -30 }], [1, { r: -30 }]],
    arrow: [[0, { a: 1 }], [0.45, { a: 1, x: -4 }], [0.47, { a: 0, x: 40 }], [0.85, { a: 0 }], [0.9, { a: 1, x: 0 }], [1, { a: 1 }]],
    body: [[0, { r: 0 }], [0.15, { r: -4 }], [0.5, { r: -4 }], [0.6, { r: 4 }], [0.8, { r: 0 }], [1, { r: 0 }]],
    target: [[0, { a: 1 }], [0.5, { a: 1 }], [0.55, { a: 1, x: 3 }], [0.6, { a: 1, x: -2 }], [0.65, { a: 1, x: 0 }], [1, { a: 1 }]],
    hit: burst(0.48, 0.8, 0, 0, 1.8),
  },
};

// ---------------------------------------------------------------- Schildwache

export const schildwacheBlockt: EmoteDef = {
  id: 'schildwache_blockt',
  base: 'schildwache',
  particles: ['spark1', 'spark2', 'spark3'],
  dur: 1.8,
  parts: {
    spark1: star(-40, -14, 'armL', 'eyeGlow', 4),
    spark2: star(-42, 6, 'armL', 'white', 3.5),
    spark3: star(-40, 22, 'armL', 'eyeGlow', 3.5),
  },
  tracks: {
    armL: [[0, { r: 0 }], [0.15, { r: 30, x: -4 }], [0.3, { r: 26, x: 0 }], [0.45, { r: 30, x: -4 }], [0.6, { r: 26, x: 0 }], [0.8, { r: 0 }], [1, { r: 0 }]],
    body: [[0, { r: 0 }], [0.15, { r: 6 }], [0.3, { r: 3 }], [0.45, { r: 6 }], [0.8, { r: 0 }], [1, { r: 0 }]],
    head: loop({ r: 0 }, { r: 4 }),
    armR: loop({ r: 0 }, { r: -10 }),
    spark1: burst(0.15, 0.4, -10, -6, 1.4),
    spark2: burst(0.3, 0.55, -12, 0, 1.4),
    spark3: burst(0.45, 0.7, -10, 6, 1.4),
  },
};

export const schildwacheNickt: EmoteDef = {
  id: 'schildwache_nickt',
  base: 'schildwache',
  particles: ['ok'],
  dur: 1.8,
  parts: {
    ok: { pivot: [20, -60], parent: 'body', z: 12, shapes: [
      { s: 'line', pts: [12, -60, 18, -54, 30, -68], w: 3, c: '#7fe08a' },
    ] },
  },
  tracks: {
    head: loop({ r: 0, y: 0 }, { r: 8, y: 2 }, { r: 0, y: 0 }, { r: 8, y: 2 }),
    armR: [[0, { r: 0 }], [0.2, { r: -40 }], [0.7, { r: -40 }], [0.9, { r: 0 }], [1, { r: 0 }]],
    mace: [[0, { r: 0 }], [0.2, { r: -30 }], [0.7, { r: -30 }], [0.9, { r: 0 }], [1, { r: 0 }]],
    body: loop({ sy: 1 }, { sy: 1.02, y: -0.6 }),
    ok: burst(0.2, 0.85, 0, -6, 1.3),
  },
};

// ---------------------------------------------------------------- Speerwerfer

export const speerwerferJubelt: EmoteDef = {
  id: 'speerwerfer_jubelt',
  base: 'speerwerfer',
  particles: ['note1', 'note2', 'spark'],
  dur: 1.6,
  parts: {
    cheer: { pivot: [2, -23], parent: 'head', z: 7.2, shapes: [{ s: 'ell', x: 2, y: -23, rx: 3.4, ry: 2.6, c: MOUTH, flat: true }] },
    note1: note(-16, -48, 'head'),
    note2: note(18, -52, 'head'),
    spark: star(14, -52, 'spear', 'white', 5),
  },
  tracks: {
    hips: loop({ y: 0 }, { y: -8 }, { y: 0 }, { y: -8 }),
    armR: loop({ r: -150 }, { r: -160 }, { r: -150 }, { r: -160 }),
    armL: loop({ r: 140 }, { r: 120 }, { r: 140 }, { r: 120 }),
    legL: loop({ r: 0 }, { r: 20 }, { r: 0 }, { r: 20 }),
    legR: loop({ r: 0 }, { r: -20 }, { r: 0 }, { r: -20 }),
    head: loop({ r: -6 }, { r: 6 }),
    note1: burst(0.05, 0.5, -6, -12, 1.2),
    note2: burst(0.5, 0.95, 6, -12, 1.2),
    spark: burst(0.2, 0.6, 0, 0, 1.6),
  },
};

// ---------------------------------------------------------------- Luftabwehrturm

export const luftabwehrSalut: EmoteDef = {
  id: 'luftabwehr_salut',
  base: 'luftabwehrturm',
  particles: ['fw1', 'fw2', 'fw3'],
  dur: 2.2,
  parts: {
    fw1: star(-14, -96, 'base', 'eyeGlow', 7),
    fw2: star(18, -104, 'base', HEART, 6),
    fw3: star(2, -118, 'base', '#9cc8ff', 6.5),
  },
  tracks: {
    ring: loop({ r: -20 }, { r: 20 }),
    barrels: [[0, { y: 0 }], [0.1, { y: 3 }], [0.2, { y: 0 }], [0.4, { y: 0 }], [0.5, { y: 3 }], [0.6, { y: 0 }], [0.75, { y: 0 }], [0.85, { y: 3 }], [0.95, { y: 0 }], [1, { y: 0 }]],
    flag: wobble('r', 8, 4),
    fw1: burst(0.12, 0.45, 0, -6, 2),
    fw2: burst(0.52, 0.85, 0, -6, 2),
    fw3: burst(0.66, 1, 0, -6, 2),
  },
};
