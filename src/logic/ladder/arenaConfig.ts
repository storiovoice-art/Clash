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
  tournament: TournamentConfig;
  ladder: { bestOf: number; neutralColor: string };
  maps: { themes: MapTheme[] };
  mapSelect: MapSelectConfig;
  mapVeto: MapVetoConfig;
}

export interface MapSelectConfig {
  modes: string[];
  default: 'random' | number;
  tokenMemory: number;
}

export type VetoSide = 'A' | 'B';
export type VetoAction = 'ban' | 'pick';

export interface MapVetoConfig {
  poolSize: number;
  /** Zugfolge je Format ("3", "5"): [Seite, Aktion] */
  steps: Record<string, [VetoSide, VetoAction][]>;
  turnSeconds: number;
  botDelay: [number, number];
  minGames: number;
  consistency: { minElo: number; maxElo: number; low: number; high: number };
  statWeight: number;
  prefWeight: number;
  coinSeconds: number;
  summarySeconds: number;
}

/** Optische Variante des Spielfelds. */
export interface MapTheme {
  bg: string;
  frame: [string, string];
  grassOwn: [string, string];
  grassEnemy: [string, string];
  path: [string, number];
  river: [string, string];
  wave: string;
  bank: string;
  bridge: [string, string];
  /** Art der Deko-Elemente */
  deco: string;
  decoColors: [string, string];
}

export interface PrestigeDef {
  /** Typ im Namen, z. B. "Cup" */
  type: string;
  /** Trophäen-Stufe, z. B. "Bronze" */
  tier: string;
  color: string;
  /** ELO-Aufschlag des Teilnehmerfeldes auf die eigene ELO */
  eloBonus: number;
  /** Streuung der Bot-ELO um den Zielwert */
  spread: number;
  /** erlaubte Deck-Stufen der Bots */
  archetypeTiers: number[];
  finalBestOf: number;
}

export interface TournamentConfig {
  places: string[];
  prestige: PrestigeDef[];
  prestigeByArena: number[];
  upChance: number;
  downChance: number;
  seriesBestOf: number;
  recentNames: number;
  minArchetypes: number;
  roundNames: string[];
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
  const t = c.tournament;
  if (t.prestige.length !== 4) errs.push('tournament.prestige: braucht 4 Stufen');
  if (t.prestigeByArena.length !== n) errs.push('tournament.prestigeByArena: ein Wert je Arena');
  for (const p of t.prestige) {
    if (![1, 3, 5].includes(p.finalBestOf)) errs.push(`Prestige ${p.type}: finalBestOf muss 1, 3 oder 5 sein`);
    const ids = new Set(c.archetypes.filter((a) => p.archetypeTiers.includes(a.tier)).map((a) => a.id));
    if (ids.size < t.minArchetypes) errs.push(`Prestige ${p.type}: zu wenige Archetypen für ${t.minArchetypes} verschiedene`);
  }
  if (t.places.length < t.recentNames + 1) errs.push('tournament.places: zu wenige Namen');
  if (t.roundNames.length !== 3) errs.push('tournament.roundNames: braucht 3 Runden');
  if (c.maps.themes.length !== n) errs.push('maps.themes: eine Map je Arena');
  const v = c.mapVeto;
  if (!v || !(v.poolSize >= 2 && v.poolSize <= n)) errs.push('mapVeto.poolSize: 2 bis Anzahl der Maps');
  else
    for (const bo of ['3', '5']) {
      const st = v.steps[bo];
      if (!Array.isArray(st)) {
        errs.push(`mapVeto.steps.${bo} fehlt`);
        continue;
      }
      const picks = st.filter((x) => x[1] === 'pick').length;
      if (st.length !== v.poolSize - 1) errs.push(`mapVeto.steps.${bo}: braucht ${v.poolSize - 1} Züge (eine Map bleibt als Decider)`);
      if (picks !== Number(bo) - 1) errs.push(`mapVeto.steps.${bo}: braucht ${Number(bo) - 1} Wahlen`);
      if (st.some((x) => !['A', 'B'].includes(x[0]) || !['ban', 'pick'].includes(x[1]))) errs.push(`mapVeto.steps.${bo}: ungültiger Zug`);
    }
  if (v && !(v.botDelay[0] <= v.botDelay[1] && v.turnSeconds > 0)) errs.push('mapVeto: Zeiten ungültig');
  const ms = c.mapSelect;
  if (!ms || (ms.default !== 'random' && !(ms.default >= 1 && ms.default <= n))) errs.push('mapSelect.default: random oder 1..Anzahl der Maps');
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
