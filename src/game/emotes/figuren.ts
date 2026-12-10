// Emotes mit den vorhandenen Einheiten-Figuren (gleiche Teile, Farben und Umrandungen).
import type { PartDef } from '../figures/types';
import { loop } from '../figures/pose';
import { between, burst, wobble, type EmoteDef } from './types';

const MOUTH = '#5a1a22';
const SWEAT = '#9fdcff';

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

// ---------------------------------------------------------------- Magier

export const magierLacht: EmoteDef = {
  id: 'magier_lacht',
  base: 'magier',
  particles: ['spark1', 'spark2', 'spark3', 'spark4'],
  dur: 1.8,
  parts: {
    lids: { pivot: [0, -31], parent: 'head', z: 6.8, shapes: [
      { s: 'ell', x: -3, y: -31, rx: 3, ry: 3, c: 'skin', noLine: true },
      { s: 'ell', x: 6, y: -31, rx: 3, ry: 3, c: 'skin', noLine: true },
      { s: 'line', pts: [-5.5, -30, -3, -33, -0.5, -30], w: 1.7, c: 'black', noLine: true },
      { s: 'line', pts: [3.5, -30, 6, -33, 8.5, -30], w: 1.7, c: 'black', noLine: true },
    ] },
    giggle: { pivot: [1, -20], parent: 'head', z: 6.9, shapes: [{ s: 'ell', x: 1, y: -20, rx: 4, ry: 3, c: MOUTH, flat: true }] },
    spark1: star(14, -44, 'staff'),
    spark2: star(14, -44, 'staff', 'fire', 3.5),
    spark3: star(14, -44, 'staff'),
    spark4: star(14, -44, 'staff', 'fire', 3.5),
  },
  tracks: {
    body: wobble('r', 3, 6),
    head: loop({ r: -4, y: -1 }, { r: 3 }, { r: -4, y: -1 }, { r: 2 }),
    giggle: loop({ sy: 1 }, { sy: 0.5 }, { sy: 1 }, { sy: 0.5 }, { sy: 1 }, { sy: 0.5 }),
    staff: loop({ r: 0 }, { r: 8 }),
    spark1: burst(0, 0.45, -12, -10, 1.3),
    spark2: burst(0.2, 0.65, 12, -8, 1.3),
    spark3: burst(0.45, 0.9, -6, -14, 1.3),
    spark4: burst(0.65, 1, 10, -12, 1.3),
  },
};

export const magierSchockiert: EmoteDef = {
  id: 'magier_schockiert',
  base: 'magier',
  particles: ['shock1', 'shock2', 'shock3'],
  dur: 1.8,
  parts: {
    wide: { pivot: [0, -31], parent: 'head', z: 6.8, shapes: [
      { s: 'ell', x: -3, y: -32, rx: 3.6, ry: 4.2, c: 'white' },
      { s: 'ell', x: 6.5, y: -32, rx: 3.6, ry: 4.2, c: 'white' },
      { s: 'ell', x: -3, y: -31.5, rx: 1.4, ry: 1.6, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 6.5, y: -31.5, rx: 1.4, ry: 1.6, c: 'black', flat: true, noLine: true },
    ] },
    oh: { pivot: [1, -20], parent: 'head', z: 6.9, shapes: [{ s: 'ell', x: 1, y: -20, rx: 3, ry: 4, c: MOUTH, flat: true }] },
    shock1: { pivot: [-14, -40], parent: 'head', z: 12, shapes: [{ s: 'line', pts: [-14, -40, -20, -46], w: 2, c: 'eyeGlow' }] },
    shock2: { pivot: [16, -40], parent: 'head', z: 12, shapes: [{ s: 'line', pts: [16, -40, 22, -46], w: 2, c: 'eyeGlow' }] },
    shock3: { pivot: [-17, -28], parent: 'head', z: 12, shapes: [{ s: 'line', pts: [-17, -28, -24, -28], w: 2, c: 'eyeGlow' }] },
  },
  tracks: {
    // Hut springt hoch und fällt zurück
    hat: [[0, { y: 0, r: 0 }], [0.12, { y: -22, r: -14 }], [0.3, { y: -26, r: 10 }], [0.5, { y: 0, r: 0 }], [0.55, { y: 2 }], [0.6, { y: 0 }], [1, { y: 0 }]],
    armL: [[0, { r: 0 }], [0.12, { r: 140 }], [0.8, { r: 135 }], [1, { r: 0 }]],
    armR: [[0, { r: 0 }], [0.12, { r: 22 }], [0.8, { r: 18 }], [1, { r: 0 }]],
    body: [[0, { y: 0 }], [0.1, { y: -4 }], [0.25, { y: 0 }], [1, { y: 0 }]],
    oh: loop({ sy: 1 }, { sy: 1.2 }),
    shock1: between(0.08, 0.5),
    shock2: between(0.12, 0.55),
    shock3: between(0.16, 0.6),
  },
};

