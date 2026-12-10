// Fortschritt im Arenenmodus (ELO, Statistiken, Verlauf) und Abbruch-Marker.
// Reine Logik; gespeichert wird über eine austauschbare Schlüssel-Wert-Ablage (localStorage oder Test-Speicher).
import { getArenaConfig } from './arenaConfig';
import { applyElo, arenaChange, arenaOf, eloDelta, type ArenaChange } from './elo';

export interface ArenaStats {
  elo: number;
  recordElo: number;
  highestArena: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
  bestStreak: number;
  tournamentsPlayed: number;
  tournamentsWon: number;
}

export type MatchKind = 'ladder' | 'tournament';
export type Outcome = 'win' | 'loss' | 'draw';

export interface HistoryEntry {
  /** Zeitpunkt (ms seit 1970) */
  t: number;
  kind: MatchKind;
  opponent: string;
  oppElo: number;
  outcome: Outcome;
  delta: number;
  /** Zusatz, z. B. "Halbfinale 2:1" */
  label?: string;
}

export interface ArenaProgress {
  version: 1;
  stats: ArenaStats;
  history: HistoryEntry[];
  /** Zuletzt gespielter Ladder-Bot (nicht zweimal hintereinander) */
  lastOpponentId: string | null;
  /** Namen der letzten Turniere (keine Wiederholung) */
  recentTournamentNames: string[];
}

export function defaultStats(): ArenaStats {
  const e = getArenaConfig().elo.start;
  return { elo: e, recordElo: e, highestArena: arenaOf(e), wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0, tournamentsPlayed: 0, tournamentsWon: 0 };
}

export function defaultProgress(): ArenaProgress {
  return { version: 1, stats: defaultStats(), history: [], lastOpponentId: null, recentTournamentNames: [] };
}

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export function normalizeProgress(raw: unknown): ArenaProgress {
  const d = defaultProgress();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Partial<ArenaProgress>;
  const s = (r.stats ?? {}) as Partial<ArenaStats>;
  const stats: ArenaStats = {
    elo: Math.max(0, num(s.elo, d.stats.elo)),
    recordElo: 0,
    highestArena: 1,
    wins: Math.max(0, num(s.wins, 0)),
    losses: Math.max(0, num(s.losses, 0)),
    draws: Math.max(0, num(s.draws, 0)),
    streak: Math.max(0, num(s.streak, 0)),
    bestStreak: Math.max(0, num(s.bestStreak, 0)),
    tournamentsPlayed: Math.max(0, num(s.tournamentsPlayed, 0)),
    tournamentsWon: Math.max(0, num(s.tournamentsWon, 0)),
  };
  stats.recordElo = Math.max(stats.elo, num(s.recordElo, 0));
  stats.highestArena = Math.max(arenaOf(stats.recordElo), num(s.highestArena, 1));
  return {
    version: 1,
    stats,
    history: Array.isArray(r.history) ? r.history.slice(0, getArenaConfig().historySize) : [],
    lastOpponentId: typeof r.lastOpponentId === 'string' ? r.lastOpponentId : null,
    recentTournamentNames: Array.isArray(r.recentTournamentNames) ? r.recentTournamentNames.filter((x) => typeof x === 'string').slice(-10) : [],
  };
}

export interface RatedResult {
  before: number;
  after: number;
  /** tatsächliche Änderung des Spielers (nach Untergrenze) */
  delta: number;
  /** Änderung des Gegners (spiegelbildlich, nach Untergrenze) */
  oppAfter: number;
  change: ArenaChange;
}

/**
 * Trägt ein entschiedenes Ladder-Match oder eine entschiedene Turnierserie ein: ELO, Statistik, Verlauf.
 * Unentschieden (nur Bo1 möglich): keine ELO-Änderung.
 */
