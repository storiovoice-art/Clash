// Leisten zum Filtern nach Kartenart und Level und zum Sortieren nach Manakosten oder Level
// (Kartensammlung und Deck-Bildschirm).
import type Phaser from 'phaser';
import { CARD_FILTERS, LEVEL_FILTERS, type CardFilter, type LevelFilter } from './cardInfo';
import { menuButton, type MenuButton } from './menuUi';
import { playSound } from './sound';
import { W } from './ui';

export interface FilterState {
  filter: CardFilter;
  byCost: boolean;
  levelFilter: LevelFilter;
  byLevel: boolean;
}

export function defaultFilterState(): FilterState {
  return { filter: 'all', byCost: false, levelFilter: 'all', byLevel: false };
}

/** Höhe beider Leisten zusammen. */
export const FILTER_BAR_HEIGHT = 112;

/** Zeile 1: Kartenart + "Nach Mana"; Zeile 2: Level-Bereich + "Nach Level". Meldet jede Änderung. */
export function createFilterBar(scene: Phaser.Scene, y: number, state: FilterState, onChange: (s: FilterState) => void): MenuButton[] {
  const gap = 8;
  const sortW = 150;
  const h = 50;
  const buttons: MenuButton[] = [];
  const kindBtns: MenuButton[] = [];
  const levelBtns: MenuButton[] = [];
  let sortCost!: MenuButton;
  let sortLevel!: MenuButton;
  const paint = () => {
    CARD_FILTERS.forEach(([f], i) => kindBtns[i].setStyle(f === state.filter ? 'primary' : 'secondary'));
    LEVEL_FILTERS.forEach(([f], i) => levelBtns[i].setStyle(f === state.levelFilter ? 'primary' : 'secondary'));
    sortCost.setStyle(state.byCost ? 'primary' : 'secondary');
    sortLevel.setStyle(state.byLevel ? 'primary' : 'secondary');
  };
  const row = <T extends string>(ry: number, items: [T, string, ...unknown[]][], out: MenuButton[], get: () => T, set: (v: T) => void, size: number) => {
    const fw = (W - 48 - sortW - gap * items.length) / items.length;
    items.forEach(([f, label], i) => {
      const b = menuButton(scene, 24 + fw / 2 + i * (fw + gap), ry, fw, h, label, () => {
        if (get() === f) return;
        playSound('click');
        set(f);
        paint();
        onChange(state);
      }, { size });
      out.push(b);
      buttons.push(b);
    });
  };
  row(y, CARD_FILTERS, kindBtns, () => state.filter, (v) => (state.filter = v), 18);
  row(y + 60, LEVEL_FILTERS, levelBtns, () => state.levelFilter, (v) => (state.levelFilter = v), 15);
  sortCost = menuButton(scene, W - 24 - sortW / 2, y, sortW, h, 'Nach Mana', () => {
    playSound('click');
    state.byCost = !state.byCost;
    if (state.byCost) state.byLevel = false;
    paint();
    onChange(state);
  }, { size: 18 });
  sortLevel = menuButton(scene, W - 24 - sortW / 2, y + 60, sortW, h, 'Nach Level', () => {
    playSound('click');
    state.byLevel = !state.byLevel;
    if (state.byLevel) state.byCost = false;
    paint();
    onChange(state);
  }, { size: 18 });
  buttons.push(sortCost, sortLevel);
  paint();
  return buttons;
}
