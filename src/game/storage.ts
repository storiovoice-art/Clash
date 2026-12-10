// Lokales Speichern: Deck, Einstellungen, Statistiken und Highscore.
import { getConfig } from '../logic/config';
import type { Difficulty } from '../logic/types';

export interface SaveData {
  version: 1;
  deck: string[];
  settings: { sound: boolean; vibration: boolean; difficulty: Difficulty };
  stats: { wins: number; losses: number; draws: number; survivalBest: number; games: number };
}

const KEY = 'knochenkrone.save.v1';

export function defaultSave(): SaveData {
  const cfg = getConfig();
  return {
    version: 1,
    deck: [...cfg.balance.defaultDeck],
    settings: { sound: true, vibration: true, difficulty: 'medium' },
    stats: { wins: 0, losses: 0, draws: 0, survivalBest: 0, games: 0 },
  };
}

function isValidDeck(deck: unknown): deck is string[] {
  const cfg = getConfig();
  return (
    Array.isArray(deck) &&
    deck.length === cfg.balance.match.deckSize &&
    new Set(deck).size === deck.length &&
    deck.every((id) => typeof id === 'string' && !!cfg.cardById[id])
  );
}

let current: SaveData | null = null;

export function loadSave(): SaveData {
  if (current) return current;
  const def = defaultSave();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SaveData>;
      current = {
        version: 1,
        deck: isValidDeck(p.deck) ? p.deck : def.deck,
        settings: { ...def.settings, ...(p.settings ?? {}) },
        stats: { ...def.stats, ...(p.stats ?? {}) },
      };
      if (!['easy', 'medium', 'hard'].includes(current.settings.difficulty)) current.settings.difficulty = 'medium';
      return current;
    }
  } catch {
    // kaputter Speicherstand -> Standardwerte
  }
  current = def;
  return current;
}

export function persist(): void {
  if (!current) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Speicher voll oder gesperrt – ignorieren
  }
}

export function saveDeck(deck: string[]): boolean {
  if (!isValidDeck(deck)) return false;
  loadSave().deck = [...deck];
  persist();
  return true;
}

export function resetProgress(): void {
  current = defaultSave();
  persist();
}