export function recordResult(
  p: ArenaProgress,
  r: { kind: MatchKind; opponent: string; oppElo: number; outcome: Outcome; label?: string; t?: number },
): RatedResult {
  const s = p.stats;
  const before = s.elo;
  let delta = 0;
  let oppAfter = r.oppElo;
  if (r.outcome !== 'draw') {
    const won = r.outcome === 'win';
    const raw = eloDelta(before, r.oppElo, won);
    const res = applyElo(before, raw);
    delta = res.delta;
    oppAfter = applyElo(r.oppElo, -raw).elo;
    s.elo = res.elo;
  }
  if (r.outcome === 'win') {
    s.wins++;
    s.streak++;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
  } else if (r.outcome === 'loss') {
    s.losses++;
    s.streak = 0;
  } else {
    s.draws++;
  }
  s.recordElo = Math.max(s.recordElo, s.elo);
  s.highestArena = Math.max(s.highestArena, arenaOf(s.elo));
  p.history.unshift({ t: r.t ?? Date.now(), kind: r.kind, opponent: r.opponent, oppElo: r.oppElo, outcome: r.outcome, delta, label: r.label });
  p.history.length = Math.min(p.history.length, getArenaConfig().historySize);
  return { before, after: s.elo, delta, oppAfter, change: arenaChange(before, s.elo) };
}

/** Siegesquote in Prozent (null ohne Spiele). */
export function winRate(s: ArenaStats): number | null {
  const n = s.wins + s.losses + s.draws;
  return n > 0 ? Math.round((s.wins / n) * 100) : null;
}

// ---------------------------------------------------------------- Speicher

/** Schlüssel-Wert-Ablage (localStorage erfüllt diese Schnittstelle). */
export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Speicher-Schlüssel – getrennt vom bisherigen Spielstand (knochenkrone.save.v1). */
export const KEYS = {
  progress: 'knochenkrone.arena.v1',
  profile: 'knochenkrone.profile.v1',
  bots: 'knochenkrone.bots.v1',
  tournament: 'knochenkrone.tournament.v1',
  trophies: 'knochenkrone.trophies.v1',
  abort: 'knochenkrone.abort.v1',
} as const;

/** Abbruch-Marker: wird beim Start einer Map gesetzt und nach ihrem Ende gelöscht. */
export type AbortMarker =
  | { kind: 'ladder'; botId: string; opponent: string; oppElo: number; t: number }
  | { kind: 'tournament'; tournamentId: string; round: number; series: number; map: number; t: number };

/** Kleine Hülle um die Ablage: JSON lesen und schreiben, Fehler ignorieren. */
export class JsonStore {
  constructor(readonly kv: KeyValue) {}

  read<T>(key: string): T | null {
    try {
      const raw = this.kv.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  write(key: string, value: unknown): void {
    try {
      this.kv.setItem(key, JSON.stringify(value));
    } catch {
      // Speicher voll oder gesperrt – ignorieren
    }
  }

  remove(key: string): void {
    try {
      this.kv.removeItem(key);
    } catch {
      // ignorieren
    }
  }

  loadProgress(): ArenaProgress {
    return normalizeProgress(this.read(KEYS.progress));
  }

  saveProgress(p: ArenaProgress): void {
    this.write(KEYS.progress, p);
  }

  setAbortMarker(m: AbortMarker): void {
    this.write(KEYS.abort, m);
  }

  clearAbortMarker(): void {
    this.remove(KEYS.abort);
  }

  /** Liest den Marker und löscht ihn sofort (damit eine abgebrochene Map genau einmal zählt). */
  takeAbortMarker(): AbortMarker | null {
    const m = this.read<AbortMarker>(KEYS.abort);
    this.remove(KEYS.abort);
    return m && (m.kind === 'ladder' || m.kind === 'tournament') ? m : null;
  }
}

/** Speicher im Arbeitsspeicher (für Tests). */
export class MemoryKV implements KeyValue {
  readonly data = new Map<string, string>();
  getItem(k: string): string | null {
    return this.data.has(k) ? this.data.get(k)! : null;
  }
  setItem(k: string, v: string): void {
    this.data.set(k, v);
  }
  removeItem(k: string): void {
    this.data.delete(k);
  }
}
