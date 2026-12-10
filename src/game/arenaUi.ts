// Gemeinsame Bausteine der Arena-Bildschirme: Fortschrittsbalken, Avatar-Chip.
import Phaser from 'phaser';
import { arenaOf, arenaProgress } from '../logic/ladder/elo';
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
