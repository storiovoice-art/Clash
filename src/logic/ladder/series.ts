// Serien (Bo1/Bo3/Bo5) mit Maps. Reine Logik.
import type { Rng } from '../rng';
import type { Team } from '../types';
import { getArenaConfig } from './arenaConfig';
import { expectedScore } from './elo';

export type BestOf = 1 | 3 | 5;

/** Farben der Team-Markierungen (wie bei den Figuren): blau = Spieler/Seite A, rot = Gegner/Seite B. */
export const TEAM_MARK: [number, number] = [0x4a8fe0, 0xd9504a];

export interface SeriesState {
  bestOf: BestOf;
  /** Map-Themen (Arena-Nummern 1..10), eine je möglicher Map, ohne Wiederholung */
  maps: number[];
  /** Sieger jeder gespielten Map: 0 = Seite A, 1 = Seite B */
  winners: Team[];
}

export function winsNeeded(bo: BestOf): number {
  return (bo + 1) / 2;
}

export function newSeries(bestOf: BestOf, rng: Rng, fixedMap?: number): SeriesState {
  return { bestOf, maps: fixedMap ? [fixedMap] : drawMaps(rng, bestOf), winners: [] };
}

/** Zieht n verschiedene Map-Themen zufällig aus dem Pool (die 10 Arenen). */
export function drawMaps(rng: Rng, n: number): number[] {
  const pool = getArenaConfig().arenas.map((_, i) => i + 1);
  return rng.shuffle(pool).slice(0, n);
}

export function seriesScore(s: SeriesState): [number, number] {
  let a = 0;
  let b = 0;
  for (const w of s.winners) w === 0 ? a++ : b++;
  return [a, b];
}

export function seriesWinner(s: SeriesState): Team | null {
  const [a, b] = seriesScore(s);
  const need = winsNeeded(s.bestOf);
  if (a >= need) return 0;
  if (b >= need) return 1;
  return null;
}

export function isDecided(s: SeriesState): boolean {
  return seriesWinner(s) !== null;
}

/** Index der aktuellen Map (oder -1, wenn entschieden). */
export function currentMap(s: SeriesState): number {
  return isDecided(s) ? -1 : s.winners.length;
}

/** Ergebnis einer Map eintragen. Liefert true, wenn die Serie damit entschieden ist. */
export function recordMap(s: SeriesState, winner: Team): boolean {
  if (isDecided(s)) throw new Error('Serie ist bereits entschieden');
  s.winners.push(winner);
  return isDecided(s);
}

export type MapIconState = 'won' | 'current' | 'pending' | 'skipped';

export interface MapIcon {
  state: MapIconState;
  /** Sieger (nur bei 'won') */
  winner: Team | null;
  /** Markierungsfarbe: Teamfarbe des Siegers, sonst null */
  color: number | null;
  /** Map-Thema */
  map: number;
}

/**
 * Zustand der kleinen Map-Icons im Serien-Embed:
 * gewonnen (Teamfarbe des Siegers), aktuell (hervorgehoben), benötigt (abgedunkelt), nicht mehr gespielt (rotes Kreuz).
 */
export function mapIcons(s: SeriesState): MapIcon[] {
  const decided = isDecided(s);
  const out: MapIcon[] = [];
  for (let i = 0; i < s.bestOf; i++) {
    const map = s.maps[i] ?? 1;
    if (i < s.winners.length) out.push({ state: 'won', winner: s.winners[i], color: TEAM_MARK[s.winners[i]], map });
    else if (decided) out.push({ state: 'skipped', winner: null, color: null, map });
    else if (i === s.winners.length) out.push({ state: 'current', winner: null, color: null, map });
    else out.push({ state: 'pending', winner: null, color: null, map });
  }
  return out;
}

/** Bot gegen Bot ohne Darstellung: Map für Map per ELO-Wahrscheinlichkeit. */
export function simulateSeries(s: SeriesState, eloA: number, eloB: number, rng: Rng): Team {
  const p = expectedScore(eloA, eloB);
  while (!isDecided(s)) recordMap(s, rng.chance(p) ? 0 : 1);
  return seriesWinner(s)!;
}
