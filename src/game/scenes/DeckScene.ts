import Phaser from 'phaser';
import { getConfig } from '../../logic/config';
import type { CardDef } from '../../logic/types';
import { M } from '../art';
import { cardStatRows, cardTypeName } from '../cardInfo';
import { createCardView, type CardView } from '../cardView';
import { flash, menuButton, menuPanel, MenuBase, mtxt, type MenuButton } from '../menuUi';
import { loadSave, saveDeck } from '../storage';
import { W } from '../ui';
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

    // Sammlung
    mtxt(this, W / 2, 490, 'Sammlung – tippe eine Karte an', 20, M.textDim);
    const cards = cfg.cards;
    const cols = 5;
    const gw = 124;
    const gh = 138;
    cards.forEach((card, i) => {
      const x = 34 + (i % cols) * (gw + 8) + gw / 2;
      const y = 516 + Math.floor(i / cols) * (gh + 10) + gh / 2;
      const v = createCardView(this, x, y, gw, gh, card);
      v.setInteractive(new Phaser.Geom.Rectangle(0, 0, gw, gh), Phaser.Geom.Rectangle.Contains);
      v.on('pointerup', () => this.select(card.id));
      this.collViews.push(v);
    });

    // Details
    const dy = 516 + Math.ceil(cards.length / cols) * (gh + 10) + 6;
    menuPanel(this, 24, dy, W - 48, 1140 - dy, false, 0.88);
    this.details = this.add.container(0, dy);
    this.info = mtxt(this, W / 2, dy + (1140 - dy) / 2, 'Wähle eine Karte, um ihre Werte zu sehen.', 21, M.textDim, { bold: false });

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
    add(mtxt(this, 48, 34, card.name, 30, M.goldLight, { origin: [0, 0.5] }));
    add(mtxt(this, 48, 70, `${cardTypeName(card)} · ${card.cost} Mana`, 19, M.violetLight, { origin: [0, 0.5] }));
    add(mtxt(this, 48, 100, card.description, 18, M.text, { origin: [0, 0], wrap: W - 110, align: 'left', bold: false }));
    const rows = cardStatRows(card);
    rows.forEach(([k, v], i) => {
      const col = i % 2;
      const r = Math.floor(i / 2);
      const x = 48 + col * 320;
      const y = 172 + r * 34;
      add(mtxt(this, x, y, k, 18, M.textDim, { origin: [0, 0.5], bold: false }));
      add(mtxt(this, x + 290, y, v, 19, M.text, { origin: [1, 0.5] }));
    });
  }

  onBack(): void {
    this.go('Menu');
  }
}
