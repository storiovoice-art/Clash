// Flugzeit geworfener Fässer (Koboldfass): hängt von der Wurfweite ab. Spielsimulation, Anzeige und Bot nutzen
// genau diese Funktion, damit Landung, Erscheinen der Einheiten und Bild exakt zusammenpassen.
import type { CardDef, Vec } from './types';

/** Flugzeit in Sekunden vom Abwurfpunkt zum Ziel. */
export function dropFlightTime(card: CardDef, from: Vec, to: Vec): number {
  const f = card.dropFlight;
  if (!f) return card.drop ?? 0;
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  const k = Math.max(0, Math.min(1, (d - f.nearDist) / Math.max(1e-6, f.farDist - f.nearDist)));
  return f.min + (f.max - f.min) * k;
}

/** Verzögerung zwischen Platzen und Erscheinen der Einheiten. */
export function dropSpawnDelay(card: CardDef): number {
  return card.dropFlight?.spawnDelay ?? 0;
}

/** Fortschritt des Fassflugs (0..1) zur Spielzeit now; 1 = gelandet (exakt zur Landezeit der Simulation). */
export function kegFlightProgress(t0: number, t1: number, now: number): number {
  if (t1 <= t0) return 1;
  return Math.max(0, Math.min(1, (now - t0) / (t1 - t0)));
}
