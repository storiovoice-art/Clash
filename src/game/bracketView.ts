// Playoff-Baum (Viertelfinale, Halbfinale, Finale) mit Avataren, Serienstand und Map-Ergebnissen.
import Phaser from 'phaser';
import { mapIcons, seriesScore, seriesWinner, TEAM_MARK } from '../logic/ladder/series';
import type { BracketSeries, Participant } from '../logic/ladder/tournament';
import { roundName } from '../logic/ladder/tournament';
import { M } from './art';
import { avatarTexture } from './avatarArt';
import { arenaName } from '../logic/ladder/elo';
import { mapPreviewTexture } from './mapArt';
import { menuPanel, mtxt } from './menuUi';
import { H, W } from './ui';

export interface BracketData {
  participants: Participant[];
  rounds: BracketSeries[][];
}

export interface BracketOpts {
  /** Index des Spielers (sein Weg wird hervorgehoben) */
  player: number;
  /** Index des nächsten Gegners (markiert) */
  next?: number | null;
  /** Antippen einer Serie mit Maps zeigt ihre gespielten Maps */
  mapsOnTap?: boolean;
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
      if (s && opts.mapsOnTap && s.maps.length) {
        const z = scene.add.zone(x + bx + colW / 2, y + by + boxH / 2, colW, boxH).setInteractive();
        z.on('pointerup', () => seriesMapsDialog(scene, data, s));
      }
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

/** Gespielte Maps einer Serie in Reihenfolge (mit Sieger und, nach einem Veto, wer die Map gewählt hat). */
export function seriesMapsDialog(scene: Phaser.Scene, data: BracketData, s: BracketSeries): void {
  const c = scene.add.container(0, 0).setDepth(9000);
  const close = () => c.destroy();
  c.add(scene.add.rectangle(W / 2, H / 2, W, H, 0x02030a, 0.72).setInteractive().on('pointerup', close));
  const pa = data.participants[s.a];
  const pb = data.participants[s.b];
  const picks = s.veto ? s.veto.moves.filter((m) => m.action === 'pick') : [];
  const name = (side: number) => (side === 0 ? pa : pb).name;
  const ph = 150 + s.maps.length * 64;
  const top = H / 2 - ph / 2 - 40;
  c.add(menuPanel(scene, 50, top, W - 100, ph, true, 0.97));
  const head = mtxt(scene, W / 2, top + 44, `${pa.name} – ${pb.name}`, 24, M.goldLight);
  if (head.width > W - 140) head.setScale((W - 140) / head.width);
  c.add(head);
  c.add(mtxt(scene, W / 2, top + 76, `Bo${s.bestOf} · ${seriesScore(s).join(':')}`, 18, M.violetLight));
  s.maps.forEach((map, i) => {
    const y = top + 126 + i * 64;
    const played = i < s.winners.length;
    const img = scene.add.image(100, y, mapPreviewTexture(scene, map, 96));
    img.setScale(Math.min(36 / img.width, 54 / img.height)).setAlpha(played ? 1 : 0.4);
    c.add(img);
    if (played) {
      const w = s.winners[i];
      const g = scene.add.graphics();
      g.fillStyle(TEAM_MARK[w], 1).fillCircle(W - 90, y, 8);
      c.add(g);
    }
    c.add(mtxt(scene, 136, y - 11, `Map ${i + 1}: ${arenaName(map)}`, 20, played ? M.text : M.textDim, { origin: [0, 0.5] }));
    let sub = played ? `Sieg: ${name(s.winners[i])}` : seriesWinner(s) === null ? 'noch offen' : 'nicht gespielt';
    if (s.veto) sub += i < picks.length ? ` · gewählt von ${name(picks[i].team)}` : ' · Decider-Map';
    const st = mtxt(scene, 136, y + 14, sub, 15, M.textDim, { origin: [0, 0.5], bold: false });
    if (st.width > W - 260) st.setScale((W - 260) / st.width);
    c.add(st);
  });
  c.add(mtxt(scene, W / 2, top + ph - 26, 'Tippen zum Schließen', 15, M.textDim, { bold: false }));
  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: 180 });
}