// ---------------------------------------------------------------- Riese

export const rieseWuetend: EmoteDef = {
  id: 'riese_wuetend',
  base: 'riese',
  particles: ['dustL', 'dustR', 'steam'],
  dur: 1.6,
  parts: {
    flush: { pivot: [2, -40], parent: 'head', z: 6.2, shapes: [{ s: 'ell', x: 2, y: -40, rx: 14, ry: 13, c: '#e0402f', flat: true, noLine: true }] },
    brows: { pivot: [3, -45], parent: 'head', z: 6.8, shapes: [
      { s: 'line', pts: [-5, -47, 2, -43], w: 2.6, c: 'hair', noLine: true },
      { s: 'line', pts: [5, -43, 12, -47], w: 2.6, c: 'hair', noLine: true },
    ] },
    dustL: { pivot: [-12, 40], parent: 'legL', z: 0.5, shapes: [{ s: 'ell', x: -12, y: 40, rx: 7, ry: 4, c: 'stone', a: 0.8 }] },
    dustR: { pivot: [12, 40], parent: 'legR', z: 0.5, shapes: [{ s: 'ell', x: 12, y: 40, rx: 7, ry: 4, c: 'stone', a: 0.8 }] },
    steam: { pivot: [-14, -44], parent: 'head', z: 12, shapes: [{ s: 'ell', x: -14, y: -44, rx: 4, ry: 3.5, c: 'white', a: 0.85 }] },
  },
  tracks: {
    legL: [[0, { y: 0 }], [0.15, { y: -9 }], [0.25, { y: 0 }], [1, { y: 0 }]],
    legR: [[0, { y: 0 }], [0.5, { y: 0 }], [0.65, { y: -9 }], [0.75, { y: 0 }], [1, { y: 0 }]],
    hips: [[0, { y: 0 }], [0.25, { y: 2 }], [0.35, { y: 0 }], [0.75, { y: 2 }], [0.85, { y: 0 }], [1, { y: 0 }]],
    armL: loop({ r: 165 }, { r: 150 }, { r: 168 }, { r: 150 }),
    armR: loop({ r: -165 }, { r: -150 }, { r: -168 }, { r: -150 }),
    head: wobble('r', 2.5, 8),
    flush: loop({ a: 0.35 }, { a: 0.6 }),
    dustL: burst(0.25, 0.55, -10, -2, 1.8),
    dustR: burst(0.75, 1, 10, -2, 1.8),
    steam: burst(0.1, 0.7, -6, -16, 1.8),
  },
};

// ---------------------------------------------------------------- Hexe

export const hexeKichert: EmoteDef = {
  id: 'hexe_kichert',
  base: 'hexe',
  hide: ['face'],
  particles: ['bub1', 'bub2', 'bub3'],
  dur: 2,
  parts: {
    eyeL: { pivot: [-3, -30], parent: 'head', z: 6.5, shapes: [{ s: 'ell', x: -3, y: -30, rx: 1.8, ry: 2.2, c: 'black', flat: true, noLine: true }] },
    eyeR: { pivot: [6, -30], parent: 'head', z: 6.5, shapes: [{ s: 'ell', x: 6, y: -30, rx: 1.8, ry: 2.2, c: 'black', flat: true, noLine: true }] },
    wink: { pivot: [6, -30], parent: 'head', z: 6.6, shapes: [{ s: 'line', pts: [3.5, -30, 6, -28.5, 8.5, -30], w: 1.7, c: 'black', noLine: true }] },
    nose: { pivot: [1, -26], parent: 'head', z: 6.7, shapes: [{ s: 'poly', pts: [1, -29, 6, -23, 1, -24], c: 'witchSkin' }] },
    grin: { pivot: [1, -20], parent: 'head', z: 6.6, shapes: [{ s: 'line', pts: [-4, -21, 1, -18, 6, -21], w: 1.7, c: 'black', noLine: true }] },
    bub1: dot(17, -10, 'orb', 'poison', 2.4),
    bub2: dot(15, -8, 'orb', 'poison', 1.8),
    bub3: dot(18, -8, 'orb', 'poison', 2),
  },
  tracks: {
    body: wobble('r', 3, 6),
    head: loop({ r: -4 }, { r: 3 }),
    eyeR: [[0, { sy: 1 }], [0.4, { sy: 1 }], [0.45, { sy: 0.1, a: 0 }], [0.75, { sy: 0.1, a: 0 }], [0.8, { sy: 1, a: 1 }], [1, { sy: 1 }]],
    wink: between(0.44, 0.77),
    grin: loop({ sy: 1 }, { sy: 1.3 }),
    bub1: burst(0, 0.5, -2, -18, 1.4),
    bub2: burst(0.3, 0.8, 3, -16, 1.4),
    bub3: burst(0.55, 1, -4, -14, 1.4),
  },
};

