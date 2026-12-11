// Bausteine für Map-Auswahl und Map-Veto: Kachel mit Vorschaubild, Namen und eigener Bilanz.
import Phaser from 'phaser';
import { arenaName } from '../logic/ladder/elo';
import { statText, type MapStat } from '../logic/maps/mapPrefs';
import { M } from './art';
import { mapPreviewTexture } from './mapArt';
import { menuPanel, mtxt } from './menuUi';

export interface MapTile {
  cont: Phaser.GameObjects.Container;
  /** Zusatz-Ebene für Kreuz, Nummer usw. (liegt über dem Inhalt) */
  marks: Phaser.GameObjects.Container;
  setSelected(on: boolean): void;
}

/** Kachel (Mitte cx, cy) für Map n oder null = "Zufällig". */
export function mapTile(scene: Phaser.Scene, cx: number, cy: number, w: number, h: number, n: number | null, stat: MapStat | undefined, selected = false): MapTile {
  const cont = scene.add.container(cx, cy);
  let panel = menuPanel(scene, -w / 2, -h / 2, w, h, selected, 0.9);
  cont.add(panel);
  const pw = Math.min(Math.round(h * 0.52), 92);
  if (n === null) {
    const g = scene.add.graphics();
    g.fillStyle(0x0a0d26, 0.8);
    g.fillRoundedRect(-w / 2 + 12, -h / 2 + 12, pw, h - 24, 10);
    g.lineStyle(2, M.nGold, 0.6);
    g.strokeRoundedRect(-w / 2 + 12, -h / 2 + 12, pw, h - 24, 10);
    cont.add(g);
    cont.add(mtxt(scene, -w / 2 + 12 + pw / 2, 0, '?', Math.round(pw * 0.7), M.goldLight, { title: true }));
  } else {
    const img = scene.add.image(-w / 2 + 12 + pw / 2, 0, mapPreviewTexture(scene, n, 96));
    img.setScale(Math.min(pw / img.width, (h - 20) / img.height));
    cont.add(img);
  }
  const tx = -w / 2 + pw + 24;
  const tw = w - pw - 34;
  cont.add(mtxt(scene, tx, -h / 2 + 34, n === null ? 'Zufällig' : arenaName(n), 20, M.goldLight, { origin: [0, 0.5], wrap: tw, align: 'left' }));
  const sub = n === null ? 'Vor jedem Match neu' : statText(stat);
  cont.add(mtxt(scene, tx, h / 2 - 28, sub, 15, n !== null && stat && stat.played ? M.text : M.textDim, { origin: [0, 0.5], wrap: tw, align: 'left', bold: false }));
  const marks = scene.add.container(0, 0);
  cont.add(marks);
  return {
    cont,
    marks,
    setSelected(on: boolean) {
      const idx = cont.getIndex(panel);
      panel.destroy();
      panel = menuPanel(scene, -w / 2, -h / 2, w, h, on, 0.9);
      cont.remove(panel);
      cont.addAt(panel, idx);
    },
  };
}
