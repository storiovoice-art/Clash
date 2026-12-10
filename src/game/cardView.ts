// Darstellung einer Karte (Hand, Deck-Bildschirm).
import Phaser from 'phaser';
import type { CardDef } from '../logic/types';
import { C, txt } from './ui';
import { badgeColor } from '../logic/progress/levels';

export interface CardView extends Phaser.GameObjects.Container {
  cardId: string;
  setCard(card: CardDef): void;
  setAffordable(on: boolean): void;
  setHighlight(on: boolean): void;
  /** Symbol aus- oder einblenden (z. B. wenn die Figur angezeigt wird). */
  setIconVisible(on: boolean): void;
  /** Level-Abzeichen (null = ausblenden); hero = goldener Stern für Helden */
  setLevel(level: number | null, hero?: boolean): void;
}

function hexToInt(hex: string): number {
  return parseInt(hex.replace('#', ''), 16) || 0x888888;
}

export function createCardView(scene: Phaser.Scene, x: number, y: number, w: number, h: number, card: CardDef, opts: { showName?: boolean } = {}): CardView {
  const cont = scene.add.container(x, y) as CardView;
  const bg = scene.add.graphics();
  const icon = scene.add.image(0, -h * 0.06, `icon_${card.icon}`);
  const iconSize = Math.min(w * 0.82, h * 0.62);
  icon.setDisplaySize(iconSize, iconSize);
  const badge = scene.add.image(-w / 2 + 16, -h / 2 + 16, 'mana_drop').setDisplaySize(Math.max(30, w * 0.26), Math.max(30, w * 0.26));
  const cost = txt(scene, badge.x, badge.y + 3, String(card.cost), Math.max(16, Math.round(w * 0.15)), '#ffffff', { stroke: true });
  const showName = opts.showName ?? true;
  const name = txt(scene, 0, h / 2 - 15, card.name, Math.max(12, Math.min(18, Math.round(w * 0.12))), C.text, { stroke: true });
  name.setVisible(showName);
  if (name.width > w - 8) name.setScale((w - 8) / name.width);
  // Zauber und Gebäude: kleines Symbol oben rechts
  const kind = scene.add.image(w / 2 - 14, -h / 2 + 14, 'badge_spell').setDisplaySize(Math.max(24, w * 0.2), Math.max(24, w * 0.2));
  const setKind = (c: CardDef) => {
    kind.setVisible(c.type !== 'troop');
    if (c.type !== 'troop') kind.setTexture(c.type === 'spell' ? 'badge_spell' : 'badge_building');
  };
  setKind(card);
  cont.add([bg, icon, badge, cost, name, kind]);
  let highlight = false;
  let color = hexToInt(card.color);
  let affordable = true;
  const draw = () => {
    bg.clear();
    bg.fillStyle(0x000000, 0.45);
    bg.fillRoundedRect(-w / 2 + 2, -h / 2 + 5, w, h, 12);
    const base = Phaser.Display.Color.IntegerToColor(color);
    const dark = base.clone().darken(55).color;
    const mid = base.clone().darken(35).color;
    bg.fillStyle(affordable ? dark : 0x2a2730, 1);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
    bg.fillStyle(affordable ? mid : 0x34303a, 1);
    bg.fillRoundedRect(-w / 2 + 5, -h / 2 + 5, w - 10, h * 0.72, 9);
    if (card.type === 'spell') {
      bg.lineStyle(3, 0xf0a030, 0.9);
    } else if (card.type === 'building') {
      bg.lineStyle(3, 0xbfb49a, 0.9);
    } else {
      bg.lineStyle(3, highlight ? 0xffffff : C.gold, highlight ? 1 : 0.75);
    }
    if (highlight) bg.lineStyle(5, 0xffffff, 1);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
  };
  draw();
  cont.cardId = card.id;
  cont.setSize(w, h);
  cont.setCard = (c: CardDef) => {
    cont.cardId = c.id;
    color = hexToInt(c.color);
    icon.setTexture(`icon_${c.icon}`);
    icon.setDisplaySize(iconSize, iconSize);
    cost.setText(String(c.cost));
    setKind(c);
    name.setScale(1);
    name.setText(c.name);
    if (name.width > w - 8) name.setScale((w - 8) / name.width);
    draw();
  };
  cont.setAffordable = (on: boolean) => {
    if (on === affordable) return;
    affordable = on;
    icon.setAlpha(on ? 1 : 0.4);
    if (on) icon.clearTint();
    else icon.setTint(0x888888);
    badge.setAlpha(on ? 1 : 0.5);
    kind.setAlpha(on ? 1 : 0.5);
    draw();
  };
  cont.setIconVisible = (on: boolean) => {
    icon.setVisible(on);
  };
  // Level-Abzeichen unten rechts im Bildbereich (Rahmenfarbe nach Level-Bereich)
  const lvBg = scene.add.graphics().setVisible(false);
  const bs = Math.max(22, Math.round(w * 0.2));
  const lvX = w / 2 - bs / 2 - 6;
  const lvY = -h / 2 + h * 0.72 - bs / 2 + 2;
  const lvText = txt(scene, lvX, lvY + 1, '', Math.round(bs * 0.62), '#ffffff', { stroke: true }).setVisible(false);
  const heroStar = scene.add.image(-w / 2 + bs / 2 + 6, lvY, 'ui_heroStar').setDisplaySize(bs, bs).setVisible(false);
  cont.add([lvBg, lvText, heroStar]);
  cont.setLevel = (level: number | null, hero = false) => {
    heroStar.setVisible(hero && scene.textures.exists('ui_heroStar'));
    if (level === null) {
      lvBg.setVisible(false);
      lvText.setVisible(false);
      return;
    }
    const col = parseInt(badgeColor(level).slice(1), 16);
    lvBg.clear().setVisible(true);
    lvBg.fillStyle(0x0b0d1c, 0.92);
    lvBg.fillRoundedRect(lvX - bs / 2, lvY - bs / 2, bs, bs, 6);
    lvBg.lineStyle(3, col, 1);
    lvBg.strokeRoundedRect(lvX - bs / 2, lvY - bs / 2, bs, bs, 6);
    lvText.setVisible(true).setText(String(level)).setColor(level >= 10 ? '#ffd877' : '#ffffff');
  };
  cont.setHighlight = (on: boolean) => {
    if (on === highlight) return;
    highlight = on;
    draw();
  };
  return cont;
}
