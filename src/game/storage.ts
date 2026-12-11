// Lokales Speichern: Deck, Einstellungen, Statistiken und Highscore.
import { getConfig } from '../logic/config';
import type { Difficulty } from '../logic/types';

export type ControlMode = 'both' | 'drag' | 'tap';
export type HpBarMode = 'always' | 'damaged';
export type EffectsQuality = 'low' | 'medium' | 'high';

export interface Settings {
  /** Alt (Version 0.1): Ton an/aus. Wird weiter mitgeschrieben = Effekt-Lautstärke > 0. */
  sound: boolean;
  vibration: boolean;
  difficulty: Difficulty;
  /** 0..1 – es gab bisher keine Musik, deshalb Standard 0 (aus). */
  musicVolume: number;
  /** 0..1 – Lautstärke der Soundeffekte. */
  sfxVolume: number;
  controls: ControlMode;
  hpBars: HpBarMode;
  damageNumbers: boolean;
  keepScreenOn: boolean;
  effects: EffectsQuality;
  showFps: boolean;
  /** Kleine Anzeige mit Zustand des Audio-Kontexts, Stimmen, Spitzen und Aussetzern */
  audioDiagnostics: boolean;
  /** Startsound beim Kaltstart */
  startSound: boolean;
  /** Angriffsgeräusche: alle, reduziert (halbe Stimmenzahl, nur Hauptklang) oder aus */
  attackSounds: AttackSounds;
}

export type AttackSounds = 'all' | 'reduced' | 'off';

export interface SaveData {
  version: 1;
  deck: string[];
  settings: Settings;
  stats: { wins: number; losses: number; draws: number; survivalBest: number; games: number };
}

const KEY = 'knochenkrone.save.v1';

export function defaultSave(): SaveData {
  const cfg = getConfig();
  return {
    version: 1,
    deck: [...cfg.balance.defaultDeck],
    settings: defaultSettings(),
    stats: { wins: 0, losses: 0, draws: 0, survivalBest: 0, games: 0 },
  };
}

/** Standardwerte = Verhalten der Version 0.1. */
export function defaultSettings(): Settings {
  return {
    sound: true,
    vibration: true,
    difficulty: 'medium',
    musicVolume: 0,
    sfxVolume: 1,
    controls: 'both',
    hpBars: 'always',
    damageNumbers: false,
    keepScreenOn: true,
    effects: 'high',
    showFps: false,
    audioDiagnostics: false,
    startSound: true,
    attackSounds: 'all',
  };
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback;
}

function num01(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

/** Liest Einstellungen aus alten oder neuen Speicherständen und füllt Fehlendes mit Standardwerten. */
export function normalizeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const sound = bool(r.sound, d.sound);
  const s: Settings = {
    sound,
    vibration: bool(r.vibration, d.vibration),
    difficulty: oneOf(r.difficulty, ['easy', 'medium', 'hard'] as const, d.difficulty),
    musicVolume: num01(r.musicVolume, d.musicVolume),
    // Alter Speicherstand mit "Ton aus" -> Effekt-Lautstärke 0
    sfxVolume: num01(r.sfxVolume, sound ? d.sfxVolume : 0),
    controls: oneOf(r.controls, ['both', 'drag', 'tap'] as const, d.controls),
    hpBars: oneOf(r.hpBars, ['always', 'damaged'] as const, d.hpBars),
    damageNumbers: bool(r.damageNumbers, d.damageNumbers),
    keepScreenOn: bool(r.keepScreenOn, d.keepScreenOn),
    effects: oneOf(r.effects, ['low', 'medium', 'high'] as const, d.effects),
    showFps: bool(r.showFps, d.showFps),
    audioDiagnostics: bool(r.audioDiagnostics, d.audioDiagnostics),
    startSound: bool(r.startSound, d.startSound),
    attackSounds: oneOf(r.attackSounds, ['all', 'reduced', 'off'] as const, d.attackSounds),
  };
  s.sound = s.sfxVolume > 0;
  return s;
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
        settings: normalizeSettings(p.settings),
        stats: { ...def.stats, ...(p.stats ?? {}) },
      };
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
  current.settings.sound = current.settings.sfxVolume > 0;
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

/** Setzt nur die Statistiken (Siege, Niederlagen, Rekord …) zurück. */
export function resetStats(): void {
  loadSave().stats = { ...defaultSave().stats };
  persist();
}
