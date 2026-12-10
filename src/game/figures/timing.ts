// Zeitverhalten der Figuren-Animationen (reine Funktionen, getestet in tests/figureTiming.test.ts).
//
// Der Angriff wird aus dem Zustand der Spiellogik abgeleitet: cooldown = Zeit bis zum nächsten
// Schlag. Bei cooldown = 0 entsteht der Schaden (Nahkampf) bzw. fliegt das Geschoss los.
// Genau dann zeigt die Figur das Treffer-Bild (impact).

export interface AttackTiming {
  /** gewünschte Ausholzeit vor dem Schaden (s) */
  windup: number;
  /** gewünschte Nachschwingzeit nach dem Schaden (s) */
  recover: number;
  /** Lage des Treffer-Bildes im Ablauf 0..1 */
  impact: number;
}

/** Tatsächliche Aushol- und Nachschwingzeit, an das Angriffstempo angepasst. */
export function attackDurations(attackSpeed: number, firstHitDelayFactor: number, t: AttackTiming): { windup: number; recover: number } {
  // Ausholen passt auch vor den ersten Schlag (der kommt nach attackSpeed * firstHitDelayFactor)
  const windup = Math.max(0.05, Math.min(t.windup, attackSpeed * firstHitDelayFactor * 0.95, attackSpeed * 0.6));
  const recover = Math.max(0.05, Math.min(t.recover, attackSpeed * 0.35));
  return { windup, recover };
}

/**
 * Fortschritt der Angriffsanimation (0..1) oder null, wenn die Figur gerade
 * bereitsteht (zwischen Nachschwingen und nächstem Ausholen).
 */
export function attackProgress(cooldown: number, attackSpeed: number, firstHitDelayFactor: number, t: AttackTiming): number | null {
  const { windup, recover } = attackDurations(attackSpeed, firstHitDelayFactor, t);
  const since = attackSpeed - cooldown;
  if (since >= 0 && since < recover) return t.impact + (since / recover) * (1 - t.impact);
  if (cooldown <= windup) return Math.max(0, 1 - cooldown / windup) * t.impact;
  return null;
}

/** Bildnummer für einen Fortschritt 0..1 (das letzte Bild wird bei 1 erreicht). */
export function frameAt(p: number, frames: number): number {
  if (frames <= 1) return 0;
  return Math.max(0, Math.min(frames - 1, Math.round(p * (frames - 1))));
}

/** Bildnummer einer Schleife für eine Phase (beliebig groß, nur der Nachkommaanteil zählt). */
export function loopFrame(phase: number, frames: number): number {
  const f = phase - Math.floor(phase);
  return Math.min(frames - 1, Math.floor(f * frames));
}

/** Effekte-Qualität "Niedrig": nur jedes zweite Bild. */
export function reducedFrame(index: number, frames: number, low: boolean): number {
  if (!low) return index;
  return Math.min(frames - 1, index - (index % 2));
}

/** Lauf-Zyklen pro Sekunde, passend zum Lauftempo (Felder/s) und zur Schrittlänge (Felder). */
export function walkCyclesPerSecond(speed: number, stride: number): number {
  return stride > 0 ? speed / stride : 0;
}

/** Feste, aber pro Einheit verschiedene Phasenverschiebung (z. B. für die Skelettarmee). */
export function phaseOffset(id: number): number {
  const x = Math.sin(id * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}
