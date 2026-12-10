import Phaser from 'phaser';
import { getConfig } from '../../logic/config';
import type { CardDef } from '../../logic/types';
import { createCardView, type CardView } from '../cardView';
import { loadSave, saveDeck } from '../storage';
import { BaseScene, button, C, panel, txt, W, type Button } from '../ui';
import { playSound } from '../sound';

const TARGET_TEXT: Record<string, string> = {
  ground: 'Boden & Gebäude',
  all: 'Boden, Luft & Gebäude',
  buildings: 'Nur Gebäude/Türme',
};

export class DeckScene extends BaseScene {
  private deck: string[] = [];
  private selected: string | null = null;
  private deckViews: CardView[] = [];
  private emptySlots: Phaser.GameObjects.Graphics | null = null;
  private collViews: CardView[] = [];
  private details!: Phaser.GameObjects.Container;
  private title!: Phaser.GameObjects.Text;
  private saveBtn!: Button;
  private toggleBtn!: Button;
  private info!: Phaser.GameObjects.Text;
  private dirty = false;

  constructor() {
    super('Deck');
  }

  create(): void {
    this.setupCamera();
    this.drawBackdrop();
    const cfg = getConfig();
    this.deck = [...loadSave().deck];
    this.selected = null;
    this.dirty = false;
    this.deckViews = [];
    this.collViews = [];

    txt(this, W / 2, 44, 'Deck bauen', 40, C.textGold, { title: true, stroke: true });
    this.title = txt(this, W / 2, 92, '', 22, C.text);

    // Deck-Slots: 2 Reihen à 4
    this.emptySlots = this.add.graphics();
    const cw = 150;
    const ch = 166;
    for (let i = 0; i < 8; i++) {
      const x = 42 + (i % 4) * (cw + 12) + cw / 2;
      const y = 120 + Math.floor(i / 4) * (ch + 10) + ch / 2;
      this.emptySlots.lineStyle(2, C.border, 1);
      this.emptySlots.strokeRoundedRect(x - cw / 2, y - ch / 2, cw, ch, 12);
    }

    // Sammlung
    txt(this, W / 2, 486, 'Sammlung – tippe eine Karte an', 22, C.textDim);
    const cards = cfg.cards;
    const cols = 5;
    const gw = 124;
    const gh = 138;
    cards.forEach((card, i) => {
      const x = 34 + (i % cols) * (gw + 8) + gw / 2;
      const y = 516 + Math.floor(i / cols) * (gh + 10) + gh / 2;
      const v = createCardView(this, x, y, gw, gh, card);
      v.setInteractive(new Phaser.Geom.Rectangle(-gw / 2, -gh / 2, gw, gh), Phaser.Geom.Rectangle.Contains);
      v.on('pointerup', () => this.select(card.id));
      this.collViews.push(v);
    });

    // Details
    const dy = 516 + Math.ceil(cards.length / cols) * (gh + 10) + 6;
    panel(this, 24, dy, W - 48, 1140 - dy, C.panel, 16);
    this.details = this.add.container(0, dy);
    this.info = txt(this, W / 2, dy + (1140 - dy) / 2, 'Wähle eine Karte, um ihre Werte zu sehen.', 22, C.textDim, { bold: false });

    this.toggleBtn = button(this, W - 150, dy + 44, 220, 60, '', () => this.toggleSelected(), { size: 22 });
    this.toggleBtn.setVisible(false);

    button(this, 130, 1206, 200, 70, 'Zurück', () => this.onBack(), { size: 26 });
    button(this, W / 2, 1206, 200, 70, 'Standard', () => {
      this.deck = [...cfg.balance.defaultDeck];
      this.dirty = true;
      this.refresh();
    }, { size: 24 });
    this.saveBtn = button(this, W - 130, 1206, 200, 70, 'Speichern', () => this.save(), { color: 0x2f6a3a, size: 26 });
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
      v.setInteractive(new Phaser.Geom.Rectangle(-cw / 2, -ch / 2, cw, ch), Phaser.Geom.Rectangle.Contains);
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
    this.title.setColor(n === 8 ? C.text : '#ff9a7a');
    this.saveBtn.setEnabled(n === 8 && this.dirty);
    if (this.selected) {
      const inDeck = this.deck.includes(this.selected);
      this.toggleBtn.setVisible(true);
      this.toggleBtn.setLabel(inDeck ? 'Aus Deck entfernen' : 'Ins Deck nehmen');
      this.toggleBtn.setColor(inDeck ? 0x6a2420 : 0x2f6a3a);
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
      const t = txt(this, W / 2, 1140, 'Deck gespeichert!', 26, '#7fe08a', { stroke: true });
      this.tweens.add({ targets: t, alpha: 0, y: 1110, duration: 1400, onComplete: () => t.destroy() });
    }
  }

  private showDetails(card: CardDef): void {
    const cfg = getConfig();
    this.info.setVisible(false);
    this.details.removeAll(true);
    const add = (o: Phaser.GameObjects.GameObject) => this.details.add(o);
    add(txt(this, 48, 34, card.name, 30, C.textGold, { origin: [0, 0.5], stroke: true }));
    const typ = card.type === 'spell' ? 'Zauber' : card.type === 'building' ? 'Gebäude' : 'Truppe';
    add(txt(this, 48, 70, `${typ} · ${card.cost} Mana`, 20, C.textDim, { origin: [0, 0.5] }));
    add(txt(this, 48, 100, card.description, 18, C.text, { origin: [0, 0], wrap: W - 110, align: 'left', bold: false }));
    const rows: [string, string][] = [];
    if (card.type === 'spell' && card.spell) {
      rows.push(['Schaden', String(card.spell.damage)]);
      rows.push(['Radius', `${card.spell.radius} Felder`]);
      rows.push(['Turmschaden', `${Math.round(card.spell.towerDamageFactor * 100)} %`]);
      rows.push(['Verzögerung', `${card.spell.delay} s`]);
    } else if (card.unit) {
      const u = cfg.units[card.unit];
      rows.push(['Anzahl', String(card.count ?? 1)]);
      rows.push(['Leben', String(u.hp)]);
      rows.push(['Schaden', String(u.damage) + (u.splashRadius > 0 ? ' (Fläche)' : '')]);
      rows.push(['Angriffstempo', `${u.attackSpeed} s`]);
      rows.push(['Reichweite', u.range < 1 ? 'Nahkampf' : `${u.range} Felder`]);
      rows.push(['Lauftempo', u.building ? '–' : u.speed >= 1.2 ? 'Schnell' : u.speed >= 0.85 ? 'Mittel' : 'Langsam']);
      rows.push(['Ziele', TARGET_TEXT[u.targets]]);
      rows.push(['Bewegung', u.building ? `Gebäude (${u.lifetime ?? '∞'} s)` : u.flying ? 'Fliegend' : 'Boden']);
    }
    rows.forEach(([k, v], i) => {
      const col = i % 2;
      const r = Math.floor(i / 2);
      const x = 48 + col * 320;
      const y = 172 + r * 34;
      add(txt(this, x, y, k, 18, C.textDim, { origin: [0, 0.5], bold: false }));
      add(txt(this, x + 290, y, v, 19, C.text, { origin: [1, 0.5] }));
    });
  }

  onBack(): void {
    this.scene.start('Menu');
  }
}