// ---------------------------------------------------------------- Ritter

export const ritterSalut: EmoteDef = {
  id: 'ritter_salut',
  base: 'ritter',
  hide: ['sword'],
  particles: ['shine'],
  dur: 2,
  parts: {
    shine: star(-8, -46, 'head', 'white', 5),
  },
  tracks: {
    armR: [[0, { r: 0 }], [0.2, { r: 168 }], [0.8, { r: 168 }], [1, { r: 0 }]],
    body: [[0, { y: 0 }], [0.2, { y: -2 }], [0.8, { y: -2 }], [1, { y: 0 }]],
    head: [[0, { r: 0 }], [0.25, { r: -4 }], [0.75, { r: -4 }], [1, { r: 0 }]],
    shine: burst(0.3, 0.7, 0, 0, 1.6),
  },
};

// ---------------------------------------------------------------- Skelett

export const skelettLacht: EmoteDef = {
  id: 'skelett_lacht',
  base: 'skelett',
  particles: ['clack1', 'clack2'],
  dur: 1.6,
  parts: {
    jaw: { pivot: [1.5, -20], parent: 'head', z: 8.5, shapes: [
      { s: 'rect', x: -6, y: -21, w: 15, h: 6, r: 2, c: 'bone' },
      { s: 'line', pts: [-2, -21, -2, -18], w: 1.2, c: 'boneDark', noLine: true },
      { s: 'line', pts: [1.5, -21, 1.5, -18], w: 1.2, c: 'boneDark', noLine: true },
      { s: 'line', pts: [5, -21, 5, -18], w: 1.2, c: 'boneDark', noLine: true },
    ] },
    clack1: { pivot: [-10, -20], parent: 'head', z: 12, shapes: [{ s: 'line', pts: [-10, -20, -16, -23], w: 1.8, c: 'white' }] },
    clack2: { pivot: [13, -20], parent: 'head', z: 12, shapes: [{ s: 'line', pts: [13, -20, 19, -23], w: 1.8, c: 'white' }] },
  },
  tracks: {
    jaw: loop({ y: 0 }, { y: 4 }, { y: 0 }, { y: 4 }, { y: 0 }, { y: 4 }, { y: 0 }, { y: 4 }),
    head: loop({ r: -8, y: -1 }, { r: 2 }, { r: -8, y: -1 }, { r: 2 }),
    body: wobble('r', 3, 6),
    armL: loop({ r: -30 }, { r: -40 }),
    clack1: loop({ a: 1 }, { a: 0 }, { a: 1 }, { a: 0 }),
    clack2: loop({ a: 0 }, { a: 1 }, { a: 0 }, { a: 1 }),
  },
};

// ---------------------------------------------------------------- Drache

