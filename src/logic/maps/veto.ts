// Map-Veto vor Turnierserien (Bo3/Bo5). Reine, deterministische Logik ohne Darstellung.
// Seite A (Gewinner des Münzwurfs) beginnt; die Zugfolge steht in der Konfiguration (arena.json → mapVeto.steps).
// Alle Zufallsentscheidungen (Münzwurf, Zeitlimit, Bot-Züge) laufen über einen eigenen Zufallsgenerator,
// der aus dem Seed der Veto-Phase und der Zugnummer entsteht – so ist alles nach einem Neustart reproduzierbar.
import { Rng } from '../rng';
import type { Team } from '../types';
import { getArenaConfig, type VetoAction, type VetoSide } from '../ladder/arenaConfig';
import type { MapStat } from './mapPrefs';

export interface VetoMove {
  map: number;
  action: VetoAction;
  /** Seite im Bracket (0 = a, 1 = b), die den Zug gemacht hat */
  team: Team;
  /** Zug lief per Zeitlimit automatisch */
  auto?: boolean;
}

export interface VetoState {
  bestOf: 3 | 5;
  /** Map-Pool des Turniers (7 Maps) */
  pool: number[];
  /** Seed dieser Veto-Phase */
  seed: number;
  /** Bracket-Seite, die den Münzwurf gewonnen hat (= Seite A, beginnt) */
  first: Team;
  moves: VetoMove[];
}

export interface VetoStep {
  index: number;
  side: VetoSide;
  team: Team;
  action: VetoAction;
}

export function vetoSteps(bestOf: 3 | 5): [VetoSide, VetoAction][] {
  return getArenaConfig().mapVeto.steps[String(bestOf)];
}

/** Stabiler 32-Bit-Hash (FNV-1a) für Seeds und Bot-Vorlieben. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Münzwurf: welche Bracket-Seite beginnt (deterministisch aus dem Seed). */
export function coinFlip(seed: number): Team {
  return new Rng(hashString(`coin/${seed}`)).chance(0.5) ? 0 : 1;
}

export function newVeto(pool: number[], bestOf: 3 | 5, seed: number): VetoState {
  const n = getArenaConfig().mapVeto.poolSize;
  if (pool.length !== n || new Set(pool).size !== n) throw new Error('Ungültiger Map-Pool');
  return { bestOf, pool: [...pool], seed: seed >>> 0, first: coinFlip(seed), moves: [] };
}

/** Bracket-Seite zu Veto-Seite A/B */
export function teamOf(v: VetoState, side: VetoSide): Team {
  return side === 'A' ? v.first : ((1 - v.first) as Team);
}

/** Nächster Zug (null = Phase fertig). */
export function nextStep(v: VetoState): VetoStep | null {
  const steps = vetoSteps(v.bestOf);
  const i = v.moves.length;
  if (i >= steps.length) return null;
  const [side, action] = steps[i];
  return { index: i, side, team: teamOf(v, side), action };
}

export function isVetoComplete(v: VetoState): boolean {
  return nextStep(v) === null;
}

/** Noch freie Maps (weder gesperrt noch gewählt), in Pool-Reihenfolge. */
export function remainingMaps(v: VetoState): number[] {
  const used = new Set(v.moves.map((m) => m.map));
  return v.pool.filter((m) => !used.has(m));
}

export function bannedMaps(v: VetoState): VetoMove[] {
  return v.moves.filter((m) => m.action === 'ban');
}

export function pickedMaps(v: VetoState): VetoMove[] {
  return v.moves.filter((m) => m.action === 'pick');
}

/** Prüft einen Zug ohne ihn auszuführen (null = gültig, sonst Grund). */
export function moveError(v: VetoState, map: number, team: Team): string | null {
  const step = nextStep(v);
  if (!step) return 'Veto ist beendet';
  if (step.team !== team) return 'Nicht am Zug';
  if (!v.pool.includes(map)) return 'Map nicht im Pool';
  const used = v.moves.find((m) => m.map === map);
  if (used) return used.action === 'ban' ? 'Map ist gesperrt' : 'Map ist schon gewählt';
  return null;
}

/** Führt einen Zug aus (wirft bei ungültigen Zügen). */
export function applyMove(v: VetoState, map: number, team: Team, auto = false): VetoMove {
  const err = moveError(v, map, team);
  if (err) throw new Error(err);
  const step = nextStep(v)!;
  const mv: VetoMove = { map, action: step.action, team };
  if (auto) mv.auto = true;
  v.moves.push(mv);
  return mv;
}

/** Decider-Map: die am Ende verbleibende Map (null, solange die Phase läuft). */
export function deciderMap(v: VetoState): number | null {
  if (!isVetoComplete(v)) return null;
  const rest = remainingMaps(v);
  return rest.length === 1 ? rest[0] : null;
}

