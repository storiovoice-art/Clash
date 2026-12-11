// Speicher der Map-Auswahl und Map-Statistik im Gerät (eigener Schlüssel, getrennt vom Spielstand).
import { JsonStore } from '../logic/ladder/arenaState';
import { MapPrefs } from '../logic/maps/mapPrefs';
import { Rng } from '../logic/rng';

let prefs: MapPrefs | null = null;
/** Eigener Zufallsgenerator für die Map-Wahl (unabhängig von der Spiellogik) */
const mapRng = new Rng(Math.floor(Math.random() * 1e9));

export function mapPrefs(): MapPrefs {
  if (!prefs) prefs = new MapPrefs(new JsonStore(localStorage));
  return prefs;
}

/** Map für das nächste Match eines normalen Modus. */
export function nextMapFor(mode: string): number {
  return mapPrefs().resolve(mode, mapRng);
}
