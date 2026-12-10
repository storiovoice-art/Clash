// Konfiguration des Arenenmodus (src/config/arena.json): Typen, Laden und Prüfen.
import arenaJson from '../../config/arena.json';
import { getConfig } from '../config';

export interface EloConfig {
  start: number;
  floor: number;
  scale: number;
  winK: number;
  winMin: number;
  winMax: number;
  lossK: number;
  lossMin: number;
  lossMax: number;
}

export interface ArenaDef {
  name: string;
  accent: string;
}

export interface NameLists {
  maxLength: number;
  syllableStart: string[];
  syllableMid: string[];
  syllableEnd: string[];
  wordFirst: string[];
  wordSecond: string[];
  /** Anteil zusammengesetzter Namen (z. B. Rabenherz) statt Silbennamen */
  compoundChance: number;
}

export type StrengthKey =
  | 'thinkInterval'
  | 'reactionTime'
  | 'startDelay'
  | 'mistakeChance'
  | 'ignoreThreatChance'
  | 'placementNoise'
  | 'attackManaThreshold'
  | 'towerStrikeChance'
  | 'wasteChance'
  | 'tactics'
  | 'deckQuality';

export type TacticKey =
  | 'counterPick'
  | 'spells'
  | 'smartLanes'
  | 'leadPrediction'
  | 'counterPush'
  | 'holdForExpensive'
  | 'preciseSpells'
  | 'doubleManaAggro'
  | 'trackOpponentMana'
  | 'laneSwitch'
  | 'doubleAttack'
  | 'cardMemory';

export interface ArchetypeDef {
  id: string;
  name: string;
  /** 1 = einfach/unausgewogen, 2 = klarer Plan, 3 = ausgefeilt */
  tier: number;
  deck: string[];
}

export interface ArenaConfig {
  elo: EloConfig;
  /** ELO-Spanne einer Arena (Arena 1 = 0 bis arenaSize-1 …) */
  arenaSize: number;
  arenas: ArenaDef[];
  historySize: number;
  avatar: {
    heads: string[];
    headwear: string[];
    accessories: string[];
    backgrounds: string[];
    frames: { name: string; color: string }[];
  };
  emblem: { shapes: string[]; colors: [string, string][]; symbols: string[] };
  names: NameLists;
  botPool: { size: number; minElo: number; maxElo: number; jitter: number };
  matchmaking: { spread: number };
  botStrength: {
    anchors: Record<StrengthKey, number[]>;
    tacticThresholds: Record<TacticKey, number>;
  };
  archetypes: ArchetypeDef[];
}

export function validateArenaConfig(c: ArenaConfig): string[] {
  const errs: string[] = [];
  const e = c.elo;
  if (!(e.scale > 0)) errs.push('elo.scale muss > 0 sein');
  if (!(e.winMin <= e.winMax && e.lossMin <= e.lossMax)) errs.push('elo: Minimum größer als Maximum');
  if (!(c.arenaSize > 0)) errs.push('arenaSize muss > 0 sein');
  if (c.arenas.length < 1) errs.push('arenas: mindestens eine Arena');
  for (const a of c.arenas) if (!a.name || !/^#[0-9a-fA-F]{6}$/.test(a.accent)) errs.push(`Arena '${a.name}': Name oder Farbe ungültig`);
  const n = c.arenas.length;
  for (const [k, arr] of Object.entries(c.botStrength.anchors)) if (arr.length !== n) errs.push(`botStrength.anchors.${k}: braucht ${n} Werte (einen je Arena)`);
  if (c.botPool.size < 2) errs.push('botPool.size zu klein');
  const cards = getConfig();
  for (const a of c.archetypes) {
    if (a.deck.length !== cards.balance.match.deckSize || new Set(a.deck).size !== a.deck.length) errs.push(`Archetyp ${a.id}: braucht ${cards.balance.match.deckSize} verschiedene Karten`);
    for (const id of a.deck) if (!cards.cardById[id]) errs.push(`Archetyp ${a.id}: unbekannte Karte '${id}'`);
  }
  for (let t = 1; t <= 3; t++) if (!c.archetypes.some((a) => a.tier === t)) errs.push(`archetypes: keine Decks der Stufe ${t}`);
  return errs;
}

let cached: ArenaConfig | null = null;
export function getArenaConfig(): ArenaConfig {
  if (!cached) {
    const c = arenaJson as unknown as ArenaConfig;
    const errs = validateArenaConfig(c);
    if (errs.length) throw new Error('Arena-Konfiguration fehlerhaft:\n' + errs.join('\n'));
    cached = c;
  }
  return cached;
}

/** '#rrggbb' -> 0xrrggbb */
export function hexColor(s: string): number {
  return parseInt(s.slice(1), 16);
}
