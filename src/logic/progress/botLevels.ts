// Kartenlevel und Helden der Bots (damit Upgrades nötig bleiben). Eigener Zufall, unabhängig vom Match.
import type { Rng } from '../rng';
import type { Difficulty, ModeId } from '../types';
import type { CardLevels } from './levels';
import { clampLevel } from './levels';
import { getProgressionConfig, heroDef, type ProgressionConfig } from './progressionConfig';

export type BotLevelSpec =
  | { kind: 'arena'; botArena: number; prestige?: number }
  | { kind: 'difficulty'; difficulty: Difficulty }
  | { kind: 'fixed'; level: number }
  | { kind: 'mirror'; levels: CardLevels };

/** Level für ein Bot-Deck. */
export function botCardLevels(deck: string[], spec: BotLevelSpec, rng: Rng, c: ProgressionConfig = getProgressionConfig()): CardLevels {
  const out: CardLevels = {};
  const b = c.botLevels;
  for (const id of deck) {
    let l: number;
    switch (spec.kind) {
      case 'arena': {
        const bonus = spec.prestige ? (b.tournamentBonus[Math.min(4, Math.max(1, spec.prestige)) - 1] ?? 0) : 0;
        l = spec.botArena + bonus + rng.int(b.arenaJitter * 2 + 1) - b.arenaJitter;
        break;
      }
      case 'difficulty': {
        const [lo, hi] = b.difficulty[spec.difficulty];
        l = lo + rng.int(hi - lo + 1);
        break;
      }
      case 'fixed':
        l = spec.level;
        break;
      case 'mirror':
        l = spec.levels[id] ?? 1;
        break;
    }
    out[id] = clampLevel(l, c);
  }
  return out;
}

/** Level-Vorgabe für den Bot je Modus (ohne Arenenmodus). */
export function botLevelSpecForMode(mode: ModeId, difficulty: Difficulty, playerLevels: CardLevels, c: ProgressionConfig = getProgressionConfig()): BotLevelSpec {
  if (mode === 'randomDeck') return { kind: 'fixed', level: c.levels.randomDeckLevel };
  if (mode === 'practice') return { kind: 'mirror', levels: playerLevels };
  return { kind: 'difficulty', difficulty };
}

/** Level der Überlebens-Wellen: Welle 1 = Start, alle n Wellen +1, höchstens Max. */
export function survivalWaveLevel(wave: number, c: ProgressionConfig = getProgressionConfig()): number {
  const b = c.botLevels;
  return clampLevel(b.survivalStart + Math.floor((Math.max(1, wave) - 1) / b.survivalEveryWaves), c);
}

/** Durchschnittliches Kartenlevel (für die Gegner-Vorschau). */
export function averageLevel(levels: CardLevels, deck: string[]): number {
  if (!deck.length) return 1;
  return deck.reduce((s, id) => s + (levels[id] ?? 1), 0) / deck.length;
}

/** Helden im Bot-Deck: ab Arena botFromArena, je Heldenkarte mit steigender Chance. */
export function botHeroes(deck: string[], botArena: number, rng: Rng, c: ProgressionConfig = getProgressionConfig()): string[] {
  const h = c.heroes;
  if (botArena < h.botFromArena) return [];
  const chance = Math.min(1, h.botChance + h.botChancePerArena * (botArena - h.botFromArena));
  return deck.filter((id) => heroDef(id, c) && rng.chance(chance));
}

/** Geschick des Bots mit Fähigkeiten: 0 in Arena botFromArena, 1 in Arena 10. */
export function botHeroSkill(botArena: number, c: ProgressionConfig = getProgressionConfig()): number {
  const from = c.heroes.botFromArena;
  return Math.min(1, Math.max(0, (botArena - from) / Math.max(1, 10 - from)));
}
