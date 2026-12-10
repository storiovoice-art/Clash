import Phaser from 'phaser';
import { getConfig } from '../../logic/config';
import type { CardDef } from '../../logic/types';
import { M } from '../art';
import { createFilterBar, defaultFilterState, type FilterState } from '../cardFilterBar';
import { coinChip } from '../coinUi';
import { progression } from '../progressStorage';
import { cardStatRows, cardTypeName, filterCards } from '../cardInfo';
import { createCardView, type CardView } from '../cardView';
import { flash, menuButton, menuPanel, MenuBase, mtxt, ScrollArea, type MenuButton } from '../menuUi';
import { loadSave, saveDeck } from '../storage';
import { RENDER_SCALE, W } from '../ui';
import { playSound } from '../sound';

export class DeckScene extends MenuBase {
  private deck: string[] = [];
  private selected: string | null = null;
  private deckViews: CardView[] = [];
  private emptySlots: Phaser.GameObjects.Graphics | null = null;
  private collViews: CardView[] = [];
  private details!: Phaser.GameObjects.Container;
  private title!: Phaser.GameObjects.Text;
  private saveBtn!: MenuButton;
  private toggleBtn!: MenuButton;
  private info!: Phaser.GameObjects.Text;
  private dirty = false;
  private area!: ScrollArea;
  private filter: FilterState = defaultFilterState();

  /** Sammlung: Scrollbereich und Raster */
  private static readonly GRID_Y = 588;
  private static readonly GRID_H = 300;
  private static readonly COLS = 6;
  private static readonly GW = 104;
  private static readonly GH = 120;

  constructor() {
    super('Deck');
  }

  create(): void {
    this.initMenu();
    const cfg = getConfig();
    this.deck = [...loadSave().deck];
    this.selected = null;
    this.dirty = false;
    this.deckViews = [];
    this.collViews = [];

    this.header('Deck bauen', 46);
    coinChip(this, W - 18, 46, 46);
    this.title = mtxt(this, W / 2, 100, '', 21, M.text);

    // Deck-Slots: 2 Reihen à 4
    const cw = 150;
    const ch = 166;
    menuPanel(this, 30, 116, W - 60, 2 * ch + 22, true, 0.6);
    this.emptySlots = this.add.graphics();
    for (let i = 0; i < 8; i++) {
      const x = 42 + (i % 4) * (cw + 12) + cw / 2;
      const y = 120 + Math.floor(i / 4) * (ch + 10) + ch / 2;
      this.emptySlots.fillStyle(0x0a0d26, 0.55);
      this.emptySlots.fillRoundedRect(x - cw / 2, y - ch / 2, cw, ch, 12);
      this.emptySlots.lineStyle(2, 0x7d6cd8, 0.6);
      this.emptySlots.strokeRoundedRect(x - cw / 2, y - ch / 2, cw, ch, 12);
    }

    // Sammlung: alle Karten in einem Scrollbereich, mit Filter und Sortierung
    const { GRID_Y, GRID_H, GW, GH } = DeckScene;
    menuPanel(this, 14, GRID_Y - 4, W - 28, GRID_H + 8, false, 0.6);
    this.area = new ScrollArea(this, 0, GRID_Y, W, GRID_H);
    for (const card of cfg.cards) {
      const v = createCardView(this, 0, 0, GW, GH, card);
      v.setLevel(progression().level(card.id), progression().isHero(card.id));
      v.setInteractive(new Phaser.Geom.Rectangle(0, 0, GW, GH), Phaser.Geom.Rectangle.Contains);
      v.on('pointerup', (p: Phaser.Input.Pointer) => {
        // nicht beim Wischen und nicht außerhalb des sichtbaren Bereichs
        if (Phaser.Math.Distance.Between(p.downX, p.downY, p.upX, p.upY) > 14 * RENDER_SCALE) return;
        if (!this.area.contains(this.cameras.main.getWorldPoint(p.x, p.y).y)) return;
        this.select(card.id);
      });
      this.area.add(v);
      this.collViews.push(v);
    }
    this.layoutGrid();
    createFilterBar(this, 496, this.filter, () => this.layoutGrid());

    // Details
    const dy = GRID_Y + GRID_H + 10;
    menuPanel(this, 24, dy, W - 48, 1150 - dy, false, 0.88);
    this.details = this.add.container(0, dy);
    this.info = mtxt(this, W / 2, dy + (1150 - dy) / 2, 'Wähle eine Karte, um ihre Werte zu sehen.', 21, M.textDim, { bold: false });

    this.toggleBtn = menuButton(this, W - 150, dy + 44, 230, 62, '', () => this.toggleSelected(), { size: 21 });
    this.toggleBtn.setVisible(false);

    menuButton(this, 190, 1206, 300, 78, 'Standard', () => {
      this.deck = [...cfg.balance.defaultDeck];
      this.dirty = true;
      this.refresh();
    }, { size: 26 });
    this.saveBtn = menuButton(this, W - 190, 1206, 300, 78, 'Speichern', () => this.save(), { style: 'primary', size: 28 });
    this.refresh();
  }

