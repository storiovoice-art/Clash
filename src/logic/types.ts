// Gemeinsame Typen der Spiellogik. Keine Abhängigkeit zu Phaser.

export type Team = 0 | 1; // 0 = Spieler (unten), 1 = Gegner (oben)
export type TargetType = 'ground' | 'all' | 'buildings';
export type CardType = 'troop' | 'spell' | 'building';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type ModeId = 'duel' | 'doubleMana' | 'randomDeck' | 'survival' | 'practice';

export interface UnitDef {
  id: string;
  name: string;
  hp: number;
  damage: number;
  attackSpeed: number;
  range: number;
  speed: number;
  targets: TargetType;
  flying: boolean;
  splashRadius: number;
  projectileSpeed: number;
  radius: number;
  mass: number;
  sightRange: number;
  icon: string;
  building?: boolean;
  lifetime?: number;
  deathSpawn?: { unit: string; count: number } | null;
}

export interface SpellDef {
  radius: number;
  damage: number;
  towerDamageFactor: number;
  delay: number;
}

export interface CardDef {
  id: string;
  name: string;
  type: CardType;
  cost: number;
  unit?: string;
  count?: number;
  icon: string;
  color: string;
  description: string;
  spell?: SpellDef;
}

export interface Vec {
  x: number;
  y: number;
}

export interface BridgeDef {
  x: number;
  halfWidth: number;
}

export interface TowerDef {
  name: string;
  hp: number;
  damage: number;
  attackSpeed: number;
  range: number;
  radius: number;
  projectileSpeed: number;
}

export interface BotProfile {
  name: string;
  thinkInterval: number;
  reactionTime: number;
  startDelay: number;
  mistakeChance: number;
  ignoreThreatChance: number;
  placementNoise: number;
  attackManaThreshold: number;
  useLeadPrediction: boolean;
  trackOpponentMana: boolean;
  supportPushes: boolean;
}

export interface ModeDef {
  name: string;
  description: string;
  manaMultiplier: number;
  timed: boolean;
  botActive: boolean;
  randomDecks: boolean;
}

export interface SurvivalDef {
  firstWaveDelay: number;
  breakBetweenWaves: number;
  maxWaveDuration: number;
  budgetBase: number;
  budgetPerWave: number;
  hpScalePerWave: number;
  damageScalePerWave: number;
  unitPool: string[];
  bossEvery: number;
  bossCard: string;
}

export interface Balance {
  arena: {
    width: number;
    height: number;
    riverTop: number;
    riverBottom: number;
    bridges: BridgeDef[];
    placementMargin: number;
  };
  towers: {
    guard: TowerDef & { positions: Vec[] };
    throne: TowerDef & { position: Vec; activatesWhenDamaged: boolean };
  };
  mana: {
    max: number;
    start: number;
    regenPerSecond: number;
    lastMinuteMultiplier: number;
    overtimeMultiplier: number;
  };
  match: {
    durationSeconds: number;
    overtimeSeconds: number;
    lastMinuteSeconds: number;
    maxUnits: number;
    deployDelay: number;
    handSize: number;
    deckSize: number;
    retargetInterval: number;
    firstHitDelayFactor: number;
  };
  defaultDeck: string[];
  botDecks: string[][];
  bot: Record<Difficulty, BotProfile>;
  modes: Record<ModeId, ModeDef>;
  survival: SurvivalDef;
}

export interface GameConfig {
  balance: Balance;
  units: Record<string, UnitDef>;
  cards: CardDef[];
  cardById: Record<string, CardDef>;
}
