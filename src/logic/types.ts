// Gemeinsame Typen der Spiellogik. Keine Abhängigkeit zu Phaser.

export type Team = 0 | 1; // 0 = Spieler (unten), 1 = Gegner (oben)
/** ground = Boden und Gebäude, all = alles, buildings = Türme und Gebäude, towers = nur Türme, air = nur Flieger */
export type TargetType = 'ground' | 'all' | 'buildings' | 'towers' | 'air';
export const TARGET_TYPES: TargetType[] = ['ground', 'all', 'buildings', 'towers', 'air'];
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
  /** Unsichtbar bis zum ersten Angriff auf einen Turm (Geist). */
  invisibleUntilTowerAttack?: boolean;
  /** Sekunden unter der Erde nach dem Ausspielen (Gräber). */
  burrowTime?: number;
  /** Treffer vergiften und verlangsamen (Hexe). */
  poison?: PoisonDef | null;
  /** Wird nach einiger Laufzeit schneller (Rammbock). */
  charge?: { after: number; speedMultiplier: number } | null;
  /** Absturz beim Tod: Flächenschaden am Boden nach delay Sekunden (Heißluftballon). */
  deathDamage?: DeathDamageDef | null;
}

export interface DeathDamageDef {
  damage: number;
  radius: number;
  /** Fallzeit bis zum Aufprall */
  delay: number;
  /** Anteil des Schadens an Türmen (Standard 1) */
  towerDamageFactor?: number;
}

export interface PoisonDef {
  /** Schaden pro Sekunde */
  dps: number;
  /** Dauer in Sekunden */
  duration: number;
  /** Faktor für Lauf- und Angriffstempo während der Vergiftung (z. B. 0.85) */
  slow: number;
}

export type SpellEffect = 'damage' | 'rage' | 'freeze' | 'clone';

export interface SpellDef {
  radius: number;
  damage: number;
  towerDamageFactor: number;
  /** Flugzeit der Flasche bis zur Wirkung */
  delay: number;
  /** Art der Wirkung (Standard: damage) */
  effect?: SpellEffect;
  /** Wut: Dauer der Zone; Eis: Dauer des Einfrierens */
  duration?: number;
  /** Wut: Faktor für das Lauftempo */
  speedMultiplier?: number;
  /** Wut: Faktor für das Angriffstempo (größer = schneller) */
  attackRateMultiplier?: number;
  /** Wut: Faktor für den Schaden */
  damageMultiplier?: number;
  /** Klon: Lebenspunkte der Kopie als Anteil (0.2 = 20 %) */
  cloneHpFactor?: number;
}

/** Wo eine Karte ausgespielt werden darf. own = eigene Hälfte, anywhere = ganzes Feld (nicht auf Türmen, nicht im Fluss). */
export type PlacementRule = 'own' | 'anywhere';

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
  /** Platzierung (Standard: Zauber überall, sonst eigene Hälfte) */
  placement?: PlacementRule;
  /** Flugzeit in Sekunden (Basis bei mittlerer Wurfweite), wenn die Einheiten in einem Fass geworfen werden (Koboldfass) */
  drop?: number;
  /** Flugzeit abhängig von der Wurfweite und Verzögerung bis zum Erscheinen der Einheiten nach dem Platzen */
  dropFlight?: DropFlightDef;
}

export interface DropFlightDef {
  /** Flugzeit bei kurzer (nearDist) bzw. weiter (farDist) Wurfweite in Feldern; dazwischen linear */
  min: number;
  max: number;
  nearDist: number;
  farDist: number;
  /** Sekunden zwischen Platzen und Erscheinen der Einheiten */
  spawnDelay: number;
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
  /** Zusätzliche Karten ab Welle lateFromWave */
  lateUnitPool: string[];
  lateFromWave: number;
  bossEvery: number;
  bossCard: string;
}

export interface PlacementZoneDef {
  enabled: boolean;
  /** Tiefe der Zone ab Flussrand in die gegnerische Hälfte (Felder) */
  depthFromRiver: number;
  /** Mindestabstand zum gegnerischen Thronturm */
  throneKeepOut: number;
  buildingsAllowed: boolean;
  /** Chance je Angriff, die Zone zu nutzen (Bot) */
  botUseChance: Record<Difficulty, number>;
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
  /** Erweiterte Platzierungszone nach gefallenem Wachturm */
  placementZone: PlacementZoneDef;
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
    /** Zufalls-Deck: mindestens so viele Einheiten-Karten, höchstens so viele Zauber */
    randomDeckMinTroops: number;
    randomDeckMaxSpells: number;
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