  /** Raster der Sammlung nach Filter und Sortierung anordnen. */
  private layoutGrid(): void {
    const { COLS, GW, GH } = DeckScene;
    const prog = progression();
    const shown = filterCards(getConfig().cards, this.filter.filter, this.filter.byCost, {
      levelOf: (id) => prog.level(id),
      levelFilter: this.filter.levelFilter,
      byLevel: this.filter.byLevel,
    });
    const pos = new Map(shown.map((c, i) => [c.id, i]));
    const x0 = (W - (COLS * GW + (COLS - 1) * 8)) / 2;
    for (const v of this.collViews) {
      const i = pos.get(v.cardId);
      v.setVisible(i !== undefined);
      if (i === undefined) continue;
      v.setPosition(x0 + (i % COLS) * (GW + 8) + GW / 2, 8 + Math.floor(i / COLS) * (GH + 10) + GH / 2);
    }
    this.area.setContentHeight(8 + Math.ceil(shown.length / COLS) * (GH + 10) + 4);
    this.area.scrollToTop();
  }

  private refresh(): void {
    const cfg = getConfig();
    for (const v of this.deckViews) v.destroy();
    this.deckViews = [];
    const cw = 150;
    const ch = 166;
    this.deck.forEach((id, i) => {
      const x = 42 + (i % 4) * (cw + 12) + cw / 2;
      const y = 120 + Math.floor(i / 4) * (ch + 10) + ch / 2;
      const v = createCardView(this, x, y, cw, ch, cfg.cardById[id]);
      v.setLevel(progression().level(id), progression().isHero(id));
      v.setInteractive(new Phaser.Geom.Rectangle(0, 0, cw, ch), Phaser.Geom.Rectangle.Contains);
      v.on('pointerup', () => this.select(id));
      v.setHighlight(id === this.selected);
      this.deckViews.push(v);
    });
    for (const v of this.collViews) {
      const inDeck = this.deck.includes(v.cardId);
      v.setAffordable(!inDeck);
      v.setHighlight(v.cardId === this.selected);
    }
    const n = this.deck.length;
    const avg = n ? this.deck.reduce((s, id) => s + cfg.cardById[id].cost, 0) / n : 0;
    this.title.setText(`Dein Deck: ${n}/8 Karten · Ø Mana ${avg.toFixed(1)}`);
    this.title.setColor(n === 8 ? M.text : '#ff9a7a');
    this.saveBtn.setEnabled(n === 8 && this.dirty);
    if (this.selected) {
      const inDeck = this.deck.includes(this.selected);
      this.toggleBtn.setVisible(true);
      this.toggleBtn.setLabel(inDeck ? 'Aus Deck entfernen' : 'Ins Deck nehmen');
      this.toggleBtn.setStyle(inDeck ? 'danger' : 'primary');
      this.toggleBtn.setEnabled(inDeck || n < 8);
    }
  }

  private select(id: string): void {
    playSound('click');
    this.selected = id;
    this.showDetails(getConfig().cardById[id]);
    this.refresh();
  }

  private toggleSelected(): void {
    if (!this.selected) return;
    const i = this.deck.indexOf(this.selected);
    if (i >= 0) this.deck.splice(i, 1);
    else if (this.deck.length < 8) this.deck.push(this.selected);
    this.dirty = true;
    this.refresh();
  }

  private save(): void {
    if (saveDeck(this.deck)) {
      this.dirty = false;
      this.refresh();
      flash(this, W / 2, 1136, 'Deck gespeichert!');
    }
  }

  private showDetails(card: CardDef): void {
    this.info.setVisible(false);
    this.details.removeAll(true);
    const add = (o: Phaser.GameObjects.GameObject) => this.details.add(o);
    add(mtxt(this, 48, 30, card.name, 28, M.goldLight, { origin: [0, 0.5] }));
    const lv = progression().level(card.id);
    const hero = progression().isHero(card.id) ? ' · Held' : '';
    add(mtxt(this, 48, 62, `${cardTypeName(card)} · ${card.cost} Mana · Level ${lv}${hero}`, 18, M.violetLight, { origin: [0, 0.5] }));
    const desc = mtxt(this, 48, 82, card.description, 16, M.text, { origin: [0, 0], wrap: W - 110, align: 'left', bold: false });
    add(desc);
    const rows = cardStatRows(card, lv);
    const sy = Math.max(150, 82 + desc.height + 18);
    rows.forEach(([k, v], i) => {
      const col = i % 2;
      const r = Math.floor(i / 2);
      const x = 48 + col * 320;
      const y = sy + r * 26;
      add(mtxt(this, x, y, k, 16, M.textDim, { origin: [0, 0.5], bold: false }));
      add(mtxt(this, x + 290, y, v, 17, M.text, { origin: [1, 0.5] }));
    });
  }

  onBack(): void {
    this.go('Menu');
  }
}
