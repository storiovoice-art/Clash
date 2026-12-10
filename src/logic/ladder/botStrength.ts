// Bot-Stärke aus der ELO: Stützpunkte je Arena aus der Konfiguration, dazwischen linear interpoliert.
import type { BotTactics } from '../bot';
import type { Rng } from '../rng';
import type { BotProfile, Difficulty } from '../types';
import { getArenaConfig, type ArchetypeDef, type StrengthKey } from './arenaConfig';

/** Wert eines Stützpunkt-Feldes bei einer ELO (Index i gehört zur Untergrenze der Arena i+1). */
export function strengthValue(key: StrengthKey, elo: number): number {
  const c = getArenaConfig();
  const arr = c.botStrength.anchors[key];
  const pos = Math.max(0, elo) / c.arenaSize;
  const i = Math.min(arr.length - 1, Math.floor(pos));
  if (i >= arr.length - 1) return arr[arr.length - 1];
  const f = pos - i;
  return arr[i] + (arr[i + 1] - arr[i]) * f;
}

export interface EloBotSetup {
  profile: BotProfile;
  tactics: BotTactics;
  /** nächstliegende alte Stufe (nur Anzeige/Statistik) */
  difficulty: Difficulty;
  tactic: number;
  deckQuality: number;
}

/** Komplettes Bot-Verhalten zu einer ELO. Kein Extra-Mana, kein Wissen über die Hand des Gegners. */
export function botSetupForElo(elo: number): EloBotSetup {
  const c = getArenaConfig();
  const v = (k: StrengthKey) => strengthValue(k, elo);
  const tactic = v('tactics');
  const th = c.botStrength.tacticThresholds;
  const on = (k: keyof typeof th) => tactic >= th[k];
  const profile: BotProfile = {
    name: `ELO ${Math.round(elo)}`,
    thinkInterval: v('thinkInterval'),
    reactionTime: v('reactionTime'),
    startDelay: v('startDelay'),
    mistakeChance: v('mistakeChance'),
    ignoreThreatChance: v('ignoreThreatChance'),
    placementNoise: v('placementNoise'),
    attackManaThreshold: v('attackManaThreshold'),
    useLeadPrediction: on('leadPrediction'),
    trackOpponentMana: on('trackOpponentMana'),
    supportPushes: on('counterPush'),
  };
  const tactics: BotTactics = {
    counterPick: on('counterPick'),
    spells: on('spells'),
    spellExtra: on('preciseSpells') ? 1 : 2,
    smartLanes: on('smartLanes'),
    sloppyAttack: !on('counterPick'),
    holdForExpensive: on('holdForExpensive'),
    towerStrikeChance: v('towerStrikeChance'),
    wasteChance: v('wasteChance'),
    laneSwitch: on('laneSwitch'),
    doubleAttack: on('doubleAttack'),
    cardMemory: on('cardMemory'),
    doubleManaAggro: on('doubleManaAggro'),
  };
  const difficulty: Difficulty = tactic < 0.3 ? 'easy' : tactic < 0.7 ? 'medium' : 'hard';
  return { profile, tactics, difficulty, tactic, deckQuality: v('deckQuality') };
}

/** Gewichte der Deck-Stufen 1..3 bei einer Deck-Qualität 0..1. */
export function tierWeights(q: number): [number, number, number] {
  return [Math.max(0, 1 - 2 * q), 1 - Math.abs(2 * q - 1), Math.max(0, 2 * q - 1)];
}

/** Archetyp passend zur Deck-Qualität (niedrig = einfache Decks, hoch = durchdachte Decks). */
export function archetypeForQuality(q: number, rng: Rng): ArchetypeDef {
  const w = tierWeights(q);
  const total = w[0] + w[1] + w[2];
  let r = rng.next() * total;
  let tier = 3;
  for (let i = 0; i < 3; i++) {
    if (r < w[i]) {
      tier = i + 1;
      break;
    }
    r -= w[i];
  }
  const list = getArenaConfig().archetypes.filter((a) => a.tier === tier);
  return rng.pick(list);
}

export function archetypeForElo(elo: number, rng: Rng): ArchetypeDef {
  return archetypeForQuality(strengthValue('deckQuality', elo), rng);
}
