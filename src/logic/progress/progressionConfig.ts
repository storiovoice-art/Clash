// Konfiguration für Münzen, Kartenlevel, Bot-Kartenlevel und Helden (src/config/progression.json).
import progressionJson from '../../config/progression.json';
import type { Difficulty } from '../types';

export type AbilityId = 'flammenring' | 'schildwall' | 'erdbeben' | 'totenruf' | 'feuerraserei' | 'schleimflut';
export const ABILITY_IDS: AbilityId[] = ['flammenring', 'schildwall', 'erdbeben', 'totenruf', 'feuerraserei', 'schleimflut'];

/** Ein Held: Name, Fähigkeit und ihre Werte (je nach Fähigkeit belegt). */
export interface HeroDef {
  name: string;
  ability: AbilityId;
  abilityName: string;
  description: string;
  cooldown: number;
  radius?: number;
  damageFactor?: number;
  knockback?: number;
  duration?: number;
  reduction?: number;
  tauntRadius?: number;
  stun?: number;
  summon?: string;
  count?: number;
  damageBonus?: number;
  splashFactor?: number;
  slow?: number;
}

export interface ProgressionConfig {
  coins: {
    start: number;
    consolation: number;
    arenaBase: number;
    arenaPerArena: number;
    noArenaWin: number;
    tournamentSeriesFactor: number;
    tournamentBonus: number[];
    casualShare: number;
    difficultyFactor: Record<Difficulty, number>;
    survivalPerWave: number;
    survivalMax: number;
    practice: number;
  };
  levels: {
    max: number;
    upgradeCost: number[];
    costFactor: Record<string, number>;
    unitHpPerLevel: number;
    unitDamagePerLevel: number;
    spellMainPerLevel: number;
    spellDurationPerLevel: number;
    randomDeckLevel: number;
    badgeColors: Record<string, string>;
  };
  botLevels: {
    arenaJitter: number;
    tournamentBonus: number[];
    difficulty: Record<Difficulty, [number, number]>;
    survivalStart: number;
    survivalEveryWaves: number;
  };
  heroes: {
    minLevel: number;
    cost: number;
    warmup: number;
    /** Anteil des Fähigkeitsschadens an Türmen */
    towerDamageFactor: number;
    maxButtons: number;
    botFromArena: number;
    botChance: number;
    botChancePerArena: number;
    cards: Record<string, HeroDef>;
    bot: { reaction: [number, number]; minTargets: [number, number]; towerThreat: number };
  };
}

export function validateProgression(c: ProgressionConfig, cardIds?: string[], unitIds?: string[]): string[] {
  const e: string[] = [];
  const L = c.levels;
  if (!(L.max >= 2)) e.push('levels.max ungültig');
  if (L.upgradeCost.length !== L.max - 1) e.push(`levels.upgradeCost braucht ${L.max - 1} Werte`);
  for (let i = 1; i < L.upgradeCost.length; i++) if (!(L.upgradeCost[i] > L.upgradeCost[i - 1])) e.push('levels.upgradeCost muss steigen');
  if (!(L.randomDeckLevel >= 1 && L.randomDeckLevel <= L.max)) e.push('levels.randomDeckLevel ungültig');
  if (c.coins.tournamentBonus.length !== 4) e.push('coins.tournamentBonus braucht 4 Werte (Prestige 1..4)');
  if (c.botLevels.tournamentBonus.length !== 4) e.push('botLevels.tournamentBonus braucht 4 Werte');
  for (const [d, r] of Object.entries(c.botLevels.difficulty)) if (!(r[0] >= 1 && r[1] <= L.max && r[0] <= r[1])) e.push(`botLevels.difficulty.${d} ungültig`);
  if (!(c.heroes.minLevel >= 1 && c.heroes.minLevel <= L.max)) e.push('heroes.minLevel ungültig');
  for (const [id, h] of Object.entries(c.heroes.cards)) {
    if (cardIds && !cardIds.includes(id)) e.push(`Held ${id}: unbekannte Karte`);
    if (!ABILITY_IDS.includes(h.ability)) e.push(`Held ${id}: unbekannte Fähigkeit ${h.ability}`);
    if (!(h.cooldown > 0)) e.push(`Held ${id}: cooldown fehlt`);
    if (h.summon && unitIds && !unitIds.includes(h.summon)) e.push(`Held ${id}: unbekannte Beschwörung ${h.summon}`);
    if (!h.name || !h.abilityName) e.push(`Held ${id}: Name fehlt`);
  }
  return e;
}

let cached: ProgressionConfig | null = null;

export function getProgressionConfig(): ProgressionConfig {
  if (!cached) {
    const c = progressionJson as unknown as ProgressionConfig;
    const errs = validateProgression(c);
    if (errs.length) throw new Error('progression.json fehlerhaft:\n' + errs.join('\n'));
    cached = c;
  }
  return cached;
}

export function heroDef(cardId: string, c: ProgressionConfig = getProgressionConfig()): HeroDef | null {
  return c.heroes.cards[cardId] ?? null;
}
