// Gemeinsame Bausteine der Arena-Bildschirme: Fortschrittsbalken, Avatar-Chip.
import Phaser from 'phaser';
import { arenaName, arenaOf, arenaProgress } from '../logic/ladder/elo';
import { mapIcons, TEAM_MARK, type SeriesState } from '../logic/ladder/series';
import type { Team } from '../logic/types';
import { arenaIconTexture } from './arenaArt';
import { getArenaConfig, hexColor } from '../logic/ladder/arenaConfig';
import { M } from './art';
import { mtxt } from './menuUi';

/** Fortschrittsbalken (ratio 0..1). Liefert eine Funktion zum Aktualisieren. */
export function progressBar(scene: Phaser.Scene, x: number, y: number, w: number, h: number, ratio: number, color: number): (r: number) => void {
  const g = scene.add.graphics();
  const draw = (r: number) => {
    g.clear();
    g.fillStyle(0x0a0d26, 0.95);
    g.fillRoundedRect(x, y, w, h, h / 2);
    const fw = Math.max(0, Math.min(1, r)) * (w - 6);
    if (fw > 2) {
      g.fillStyle(color, 1);
      g.fillRoundedRect(x + 3, y + 3, Math.max(h - 6, fw), h - 6, (h - 6) / 2);
      g.fillStyle(0xffffff, 0.22);
      g.fillRoundedRect(x + 6, y + 4, Math.max(0, fw - 6), (h - 6) * 0.35, 2);
    }
    g.lineStyle(2, M.nGold, 0.8);
    g.strokeRoundedRect(x, y, w, h, h / 2);
  };
  draw(ratio);
  return draw;
}

/** Akzentfarbe der Arena zu einer ELO (Zahl für Phaser). */
export function arenaColor(elo: number): number {
  return hexColor(getArenaConfig().arenas[arenaOf(elo) - 1].accent);
}

/** Fortschrittstext, z. B. "320 / 500" (letzte Arena: "+ 320"). */
export function progressLabel(elo: number): string {
  const p = arenaProgress(elo);
  return p.last ? `${Math.round(elo)} ELO – höchste Arena` : `${p.value} / ${p.span}`;
}

/** Text mit ELO-Änderung (+22 grün / −28 rot). */
export function deltaText(scene: Phaser.Scene, x: number, y: number, delta: number, size = 22): Phaser.GameObjects.Text {
  const s = delta > 0 ? `+${delta}` : delta < 0 ? `−${Math.abs(delta)}` : '±0';
  return mtxt(scene, x, y, s, size, delta > 0 ? M.good : delta < 0 ? M.bad : M.textDim);
}

/**
 * Reihe der Map-Icons einer Serie: gewonnen = Teamfarbe des Siegers, aktuell = pulsiert, offen = abgedunkelt,
 * entschieden und nicht mehr gespielt = rotes Kreuz. perspective: Seite des Spielers (seine Maps blau) oder null (A blau, B rot).
 */
export function seriesRow(
  scene: Phaser.Scene,
  cx: number,
  y: number,
  s: SeriesState,
  perspective: Team | null,
  size = 56,
  opts: { pulse?: boolean; labels?: boolean } = {},
): Phaser.GameObjects.Container {
  const c = scene.add.container(cx, y);
  const icons = mapIcons(s);
  const gap = opts.labels ? size * 0.9 : size * 0.28;
  const total = icons.length * size + (icons.length - 1) * gap;
  icons.forEach((ic, i) => {
    const x = -total / 2 + size / 2 + i * (size + gap);
    const img = scene.add.image(x, 0, arenaIconTexture(scene, ic.map)).setDisplaySize(size, size);
    c.add(img);
    if (ic.state === 'pending') img.setAlpha(0.35);
    if (ic.state === 'skipped') {
      img.setAlpha(0.3);
      const g = scene.add.graphics();
      g.lineStyle(Math.max(3, size * 0.09), 0xe04848, 1);
      const d = size * 0.3;
      g.lineBetween(x - d, -d, x + d, d);
      g.lineBetween(x - d, d, x + d, -d);
      c.add(g);
    }
    if (ic.state === 'won' && ic.winner !== null) {
      const own = perspective === null ? ic.winner === 0 : ic.winner === perspective;
      const g = scene.add.graphics();
      g.lineStyle(Math.max(3, size * 0.08), own ? TEAM_MARK[0] : TEAM_MARK[1], 1);
      g.strokeCircle(x, 0, size * 0.54);
      c.add(g);
    }
    if (ic.state === 'current') {
      const g = scene.add.graphics();
      g.lineStyle(Math.max(2, size * 0.06), M.nGold, 1);
      g.strokeCircle(x, 0, size * 0.54);
      c.add(g);
      if (opts.pulse !== false) scene.tweens.add({ targets: [img, g], alpha: 0.45, duration: 600, yoyo: true, repeat: -1 });
    }
    if (opts.labels) c.add(mtxt(scene, x, size * 0.5 + 16, arenaName(ic.map), 13, ic.state === 'pending' || ic.state === 'skipped' ? M.textDim : M.text, { bold: false, wrap: size + gap - 6 }));
  });
  return c;
}

/** Zählt einen Text von a nach b hoch (format bestimmt die Darstellung). */
export function countUp(scene: Phaser.Scene, t: Phaser.GameObjects.Text, from: number, to: number, format: (v: number) => string, duration = 900, delay = 0): void {
  const o = { v: from };
  t.setText(format(from));
  scene.tweens.add({ targets: o, v: to, duration, delay, ease: 'Cubic.easeOut', onUpdate: () => t.setText(format(Math.round(o.v))) });
}
