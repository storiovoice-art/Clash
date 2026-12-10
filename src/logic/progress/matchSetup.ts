// Kartenlevel und Helden beider Seiten für ein Match (je Modus). Eigener Zufall, beeinflusst das Match-Rng nicht.
import { arenaOf } from '../ladder/elo';
import type { Rng } from '../rng';
import type { Difficulty, ModeId } from '../types';
import { botCardLevels, botHeroes, botHeroSkill, botLevelSpecForMode, type BotLevelSpec } from './botLevels';
import type { CardLevels } from './levels';
import { getProgressionConfig, type ProgressionConfig } from './progressionConfig';

export interface MatchSetupInput {
  mode: ModeId;
  difficulty: Difficulty;
  playerLevels: CardLevels;
  playerHeroes: string[];
  /** Bot-Deck (fehlt im Zufalls-Deck: dann gelten die Level für alle Karten) */
  botDeck: string[];
  allCardIds: string[];
  /** Arena- oder Turnier-Match: ELO des Bots und Prestige des Turniers */
  arena?: { botElo: number; prestige?: number };
}

export interface MatchSetup {
  levels: [CardLevels, CardLevels];
  heroes: [string[], string[]];
  /** Geschick des Bots mit Heldenfähigkeiten (0..1) */
  botHeroSkill: number;
  /** Überlebens-Wellen mit steigendem Level */
  waveLevels: boolean;
  /** Level-Vorgabe des Bots (zur Anzeige) */
  botSpec: BotLevelSpec;
}

export function matchSetup(i: MatchSetupInput, rng: Rng, c: ProgressionConfig = getProgressionConfig()): MatchSetup {
  if (i.mode === 'randomDeck' && !i.arena) {
    // Zufalls-Deck: beide Seiten gleiches Level, keine Helden
    const all: CardLevels = {};
    for (const id of i.allCardIds) all[id] = c.levels.randomDeckLevel;
    return { levels: [all, { ...all }], heroes: [[], []], botHeroSkill: 0, waveLevels: false, botSpec: { kind: 'fixed', level: c.levels.randomDeckLevel } };
  }
  const player = { ...i.playerLevels };
  if (i.arena) {
    const botArena = arenaOf(i.arena.botElo);
    const spec: BotLevelSpec = { kind: 'arena', botArena, prestige: i.arena.prestige };
    return {
      levels: [player, botCardLevels(i.botDeck, spec, rng, c)],
      heroes: [[...i.playerHeroes], botHeroes(i.botDeck, botArena, rng, c)],
      botHeroSkill: botHeroSkill(botArena, c),
      waveLevels: false,
      botSpec: spec,
    };
  }
  const spec = botLevelSpecForMode(i.mode, i.difficulty, i.playerLevels, c);
  return {
    levels: [player, i.mode === 'survival' ? {} : botCardLevels(i.botDeck, spec, rng, c)],
    heroes: [[...i.playerHeroes], []],
    botHeroSkill: 0,
    waveLevels: i.mode === 'survival',
    botSpec: spec,
  };
}
