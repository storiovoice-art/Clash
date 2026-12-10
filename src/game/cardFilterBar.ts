// Leiste zum Filtern nach Kartenart und Sortieren nach Manakosten (Kartensammlung und Deck-Bildschirm).
import type Phaser from 'phaser';
import { CARD_FILTERS, type CardFilter } from './cardInfo';
import { menuButton, type MenuButton } from './menuUi';
import { playSound } from './sound';
import { W } from './ui';

export interface FilterState {
  filter: CardFilter;
  byCost: boolean;
}

/** Vier Filter-Knöpfe und ein Sortier-Knopf in einer Reihe; meldet jede Änderung. */
export function createFilterBar(scene: Phaser.Scene, y: number, state: FilterState, onChange: (s: FilterState) => void): MenuButton[] {
  const gap = 8;
  const sortW = 150;
  const fw = (W - 48 - sortW - gap * CARD_FILTERS.length) / CARD_FILTERS.length;
  const h = 50;
  const buttons: MenuButton[] = [];
  const paint = () => {
    CARD_FILTERS.forEach(([f], i) => buttons[i].setStyle(f === state.filter ? 'primary' : 'secondary'));
    const sort = buttons[CARD_FILTERS.length];
    sort.setStyle(state.byCost ? 'primary' : 'secondary');
  };
  CARD_FILTERS.forEach(([f, label], i) => {
    const b = menuButton(scene, 24 + fw / 2 + i * (fw + gap), y, fw, h, label, () => {
      if (state.filter === f) return;
      playSound('click');
      state.filter = f;
      paint();
      onChange(state);
    }, { size: 18 });
    buttons.push(b);
  });
  const sort = menuButton(scene, W - 24 - sortW / 2, y, sortW, h, 'Nach Mana', () => {
    playSound('click');
    state.byCost = !state.byCost;
    paint();
    onChange(state);
  }, { size: 18 });
  buttons.push(sort);
  paint();
  return buttons;
}
