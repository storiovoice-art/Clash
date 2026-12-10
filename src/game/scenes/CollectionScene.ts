import Phaser from 'phaser';
// Kartensammlung: alle Karten mit ihren Werten (nur ansehen).
import { getConfig } from '../../logic/config';
import { M } from '../art';
import { cardStatRows, cardTypeName } from '../cardInfo';
import { createCardView } from '../cardView';
import { menuPanel, MenuBase, mtxt, ScrollArea } from '../menuUi';
import { H, W } from '../ui';

export class CollectionScene extends MenuBase {
  constructor() {
    super('Collection');
  }

  create(): void {
    this.initMenu();
    const cfg = getConfig();
    const area = new ScrollArea(this, 0, 124, W, H - 124);
    let y = 6;
    const x0 = 30;
    const w = W - 60;
    for (const card of cfg.cards) {
      const items: Phaser.GameObjects.GameObject[] = [];
      const name = mtxt(this, x0 + 170, y + 30, card.name, 28, M.goldLight, { origin: [0, 0.5] });
      const typ = mtxt(this, x0 + 170, y + 64, `${cardTypeName(card)} · ${card.cost} Mana`, 18, M.violetLight, { origin: [0, 0.5] });
      const desc = mtxt(this, x0 + 170, y + 86, card.description, 17, M.text, { origin: [0, 0], wrap: w - 196, align: 'left', bold: false });
      const view = createCardView(this, x0 + 84, y + 96, 128, 148, card);
      let sy = Math.max(y + 204, desc.y + desc.height + 14);
      const rows = cardStatRows(card);
      const statObjs: Phaser.GameObjects.GameObject[] = [];
      rows.forEach(([k, v], i) => {
        const col = i % 2;
        const r = Math.floor(i / 2);
        const sx = x0 + 24 + col * 316;
        const yy = sy + r * 32;
        statObjs.push(mtxt(this, sx, yy, k, 17, M.textDim, { origin: [0, 0.5], bold: false }));
        statObjs.push(mtxt(this, sx + 290, yy, v, 18, M.text, { origin: [1, 0.5] }));
      });
      sy += Math.ceil(rows.length / 2) * 32;
      const h = sy - y + 2;
      const bg = menuPanel(this, x0, y, w, h, false, 0.86);
      items.push(bg, view, name, typ, desc, ...statObjs);
      area.add(items);
      y += h + 16;
    }
    area.setContentHeight(y + 20);

    // Überschrift liegt über dem Scrollbereich
    const top = this.add.graphics();
    top.fillGradientStyle(0x050817, 0x050817, 0x050817, 0x050817, 0.92, 0.92, 0, 0);
    top.fillRect(0, 0, W, 124);
    this.header('Kartensammlung');
    mtxt(this, W / 2, 108, `${cfg.cards.length} Karten`, 16, M.textDim, { bold: false });
  }

  onBack(): void {
    this.go('Menu');
  }
}
