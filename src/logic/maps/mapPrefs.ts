// Map-Auswahl der normalen Modi und Statistik pro Map (alle Modi zusammen). Reine Logik.
// Eigener Speicherbereich (knochenkrone.maps.v1): bestehende Spielstände bleiben unverändert gültig,
// fehlende Werte starten bei 0 bzw. "Zufällig".
import type { Rng } from '../rng';
import type { JsonStore } from '../ladder/arenaState';
import { getArenaConfig } from '../ladder/arenaConfig';

export const MAPS_KEY = 'knochenkrone.maps.v1';

export type MapChoice = 'random' | number;

export interface MapStat {
  played: number;
  won: number;
}

export interface MapData {
  version: 1;
  /** Letzte Auswahl je Modus */
  choice: Record<string, MapChoice>;
  /** Statistik je Map-Nummer (1..10) */
  stats: Record<string, MapStat>;
  /** Zeitlimit im Map-Veto (Einstellungen) */
  vetoTimer: boolean;
  /** Zuletzt gezählte Matches (jedes Match zählt genau einmal) */
  counted: string[];
}

/** Anzahl der Maps (= Arena-Themen). */
export function mapCount(): number {
  return getArenaConfig().maps.themes.length;
}

export function allMaps(): number[] {
  return Array.from({ length: mapCount() }, (_, i) => i + 1);
}

function validMap(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= mapCount();
}

export function defaultMapData(): MapData {
  return { version: 1, choice: {}, stats: {}, vetoTimer: true, counted: [] };
}

export function normalizeMapData(raw: unknown): MapData {
  const d = defaultMapData();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Partial<MapData>;
  if (r.choice && typeof r.choice === 'object')
    for (const [k, v] of Object.entries(r.choice)) if (v === 'random' || validMap(v)) d.choice[k] = v;
  if (r.stats && typeof r.stats === 'object')
    for (const [k, v] of Object.entries(r.stats)) {
      const n = Number(k);
      if (!validMap(n) || !v || typeof v !== 'object') continue;
      const played = Math.max(0, Math.floor(Number((v as MapStat).played) || 0));
      const won = Math.min(played, Math.max(0, Math.floor(Number((v as MapStat).won) || 0)));
      d.stats[n] = { played, won };
    }
  if (typeof r.vetoTimer === 'boolean') d.vetoTimer = r.vetoTimer;
  if (Array.isArray(r.counted)) d.counted = r.counted.filter((x) => typeof x === 'string').slice(-getArenaConfig().mapSelect.tokenMemory);
  return d;
}

/** Bilanz-Text, z. B. "5 Siege, 3 Niederlagen" */
export function statText(s: MapStat | undefined): string {
  if (!s || s.played === 0) return 'Noch nicht gespielt';
  const lost = s.played - s.won;
  return `${s.won} ${s.won === 1 ? 'Sieg' : 'Siege'}, ${lost} ${lost === 1 ? 'Niederlage' : 'Niederlagen'}`;
}

export class MapPrefs {
  data: MapData;

  constructor(private store: JsonStore) {
    this.data = normalizeMapData(store.read(MAPS_KEY));
  }

  save(): void {
    this.store.write(MAPS_KEY, this.data);
  }

  /** Auswahl eines Modus (Standard: Zufällig) */
  choice(mode: string): MapChoice {
    return this.data.choice[mode] ?? getArenaConfig().mapSelect.default;
  }

  setChoice(mode: string, c: MapChoice): void {
    if (c !== 'random' && !validMap(c)) return;
    this.data.choice[mode] = c;
    this.save();
  }

  /** Map für das nächste Match: feste Wahl oder bei "Zufällig" jedes Mal neu (eigener Zufallsgenerator). */
  resolve(mode: string, rng: Rng): number {
    const c = this.choice(mode);
    return c === 'random' ? 1 + rng.int(mapCount()) : c;
  }

  stat(map: number): MapStat {
    return this.data.stats[map] ?? { played: 0, won: 0 };
  }

  /** Alle Statistiken (für Bots und Anzeige) */
  allStats(): Record<number, MapStat> {
    const out: Record<number, MapStat> = {};
    for (const m of allMaps()) out[m] = this.stat(m);
    return out;
  }

  /** Ein beendetes Match zählen – genau einmal je Match-Kennung. Liefert false, wenn schon gezählt. */
  record(map: number, won: boolean, token: string): boolean {
    if (!validMap(map) || this.data.counted.includes(token)) return false;
    const s = this.stat(map);
    this.data.stats[map] = { played: s.played + 1, won: s.won + (won ? 1 : 0) };
    this.data.counted.push(token);
    const keep = getArenaConfig().mapSelect.tokenMemory;
    if (this.data.counted.length > keep) this.data.counted.splice(0, this.data.counted.length - keep);
    this.save();
    return true;
  }

  get vetoTimer(): boolean {
    return this.data.vetoTimer;
  }

  setVetoTimer(on: boolean): void {
    this.data.vetoTimer = on;
    this.save();
  }
}
