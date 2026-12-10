// Kartenlevel: Wirkung auf Leben, Schaden und Zauberwerte sowie Upgrade-Kosten.
// Manakosten, Reichweite, Radius, Tempo, Platzierung und Anzahl der Einheiten bleiben unverändert.
import type { CardDef, GameConfig, SpellDef } from '../types';
import { getProgressionConfig, type ProgressionConfig } from './progressionConfig';

/** Level je Karten-id (fehlende Karten = Level 1). */
export type CardLevels = Record<string, number>;

export function clampLevel(l: number, c: ProgressionConfig = getProgressionConfig()): number {
  return Math.min(c.levels.max, Math.max(1, Math.round(Number.isFinite(l) ? l : 1)));
}

export function levelOf(levels: CardLevels | null | undefined, cardId: string): number {
  const l = levels?.[cardId];
  return typeof l === 'number' ? clampLevel(l) : 1;
}

/** Faktoren eines Levels (linear auf den Basiswert, ohne Runden). */
export function levelFactors(level: number, c: ProgressionConfig = getProgressionConfig()): { hp: number; damage: number; spellMain: number; spellDuration: number } {
  const n = clampLevel(level, c) - 1;
  const L = c.levels;
  return {
    hp: 1 + L.unitHpPerLevel * n,
    damage: 1 + L.unitDamagePerLevel * n,
    spellMain: 1 + L.spellMainPerLevel * n,
    spellDuration: 1 + L.spellDurationPerLevel * n,
  };
}

/** Zauberwerte auf einem Level: Hauptwert (Schaden, Buff-Stärke, Klon-Leben) und Dauer. Radius und Flugzeit bleiben. */
export function scaledSpell(sp: SpellDef, level: number, c: ProgressionConfig = getProgressionConfig()): SpellDef {
  if (level <= 1) return sp;
  const f = levelFactors(level, c);
  const out: SpellDef = { ...sp, damage: sp.damage * f.spellMain };
  if (sp.duration !== undefined) out.duration = sp.duration * f.spellDuration;
  if (sp.damageMultiplier !== undefined) out.damageMultiplier = 1 + (sp.damageMultiplier - 1) * f.spellMain;
  if (sp.cloneHpFactor !== undefined) out.cloneHpFactor = sp.cloneHpFactor * f.spellMain;
  return out;
}

/** Kosten für das Upgrade von Level `level` auf `level + 1` (null = schon Max). */
export function upgradeCost(cardId: string, level: number, c: ProgressionConfig = getProgressionConfig()): number | null {
  const l = clampLevel(level, c);
  if (l >= c.levels.max) return null;
  const f = c.levels.costFactor[cardId] ?? 1;
  return Math.round(c.levels.upgradeCost[l - 1] * f);
}

/** Gesamtkosten von Level 1 bis `level`. */
export function totalCostTo(cardId: string, level: number, c: ProgressionConfig = getProgressionConfig()): number {
  let s = 0;
  for (let l = 1; l < clampLevel(level, c); l++) s += upgradeCost(cardId, l, c) ?? 0;
  return s;
}

/** Anzeigewerte einer Karte auf einem Level (zur Anzeige gerundet). */
export interface CardStatsAtLevel {
  hp: number | null;
  damage: number | null;
  /** Zauber: Dauer in Sekunden */
  duration: number | null;
}

export function cardStatsAt(card: CardDef, level: number, cfg: GameConfig, c: ProgressionConfig = getProgressionConfig()): CardStatsAtLevel {
  const f = levelFactors(level, c);
  if (card.type === 'spell' && card.spell) {
    const sp = scaledSpell(card.spell, level, c);
    const eff = card.spell.effect ?? 'damage';
    const main = eff === 'clone' ? null : eff === 'rage' ? null : Math.round(sp.damage);
    return { hp: null, damage: main && main > 0 ? main : null, duration: sp.duration !== undefined ? Math.round(sp.duration * 10) / 10 : null };
  }
  const u = card.unit ? cfg.units[card.unit] : null;
  if (!u) return { hp: null, damage: null, duration: null };
  return { hp: Math.round(u.hp * f.hp), damage: Math.round(u.damage * f.damage), duration: null };
}

/** Farbe des Level-Abzeichens (1–3 grau, 4–6 blau, 7–9 violett, 10 gold). */
export function badgeColor(level: number, c: ProgressionConfig = getProgressionConfig()): string {
  const keys = Object.keys(c.levels.badgeColors)
    .map(Number)
    .sort((a, b) => a - b);
  let col = c.levels.badgeColors[String(keys[0])];
  for (const k of keys) if (level >= k) col = c.levels.badgeColors[String(k)];
  return col;
}
