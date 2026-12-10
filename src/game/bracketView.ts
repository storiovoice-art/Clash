// Playoff-Baum (Viertelfinale, Halbfinale, Finale) mit Avataren, Serienstand und Map-Ergebnissen.
import Phaser from 'phaser';
import { mapIcons, seriesScore, seriesWinner, TEAM_MARK } from '../logic/ladder/series';
import type { BracketSeries, Participant } from '../logic/ladder/tournament';
import { roundName } from '../logic/ladder/tournament';
import { M } from './art';
import { avatarTexture } from './avatarArt';
import { mtxt } from './menuUi';

export interface BracketData {
  participants: Participant[];
  rounds: BracketSeries[][];
}

export interface BracketOpts {
  /** Index des Spielers (sein Weg wird hervorgehoben) */
  player: number;
  /** Index des nächsten Gegners (markiert) */
  next?: number | null;
}

const ROW = 34;
const MAPS_H = 16;

function fitText(t: Phaser.GameObjects.Text, max: number): void {
  if (t.width <= max) return;
  let s = t.text;
  while (s.length > 2 && t.width > max) {
    s = s.slice(0, -1);
    t.setText(s + '…');
  }
}

/** Zeichnet den Baum in die Fläche (x, y, w, h). Liefert einen Container. */
export function drawBracket(scene: Phaser.Scene, x: number, y: number, w: number, h: number, data: BracketData, opts: BracketOpts): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const lines = scene.add.graphics();
  c.add(lines);
  const gap = 12;
  const colW = (w - gap * 2) / 3;
  const boxH = ROW * 2 + MAPS_H + 6;
  const counts = [4, 2, 1];
  const top = 34;
  const area = h - top;
  const centers: number[][] = [];
  for (let r = 0; r < 3; r++) {
    const n = counts[r];
    centers.push(Array.from({ length: n }, (_, i) => top + (area / n) * (i + 0.5)));
    c.add(mtxt(scene, r * (colW + gap) + colW / 2, 12, roundName(r), 17, M.violetLight));
  }
  // Verbindungslinien
  lines.lineStyle(2, 0x7d6cd8, 0.55);
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < counts[r]; i++) {
      const x0 = r * (colW + gap) + colW;
      const x1 = (r + 1) * (colW + gap);
      const y0 = centers[r][i];
      const y1 = centers[r + 1][Math.floor(i / 2)];
      const mx = x0 + gap / 2;
      lines.lineBetween(x0, y0, mx, y0);
      lines.lineBetween(mx, y0, mx, y1);
      lines.lineBetween(mx, y1, x1, y1);
    }
  }
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < counts[r]; i++) {
      const s = data.rounds[r]?.[i] ?? null;
      const bx = r * (colW + gap);
      const by = centers[r][i] - boxH / 2;
      seriesBox(scene, c, bx, by, colW, boxH, s, data.participants, opts);
    }
  }
  return c;
}

function seriesBox(
  scene: Phaser.Scene,
  c: Phaser.GameObjects.Container,
  x: number,
  y: number,
  w: number,
  h: number,
  s: BracketSeries | null,
  ps: Participant[],
  opts: BracketOpts,
): void {
  const g = scene.add.graphics();
  c.add(g);
  const mine = !!s && (s.a === opts.player || s.b === opts.player);
  g.fillStyle(0x0f1638, 0.92);
  g.fillRoundedRect(x, y, w, h, 10);
  g.lineStyle(mine ? 3 : 2, mine ? M.nGold : 0x4a4890, mine ? 1 : 0.8);
  g.strokeRoundedRect(x, y, w, h, 10);
  if (!s) {
    c.add(mtxt(scene, x + w / 2, y + ROW, '?', 22, M.textDim));
    return;
  }
  const [wa, wb] = seriesScore(s);
  const winner = seriesWinner(s);
  const rows: [number, number, number][] = [
    [s.a, wa, 0],
    [s.b, wb, 1],
  ];
  for (const [idx, wins, side] of rows) {
    const p = ps[idx];
    const ry = y + 3 + side * ROW;
    const isPlayer = idx === opts.player;
    if (isPlayer) {
      g.fillStyle(M.nGold, 0.22);
      g.fillRoundedRect(x + 3, ry, w - 6, ROW - 2, 6);
    }
    if (idx === opts.next) {
      g.lineStyle(2, 0xff7a6a, 1);
      g.strokeRoundedRect(x + 3, ry, w - 6, ROW - 2, 6);
    }
    // Seitenmarke (Farbe der Map-Punkte)
    g.fillStyle(TEAM_MARK[side as 0 | 1], 1);
    g.fillRect(x + 4, ry + 6, 4, ROW - 14);
    c.add(scene.add.image(x + 26, ry + ROW / 2 - 1, avatarTexture(scene, p.avatar)).setDisplaySize(ROW - 4, ROW - 4));
    const lost = winner !== null && winner !== side;
    const t = mtxt(scene, x + 46, ry + ROW / 2 - 1, p.name, 14, isPlayer ? M.goldLight : lost ? M.textDim : M.text, { origin: [0, 0.5], shadow: false });
    fitText(t, w - 46 - 30);
    c.add(t);
    c.add(mtxt(scene, x + w - 14, ry + ROW / 2 - 1, String(wins), 17, winner === side ? M.goldLight : M.textDim, { shadow: false }));
  }
  // Map-Ergebnisse als Punkte
  const icons = mapIcons(s);
  const my = y + 3 + ROW * 2 + MAPS_H / 2;
  const step = 15;
  const x0 = x + w / 2 - ((icons.length - 1) * step) / 2;
  icons.forEach((ic, k) => {
    const px = x0 + k * step;
    if (ic.state === 'won') {
      g.fillStyle(ic.color!, 1);
      g.fillCircle(px, my, 5);
    } else if (ic.state === 'skipped') {
      g.lineStyle(2, 0xe04848, 0.9);
      g.lineBetween(px - 4, my - 4, px + 4, my + 4);
      g.lineBetween(px - 4, my + 4, px + 4, my - 4);
    } else {
      g.lineStyle(1.5, 0xa8a2cc, ic.state === 'current' ? 1 : 0.45);
      g.strokeCircle(px, my, 4.5);
    }
  });
}
