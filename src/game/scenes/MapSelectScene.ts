// Map-Auswahl eines normalen Modus: "Zufällig" oder eine feste Map (Raster mit Vorschau, Namen und Bilanz).
import { getConfig } from '../../logic/config';
import { allMaps } from '../../logic/maps/mapPrefs';
import type { ModeId } from '../../logic/types';
import { M } from '../art';
import { mapPrefs } from '../mapStorage';
import { mapTile } from '../mapUi';
import { MenuBase, mtxt, pressable } from '../menuUi';
import { W } from '../ui';

export class MapSelectScene extends MenuBase {
  private mode: ModeId = 'duel';
  private returnData: object = {};

  constructor() {
    super('MapSelect');
  }

  create(data: { mode?: ModeId; returnData?: object }): void {
    this.initMenu();
    this.mode = data.mode ?? 'duel';
    this.returnData = data.returnData ?? {};
    const prefs = mapPrefs();
    this.header('Map wählen');
    mtxt(this, W / 2, 122, getConfig().balance.modes[this.mode].name, 20, M.violetLight);
    const current = prefs.choice(this.mode);
    const items: (number | null)[] = [null, ...allMaps()];
    const cols = 2;
    const gap = 10;
    const w = (W - 40 - gap) / cols;
    const h = 166;
    const top = 146;
    items.forEach((n, i) => {
      const cx = 20 + w / 2 + (i % cols) * (w + gap);
      const cy = top + h / 2 + Math.floor(i / cols) * (h + gap);
      const sel = n === null ? current === 'random' : current === n;
      const tile = mapTile(this, cx, cy, w, h, n, n === null ? undefined : prefs.stat(n), sel);
      if (sel) tile.marks.add(mtxt(this, w / 2 - 16, -h / 2 + 22, '✔', 24, M.goldLight, { origin: [1, 0.5] }));
      pressable(this, tile.cont, w, h, () => {
        prefs.setChoice(this.mode, n === null ? 'random' : n);
        this.onBack();
      }, () => true);
    });
  }

  onBack(): void {
    this.go('Mode', this.returnData);
  }
}
