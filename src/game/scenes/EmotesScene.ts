// Emotes: oben die 8 Slots (im Match-Panel sichtbar), darunter alle Emotes als Raster mit Vorschau-Animation.
// Antippen eines Slots und dann eines Emotes rüstet es aus; ist es schon ausgerüstet, tauschen die Slots.
import Phaser from 'phaser';
import { getChatConfig } from '../../logic/chat/chatConfig';
import { equipEmote } from '../../logic/chat/emoteSlots';
import { M, buttonTexture } from '../art';
import { emoteSlots, setEmoteSlots } from '../chatStorage';
import { bakeEmote, emoteFrameName, emoteTextureKey, variantFor } from '../emotes/emoteBake';
import { EMOTES } from '../emotes/index';
import { menuPanel, MenuBase, mtxt, pressable, ScrollArea } from '../menuUi';
import { loadSave } from '../storage';
import { H, W } from '../ui';

const SLOT = 132;
const SLOT_COLS = 4;
const SLOT_TOP = 186;
const CELL = 128;
const COLS = 5;
const GRID_TOP = SLOT_TOP + 2 * SLOT + 58;

interface Cell {
  id: string;
  bg: Phaser.GameObjects.Image;
  badge: Phaser.GameObjects.Text;
}

export class EmotesScene extends MenuBase {
  private slots: string[] = [];
  private selected = 0;
  private slotViews: { bg: Phaser.GameObjects.Image; sprite: Phaser.GameObjects.Sprite; label: Phaser.GameObjects.Text }[] = [];
  private cells: Cell[] = [];
  private animate = true;
  private variant: ReturnType<typeof variantFor> = 'full';

  constructor() {
    super('Emotes');
  }

  create(): void {
    this.initMenu();
    this.header('Emotes');
    const cfg = getChatConfig();
    const fx = loadSave().settings.effects;
    this.animate = fx !== 'low';
    this.variant = variantFor(fx);
    for (const e of cfg.emotes) if (EMOTES[e.id]) bakeEmote(this, EMOTES[e.id], 0, this.variant);
    this.slots = emoteSlots();
    this.selected = 0;
    this.slotViews = [];
    this.cells = [];

    // ---- Slots
    mtxt(this, W / 2, 132, `Ausgerüstet (${cfg.emoteSlots} Slots im Match)`, 22, M.violetLight);
    const sx0 = (W - SLOT_COLS * SLOT) / 2;
    menuPanel(this, sx0 - 14, SLOT_TOP - 12, SLOT_COLS * SLOT + 28, Math.ceil(cfg.emoteSlots / SLOT_COLS) * SLOT + 24, true, 0.86);
    for (let i = 0; i < cfg.emoteSlots; i++) {
      const x = sx0 + (i % SLOT_COLS) * SLOT + SLOT / 2;
      const y = SLOT_TOP + Math.floor(i / SLOT_COLS) * SLOT + SLOT / 2;
      const c = this.add.container(x, y);
      const bg = this.add.image(0, 2, buttonTexture(this, 'secondary', SLOT - 12, SLOT - 12)).setDisplaySize(SLOT - 4, SLOT - 2);
      const sprite = this.add.sprite(0, -8, '__DEFAULT').setDisplaySize(SLOT - 40, SLOT - 40);
      const label = mtxt(this, 0, SLOT / 2 - 22, String(i + 1), 16, M.textDim);
      c.add([bg, sprite, label]);
      pressable(this, c, SLOT - 12, SLOT - 12, () => this.selectSlot(i), () => true);
      this.slotViews.push({ bg, sprite, label });
    }

    // ---- Alle Emotes
    mtxt(this, W / 2, GRID_TOP - 26, 'Tippe auf einen Slot und dann auf ein Emote', 18, M.textDim, { bold: false });
    const area = new ScrollArea(this, 0, GRID_TOP, W, H - GRID_TOP);
    const gx0 = (W - COLS * CELL) / 2;
    cfg.emotes.forEach((e, i) => {
      const x = gx0 + (i % COLS) * CELL + CELL / 2;
      const y = 8 + Math.floor(i / COLS) * CELL + CELL / 2;
      const c = this.add.container(x, y);
      const bg = this.add.image(0, 2, buttonTexture(this, 'secondary', CELL - 12, CELL - 12)).setDisplaySize(CELL - 4, CELL - 2);
      const sprite = this.add.sprite(0, -10, emoteTextureKey(e.id, 0, this.variant), emoteFrameName(0)).setDisplaySize(CELL - 46, CELL - 46);
      if (this.animate) sprite.play({ key: emoteTextureKey(e.id, 0, this.variant), startFrame: i % getChatConfig().emoteFrames });
      const name = mtxt(this, 0, CELL / 2 - 24, e.label, 13, M.text, { wrap: CELL - 16, bold: false });
      const badge = mtxt(this, CELL / 2 - 22, -CELL / 2 + 20, '', 18, M.goldLight);
      c.add([bg, sprite, name, badge]);
      pressable(this, c, CELL - 12, CELL - 12, () => this.equip(e.id), () => area.enabled);
      area.add(c);
      this.cells.push({ id: e.id, bg, badge });
    });
    area.setContentHeight(Math.ceil(cfg.emotes.length / COLS) * CELL + 24);
    this.refresh();
  }

  private selectSlot(i: number): void {
    this.selected = i;
    this.refresh();
  }

  private equip(id: string): void {
    this.slots = equipEmote(this.slots, this.selected, id);
    setEmoteSlots(this.slots);
    // Nächster Slot ist gleich bereit (schnelles Ausrüsten mehrerer Emotes)
    this.selected = (this.selected + 1) % this.slots.length;
    this.refresh();
  }

  private refresh(): void {
    this.slotViews.forEach((v, i) => {
      const id = this.slots[i];
      const key = emoteTextureKey(id, 0, this.variant);
      v.sprite.setTexture(key, emoteFrameName(0)).setDisplaySize(SLOT - 40, SLOT - 40);
      if (this.animate) v.sprite.play(key, true);
      v.bg.setTexture(buttonTexture(this, i === this.selected ? 'primary' : 'secondary', SLOT - 12, SLOT - 12));
      v.label.setColor(i === this.selected ? M.goldLight : M.textDim);
    });
    for (const c of this.cells) {
      const slot = this.slots.indexOf(c.id);
      c.badge.setText(slot >= 0 ? String(slot + 1) : '');
      c.bg.setTexture(buttonTexture(this, slot >= 0 ? 'ghost' : 'secondary', CELL - 12, CELL - 12));
    }
  }

  onBack(): void {
    this.go('Menu');
  }
}