/** Spielreihenfolge: gewählte Maps in Wahl-Reihenfolge, zuletzt die Decider-Map. */
export function playOrder(v: VetoState): number[] {
  const d = deciderMap(v);
  if (d === null) throw new Error('Veto ist noch nicht beendet');
  return [...pickedMaps(v).map((m) => m.map), d];
}

/** Eigener Zufallsgenerator für den aktuellen Zug (abhängig von Seed und Zugnummer). */
export function moveRng(v: VetoState, salt = ''): Rng {
  return new Rng(hashString(`veto/${v.seed}/${v.moves.length}/${salt}`));
}

/** Zeitlimit abgelaufen: zufällige freie Map. */
export function randomMove(v: VetoState): number {
  return moveRng(v, 'zeit').pick(remainingMaps(v));
}

/** Feste Map-Vorlieben eines Bots (-1 … 1 je Map), dauerhaft aus seiner Kennung. */
export function botPreferences(botKey: string, maps: number[]): Record<number, number> {
  const rng = new Rng(hashString(`vorliebe/${botKey}`));
  const out: Record<number, number> = {};
  for (const m of [...maps].sort((a, b) => a - b)) out[m] = rng.range(-1, 1);
  return out;
}

/** Wie konsequent der Bot entscheidet (0..1): je höher die ELO, desto konsequenter. */
export function botConsistency(elo: number): number {
  const c = getArenaConfig().mapVeto.consistency;
  const t = Math.max(0, Math.min(1, (elo - c.minElo) / Math.max(1, c.maxElo - c.minElo)));
  return c.low + (c.high - c.low) * t;
}

/** Stärke des Spielers auf einer Map (-1 … 1); 0, solange weniger als minGames Spiele vorliegen. */
export function playerStrength(stat: MapStat | undefined): number {
  const min = getArenaConfig().mapVeto.minGames;
  if (!stat || stat.played < min) return 0;
  return (stat.won / stat.played - 0.5) * 2;
}

export interface BotInfo {
  /** dauerhafte Kennung (z. B. Turnier-ID/Bot-ID) */
  key: string;
  elo: number;
}

/** Bewertung einer Map für den aktuellen Bot-Zug (höher = lieber). */
export function botScore(action: VetoAction, map: number, prefs: Record<number, number>, stats: Record<number, MapStat>): number {
  const c = getArenaConfig().mapVeto;
  const strong = playerStrength(stats[map]);
  const pref = prefs[map] ?? 0;
  // Sperren: Maps, auf denen der Spieler stark ist und die der Bot nicht mag.
  // Wählen: Maps, auf denen der Spieler schwach ist und die der Bot mag.
  return action === 'ban' ? c.statWeight * strong - c.prefWeight * pref : -c.statWeight * strong + c.prefWeight * pref;
}

/** Bot-Zug: deterministisch bei gleichem Seed, nutzt Bilanz des Spielers und eigene Vorlieben. */
export function botMove(v: VetoState, bot: BotInfo, playerStats: Record<number, MapStat>): number {
  const step = nextStep(v);
  if (!step) throw new Error('Veto ist beendet');
  const rest = remainingMaps(v);
  const rng = moveRng(v, `bot/${bot.key}`);
  if (!rng.chance(botConsistency(bot.elo))) return rng.pick(rest);
  const prefs = botPreferences(bot.key, v.pool);
  let best = rest[0];
  let bestScore = -Infinity;
  for (const m of rest) {
    const s = botScore(step.action, m, prefs, playerStats);
    if (s > bestScore) {
      best = m;
      bestScore = s;
    }
  }
  return best;
}

/** Füllt eine offene Veto-Phase mit Zufallszügen auf (z. B. Serie aufgegeben oder abgebrochen). */
export function autoComplete(v: VetoState): void {
  while (!isVetoComplete(v)) applyMove(v, randomMove(v), nextStep(v)!.team, true);
}

/** Prüft einen gespeicherten Veto-Zustand (null = ungültig). */
export function normalizeVeto(raw: unknown): VetoState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as VetoState;
  if (r.bestOf !== 3 && r.bestOf !== 5) return null;
  if (!Array.isArray(r.pool) || r.pool.length !== getArenaConfig().mapVeto.poolSize) return null;
  if (typeof r.seed !== 'number' || (r.first !== 0 && r.first !== 1) || !Array.isArray(r.moves)) return null;
  // Züge erneut prüfen; ein ungültiger Zug beendet die Übernahme
  const v: VetoState = { bestOf: r.bestOf, pool: [...r.pool], seed: r.seed, first: r.first, moves: [] };
  for (const m of r.moves) {
    if (!m || moveError(v, m.map, m.team) !== null) break;
    applyMove(v, m.map, m.team, !!m.auto);
  }
  return v;
}
