// Konfiguration des Arenenmodus (src/config/arena.json): Typen, Laden und Prüfen.
import arenaJson from '../../config/arena.json';

export interface EloConfig {
  start: number;
  floor: number;
  scale: number;
  winK: number;
  winMin: number;
  winMax: number;
  lossK: number;
  lossMin: number;
  lossMax: number;
}

export interface ArenaDef {
  name: string;
  accent: string;
}

export interface ArenaConfig {
  elo: EloConfig;
  /** ELO-Spanne einer Arena (Arena 1 = 0 bis arenaSize-1 …) */
  arenaSize: number;
  arenas: ArenaDef[];
  historySize: number;
}

export function validateArenaConfig(c: ArenaConfig): string[] {
  const errs: string[] = [];
  const e = c.elo;
  if (!(e.scale > 0)) errs.push('elo.scale muss > 0 sein');
  if (!(e.winMin <= e.winMax && e.lossMin <= e.lossMax)) errs.push('elo: Minimum größer als Maximum');
  if (!(c.arenaSize > 0)) errs.push('arenaSize muss > 0 sein');
  if (c.arenas.length < 1) errs.push('arenas: mindestens eine Arena');
  for (const a of c.arenas) if (!a.name || !/^#[0-9a-fA-F]{6}$/.test(a.accent)) errs.push(`Arena '${a.name}': Name oder Farbe ungültig`);
  return errs;
}

let cached: ArenaConfig | null = null;
export function getArenaConfig(): ArenaConfig {
  if (!cached) {
    const c = arenaJson as unknown as ArenaConfig;
    const errs = validateArenaConfig(c);
    if (errs.length) throw new Error('Arena-Konfiguration fehlerhaft:\n' + errs.join('\n'));
    cached = c;
  }
  return cached;
}

/** '#rrggbb' -> 0xrrggbb */
export function hexColor(s: string): number {
  return parseInt(s.slice(1), 16);
}