export const dracheFlamme: EmoteDef = {
  id: 'drache_flamme',
  base: 'drache',
  particles: ['bigFlame', 'ember1', 'ember2'],
  dur: 2.2,
  parts: {
    flame: { pivot: [44, -22], parent: 'head', z: 8.95, shapes: [
      { s: 'poly', pts: [44, -24, 56, -30, 62, -22, 56, -15, 44, -20], c: 'fire' },
      { s: 'poly', pts: [46, -23, 54, -26, 57, -22, 54, -18, 46, -21], c: 'eyeGlow', noLine: true },
    ] },
    bigFlame: { pivot: [56, -22], parent: 'head', z: 8.97, shapes: [
      { s: 'poly', pts: [54, -26, 70, -36, 82, -26, 86, -20, 78, -12, 68, -8, 54, -18], c: 'fire' },
      { s: 'poly', pts: [56, -24, 68, -30, 76, -22, 68, -14, 56, -19], c: 'eyeGlow', noLine: true },
    ] },
    ember1: dot(70, -22, 'head', 'fire', 2),
    ember2: dot(70, -22, 'head', 'eyeGlow', 1.6),
  },
  tracks: {
    neck: [[0, { r: 0 }], [0.2, { r: -14 }], [0.7, { r: -10 }], [1, { r: 0 }]],
    jaw: [[0, { r: 0 }], [0.25, { r: 24 }], [0.7, { r: 24 }], [0.85, { r: 0 }], [1, { r: 0 }]],
    flame: [[0, { a: 0, sx: 0.2, sy: 0.4 }], [0.25, { a: 0, sx: 0.2 }], [0.32, { a: 1, sx: 1, sy: 1 }], [0.68, { a: 1, sx: 1.1, sy: 1.1 }], [0.78, { a: 0, sx: 0.6 }], [1, { a: 0 }]],
    bigFlame: [[0, { a: 0, sx: 0.3 }], [0.3, { a: 0, sx: 0.3 }], [0.4, { a: 1, sx: 1, sy: 1 }], [0.6, { a: 1, sx: 1.15, sy: 1.15 }], [0.72, { a: 0, sx: 1.2 }], [1, { a: 0 }]],
    ember1: burst(0.4, 0.8, 20, -10, 1.2),
    ember2: burst(0.45, 0.85, 18, 8, 1.2),
    wingFront: loop({ r: 0 }, { r: -10 }),
    body: loop({ y: 0 }, { y: -2 }),
  },
};

// ---------------------------------------------------------------- Kobold

export const koboldTanzt: EmoteDef = {
  id: 'kobold_tanzt',
  base: 'kobold',
  hide: ['dagger'],
  particles: ['note1', 'note2'],
  dur: 1.6,
  parts: {
    grin: { pivot: [3, -4], parent: 'head', z: 6.5, shapes: [{ s: 'poly', pts: [-3, -6, 9, -6, 6, -1, 0, -1], c: MOUTH, flat: true }] },
    note1: star(-18, -30, 'head', 'eyeGlow', 4),
    note2: star(22, -30, 'head', 'eyeGlow', 4),
  },
  tracks: {
    body: loop({ y: 0, r: -10 }, { y: -7, r: 0 }, { y: 0, r: 10 }, { y: -7, r: 0 }),
    legL: loop({ r: 25 }, { r: 0 }, { r: -10 }, { r: 0 }),
    legR: loop({ r: 10 }, { r: 0 }, { r: -25 }, { r: 0 }),
    armL: loop({ r: 150 }, { r: 110 }, { r: 150 }, { r: 110 }),
    armR: loop({ r: -110 }, { r: -150 }, { r: -110 }, { r: -150 }),
    head: loop({ r: 8 }, { r: -8 }),
    note1: burst(0.05, 0.5, -6, -12, 1.3),
    note2: burst(0.5, 0.95, 6, -12, 1.3),
  },
};

// ---------------------------------------------------------------- Schleimgolem

export const schleimgolemErschrickt: EmoteDef = {
  id: 'schleimgolem_erschrickt',
  base: 'schleimgolem',
  hide: ['face'],
  particles: ['sweat1', 'sweat2', 'sweat3'],
  dur: 1.8,
  parts: {
    scared: { pivot: [0, -12], parent: 'body', z: 4, shapes: [
      { s: 'ell', x: -10, y: -13, rx: 8, ry: 9, c: 'white' },
      { s: 'ell', x: 12, y: -13, rx: 8, ry: 9, c: 'white' },
      { s: 'ell', x: -10, y: -12, rx: 1.8, ry: 2.2, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 12, y: -12, rx: 1.8, ry: 2.2, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 1, y: 3, rx: 5, ry: 6, c: 'slimeDark' },
    ] },
    sweat1: dot(-30, -22, 'body', SWEAT, 3),
    sweat2: dot(30, -24, 'body', SWEAT, 3),
    sweat3: dot(0, -36, 'body', SWEAT, 2.6),
  },
  tracks: {
    body: [[0, { sx: 1, sy: 1 }], [0.1, { sx: 0.86, sy: 1.18, y: -6 }], [0.22, { sx: 1.16, sy: 0.86 }], [0.34, { sx: 0.92, sy: 1.08 }], [0.46, { sx: 1.08, sy: 0.94 }], [0.58, { sx: 0.96, sy: 1.04 }], [0.7, { sx: 1.03, sy: 0.98 }], [1, { sx: 1, sy: 1 }]],
    armL: [[0, { r: 0 }], [0.1, { r: 60 }], [0.7, { r: 50 }], [1, { r: 0 }]],
    armR: [[0, { r: 0 }], [0.1, { r: -60 }], [0.7, { r: -50 }], [1, { r: 0 }]],
    sweat1: burst(0.1, 0.55, -10, -6, 1.2),
    sweat2: burst(0.15, 0.6, 10, -6, 1.2),
    sweat3: burst(0.4, 0.85, 0, -10, 1.2),
  },
};

