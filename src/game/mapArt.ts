// Spielfeld-Farben je Map und kleine Deko-Elemente. Nur Optik: Aufteilung, Trefferflächen und Regeln bleiben gleich.
import Phaser from 'phaser';
import { getArenaConfig, hexColor } from '../logic/ladder/arenaConfig';
import { Arena } from '../logic/arena';
import { getConfig } from '../logic/config';

export interface FieldPalette {
  bg: number;
  frameOuter: number;
  frameInner: number;
  own: [number, number];
  enemy: [number, number];
  path: number;
  pathAlpha: number;
  riverDeep: number;
  riverLight: number;
  wave: number;
  bank: number;
  bridge: number;
  bridgeDark: number;
  deco: string | null;
  decoColors: [number, number];
}

/** Bisheriges Spielfeld (Duell, Doppel-Mana, Zufalls-Deck, Überleben, Übung). */
export const CLASSIC: FieldPalette = {
  bg: 0x17131d,
  frameOuter: 0x3a3346,
  frameInner: 0x2a2433,
  own: [0x4f7d3c, 0x578744],
  enemy: [0x4a7538, 0x527f40],
  path: 0xa08a5e,
  pathAlpha: 0.35,
  riverDeep: 0x2c6aa0,
  riverLight: 0x3d84c0,
  wave: 0x9fd0f0,
  bank: 0x6a5a3a,
  bridge: 0x8a5e32,
  bridgeDark: 0x5a3a1a,
  deco: null,
  decoColors: [0xffffff, 0xffffff],
};

/** Palette der Map n (1..10) aus der Konfiguration. */
export function mapPalette(n: number): FieldPalette {
  const t = getArenaConfig().maps.themes[n - 1];
  if (!t) return CLASSIC;
  return {
    bg: hexColor(t.bg),
    frameOuter: hexColor(t.frame[0]),
    frameInner: hexColor(t.frame[1]),
    own: [hexColor(t.grassOwn[0]), hexColor(t.grassOwn[1])],
    enemy: [hexColor(t.grassEnemy[0]), hexColor(t.grassEnemy[1])],
    path: hexColor(t.path[0]),
    pathAlpha: t.path[1],
    riverDeep: hexColor(t.river[0]),
    riverLight: hexColor(t.river[1]),
    wave: hexColor(t.wave),
    bank: hexColor(t.bank),
    bridge: hexColor(t.bridge[0]),
    bridgeDark: hexColor(t.bridge[1]),
    deco: t.deco,
    decoColors: [hexColor(t.decoColors[0]), hexColor(t.decoColors[1])],
  };
}

/** Feste Deko-Plätze (Feldkoordinaten) abseits von Wegen und Türmen, gespiegelt für beide Hälften. */
const SPOTS: [number, number][] = [
  [0.8, 1.2],
  [17.2, 1.2],
  [0.9, 9.6],
  [17.1, 9.6],
  [7.0, 9.4],
  [11.0, 9.4],
  [6.2, 12.6],
  [11.8, 12.6],
];

/**
 * Zeichnet die Deko einer Map. sx/sy rechnen Feld- in Bildschirmkoordinaten um, T = Feldgröße in Pixeln.
 */
export function drawDeco(g: Phaser.GameObjects.Graphics, p: FieldPalette, sx: (x: number) => number, sy: (y: number) => number, T: number, h: number): void {
  if (!p.deco) return;
  const [c1, c2] = p.decoColors;
  const spots = [...SPOTS, ...SPOTS.map(([x, y]) => [x, h - y] as [number, number])];
  spots.forEach(([fx, fy], i) => {
    const x = sx(fx);
    const y = sy(fy);
    const s = T * (0.85 + ((i * 37) % 5) * 0.06);
    switch (p.deco) {
      case 'bones':
        g.lineStyle(s * 0.12, c1, 0.7);
        g.lineBetween(x - s * 0.3, y - s * 0.2, x + s * 0.3, y + s * 0.2);
        g.lineBetween(x - s * 0.3, y + s * 0.2, x + s * 0.3, y - s * 0.2);
        g.fillStyle(c1, 0.7);
        for (const [dx, dy] of [
          [-0.3, -0.2],
          [0.3, 0.2],
          [-0.3, 0.2],
          [0.3, -0.2],
        ])
          g.fillCircle(x + dx * s, y + dy * s, s * 0.09);
        break;
      case 'reeds':
        g.fillStyle(c2, 0.12);
        g.fillEllipse(x, y + s * 0.1, s * 1.4, s * 0.45);
        g.lineStyle(s * 0.06, c1, 0.8);
        for (let k = -1; k <= 1; k++) g.lineBetween(x + k * s * 0.14, y + s * 0.2, x + k * s * 0.2, y - s * 0.35);
        g.fillStyle(0x7a4a2a, 0.9);
        g.fillRect(x - s * 0.04, y - s * 0.42, s * 0.08, s * 0.16);
        break;
      case 'trees':
        g.fillStyle(0x000000, 0.2);
        g.fillEllipse(x + s * 0.08, y + s * 0.3, s * 0.7, s * 0.25);
        g.fillStyle(c1, 0.95);
        g.fillTriangle(x, y - s * 0.55, x - s * 0.35, y + s * 0.2, x + s * 0.35, y + s * 0.2);
        g.fillTriangle(x, y - s * 0.75, x - s * 0.25, y - s * 0.1, x + s * 0.25, y - s * 0.1);
        break;
      case 'stones':
        g.fillStyle(c2, 0.9);
        g.fillEllipse(x, y, s * 0.6, s * 0.38);
        g.fillStyle(c1, 0.9);
        g.fillEllipse(x - s * 0.06, y - s * 0.05, s * 0.42, s * 0.24);
        break;
      case 'rocks':
        g.fillStyle(c1, 0.9);
        g.fillTriangle(x - s * 0.35, y + s * 0.2, x - s * 0.05, y - s * 0.4, x + s * 0.3, y + s * 0.2);
        g.fillStyle(c2, 0.5);
        g.fillTriangle(x - s * 0.05, y - s * 0.4, x + s * 0.3, y + s * 0.2, x + s * 0.05, y + s * 0.2);
        break;
      case 'candles':
        g.fillStyle(c2, 0.18);
        g.fillCircle(x, y - s * 0.3, s * 0.35);
        g.fillStyle(c1, 0.9);
        g.fillRect(x - s * 0.07, y - s * 0.25, s * 0.14, s * 0.4);
        g.fillStyle(0xffd070, 1);
        g.fillCircle(x, y - s * 0.32, s * 0.07);
        break;
      case 'embers':
        g.lineStyle(s * 0.05, c1, 0.55);
        g.lineBetween(x - s * 0.4, y, x, y - s * 0.12);
        g.lineBetween(x, y - s * 0.12, x + s * 0.35, y + s * 0.15);
        g.fillStyle(c2, 0.85);
        g.fillCircle(x, y - s * 0.12, s * 0.08);
        g.fillStyle(c1, 0.25);
        g.fillCircle(x, y - s * 0.12, s * 0.22);
        break;
      case 'ice':
        g.fillStyle(c2, 0.55);
        g.fillTriangle(x, y - s * 0.4, x - s * 0.16, y, x + s * 0.16, y);
        g.fillStyle(c1, 0.85);
        g.fillTriangle(x + s * 0.2, y - s * 0.22, x + s * 0.08, y + s * 0.05, x + s * 0.32, y + s * 0.05);
        break;
      case 'clouds':
        g.fillStyle(c1, 0.35);
        g.fillCircle(x - s * 0.22, y, s * 0.22);
        g.fillCircle(x, y - s * 0.1, s * 0.28);
        g.fillCircle(x + s * 0.24, y, s * 0.2);
        break;
      case 'banners':
        g.fillStyle(c2, 0.85);
        g.fillTriangle(x - s * 0.18, y - s * 0.35, x + s * 0.18, y - s * 0.35, x, y + s * 0.2);
        g.fillStyle(c1, 0.9);
        g.fillRect(x - s * 0.22, y - s * 0.42, s * 0.44, s * 0.08);
        break;
      default:
        break;
    }
  });
}

