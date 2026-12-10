// Mana-Berechnung: stetige Regeneration bis zum Maximum, mit Multiplikatoren.
import type { Balance } from './types';

export type MatchPhase = 'regular' | 'overtime' | 'ended';

/** Liefert den aktuellen Regenerations-Multiplikator für die Spielphase. */
export function manaMultiplier(
  balance: Balance,
  phase: MatchPhase,
  timeRemaining: number,
  modeMultiplier: number,
  timed: boolean,
): number {
  let m = modeMultiplier;
  if (timed) {
    if (phase === 'overtime') m *= balance.mana.overtimeMultiplier;
    else if (phase === 'regular' && timeRemaining <= balance.match.lastMinuteSeconds) m *= balance.mana.lastMinuteMultiplier;
  }
  return m;
}

export class ManaPool {
  value: number;
  constructor(
    public readonly max: number,
    start: number,
  ) {
    this.value = Math.min(max, Math.max(0, start));
  }

  regen(dt: number, perSecond: number, multiplier: number): void {
    if (dt <= 0) return;
    this.value = Math.min(this.max, this.value + dt * perSecond * multiplier);
  }

  canAfford(cost: number): boolean {
    return this.value + 1e-9 >= cost;
  }

  spend(cost: number): boolean {
    if (!this.canAfford(cost)) return false;
    this.value = Math.max(0, this.value - cost);
    return true;
  }

  /** Ganze Mana-Punkte (für die Anzeige). */
  get whole(): number {
    return Math.floor(this.value + 1e-9);
  }
}