// ---------------------------------------------------------------- Geist

/** "BUH!" aus Linien (gleicher Stil: weiße Füllung, dunkle Umrandung). */
const BUH: PartDef = {
  pivot: [0, -58],
  z: 20,
  shapes: [
    { s: 'line', pts: [-18, -66, -18, -52, -12, -52, -9, -55, -12, -59, -18, -59, -12, -59, -9, -62, -12, -66, -18, -66], w: 2.6, c: 'white' },
    { s: 'line', pts: [-5, -66, -5, -55, -3, -52, 1, -52, 3, -55, 3, -66], w: 2.6, c: 'white' },
    { s: 'line', pts: [7, -66, 7, -52, 7, -59, 15, -59, 15, -66, 15, -52], w: 2.6, c: 'white' },
    { s: 'line', pts: [20, -66, 20, -57], w: 2.6, c: 'white' },
    { s: 'ell', x: 20, y: -53, rx: 1.6, ry: 1.6, c: 'white' },
  ],
};

export const geistBuh: EmoteDef = {
  id: 'geist_buh',
  base: 'geist',
  hide: ['face'],
  particles: ['wisp1', 'wisp2', 'wisp3'],
  dur: 2.4,
  parts: {
    spooky: { pivot: [0, -14], parent: 'body', z: 4, shapes: [
      { s: 'ell', x: -6, y: -16, rx: 4, ry: 5.5, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 7, y: -16, rx: 4, ry: 5.5, c: 'black', flat: true, noLine: true },
      { s: 'ell', x: 1, y: -1, rx: 6.5, ry: 6, c: 'black', flat: true, noLine: true },
    ] },
    buh: BUH,
    wisp1: { pivot: [-14, 10], parent: 'body', z: 0.5, shapes: [{ s: 'ell', x: -14, y: 10, rx: 5, ry: 4, c: 'ghost', a: 0.7 }] },
    wisp2: { pivot: [14, 12], parent: 'body', z: 0.5, shapes: [{ s: 'ell', x: 14, y: 12, rx: 5, ry: 4, c: 'ghost', a: 0.7 }] },
    wisp3: { pivot: [0, 26], parent: 'body', z: 0.5, shapes: [{ s: 'ell', x: 0, y: 26, rx: 6, ry: 4, c: 'ghostDark', a: 0.7 }] },
  },
  tracks: {
    // groß werden, "BUH!" rufen, kurz verschwinden, wieder auftauchen
    body: [[0, { sx: 1, sy: 1, a: 1 }], [0.15, { sx: 1.25, sy: 1.22, y: -4 }], [0.45, { sx: 1.2, sy: 1.2, y: -4 }], [0.55, { sx: 1, sy: 1, a: 1 }], [0.62, { a: 0 }], [0.82, { a: 0 }], [0.92, { a: 1 }], [1, { a: 1 }]],
    armL: [[0, { r: 0 }], [0.15, { r: 50 }], [0.45, { r: 45 }], [0.55, { r: 0 }], [1, { r: 0 }]],
    armR: [[0, { r: 0 }], [0.15, { r: -50 }], [0.45, { r: -45 }], [0.55, { r: 0 }], [1, { r: 0 }]],
    buh: [[0, { a: 0, sx: 0.4, sy: 0.4 }], [0.12, { a: 0, sx: 0.4, sy: 0.4 }], [0.2, { a: 1, sx: 1.15, sy: 1.15 }], [0.28, { a: 1, sx: 1, sy: 1 }], [0.5, { a: 1 }], [0.58, { a: 0 }], [1, { a: 0 }]],
    wisp1: burst(0.55, 0.85, -10, -8, 1.6),
    wisp2: burst(0.58, 0.88, 10, -8, 1.6),
    wisp3: burst(0.6, 0.9, 0, 6, 1.6),
  },
};