/**
 * Vorschaubild einer Map (Mini-Spielfeld mit Farben, Fluss, Brücken und Deko), einmal gezeichnet.
 * Hochformat wie das echte Feld; Breite w in Pixeln.
 */
export function mapPreviewTexture(scene: Phaser.Scene, n: number, w = 96): string {
  const key = `map_preview_${n}_${w}`;
  if (scene.textures.exists(key)) return key;
  const a = new Arena(getConfig().balance);
  const P = mapPalette(n);
  const pad = Math.max(3, Math.round(w * 0.05));
  const T = (w - pad * 2) / a.width;
  const h = Math.round(a.height * T + pad * 2);
  const sx = (x: number) => pad + x * T;
  const sy = (y: number) => pad + y * T;
  const g = scene.make.graphics({}, false);
  g.fillStyle(P.frameOuter, 1);
  g.fillRoundedRect(0, 0, w, h, pad * 1.5);
  g.fillStyle(P.frameInner, 1);
  g.fillRoundedRect(pad * 0.5, pad * 0.5, w - pad, h - pad, pad);
  for (let y = 0; y < a.height; y++)
    for (let x = 0; x < a.width; x++) {
      const even = (x + y) % 2 === 0;
      const own = y >= a.riverBottom;
      g.fillStyle(own ? P.own[even ? 0 : 1] : P.enemy[even ? 0 : 1], 1);
      g.fillRect(sx(x), sy(y), Math.ceil(T), Math.ceil(T));
    }
  g.fillStyle(P.path, P.pathAlpha);
  for (const b of a.bridges) g.fillRect(sx(b.x - 0.8), sy(5), 1.6 * T, (a.height - 10) * T);
  g.fillStyle(P.riverDeep, 1);
  g.fillRect(sx(0), sy(a.riverTop), a.width * T, (a.riverBottom - a.riverTop) * T);
  g.fillStyle(P.riverLight, 1);
  g.fillRect(sx(0), sy(a.riverTop) + 1, a.width * T, (a.riverBottom - a.riverTop) * T - 2);
  drawDeco(g, P, sx, sy, T, a.height);
  for (const b of a.bridges) {
    g.fillStyle(P.bridge, 1);
    g.fillRect(sx(b.x - b.halfWidth), sy(a.riverTop - 0.35), b.halfWidth * 2 * T, (a.riverBottom - a.riverTop + 0.7) * T);
  }
  // Türme als kleine Markierungen (oben Gegner, unten Spieler)
  const tw = getConfig().balance.towers;
  const towerSpots: [number, number, number][] = [];
  for (const p of [...tw.guard.positions, tw.throne.position]) {
    towerSpots.push([p.x, p.y, 0x4a8fe0]);
    towerSpots.push([p.x, a.height - p.y, 0xd9504a]);
  }
  for (const [x, y, c] of towerSpots) {
    g.fillStyle(0x2a2433, 1);
    g.fillRect(sx(x) - T * 1.2, sy(y) - T * 1.2, T * 2.4, T * 2.4);
    g.fillStyle(c, 1);
    g.fillRect(sx(x) - T * 0.6, sy(y) - T * 0.6, T * 1.2, T * 1.2);
  }
  g.generateTexture(key, w, h);
  g.destroy();
  return key;
}
