// Turniere: 8 Teilnehmer (Spieler + 7 Bots), K.-o.-System mit Viertelfinale, Halbfinale und Finale.
// Bot-Serien untereinander werden ohne Darstellung per ELO-Wahrscheinlichkeit simuliert.
import type { Rng } from '../rng';
import type { Team } from '../types';
import { getArenaConfig, type ArchetypeDef, type PrestigeDef } from './arenaConfig';
import { randomAvatar, randomEmblem, uniqueName, type AvatarData, type EmblemData } from './identity';
import { isDecided, newSeries, seriesScore, seriesWinner, simulateSeries, type BestOf, type SeriesState } from './series';

export type Prestige = 1 | 2 | 3 | 4;

export interface Participant {
  id: string;
  name: string;
  avatar: AvatarData;
  emblem: EmblemData | null;
  elo: number;
  isPlayer: boolean;
  /** Deck-Archetyp (nur Bots) */
  archetype: string | null;
  archetypeName: string | null;
  deck: string[] | null;
}

export interface BracketSeries extends SeriesState {
  /** Teilnehmer-Indizes: a = Seite A (oben im Baum), b = Seite B */
  a: number;
  b: number;
  /** ELO wurde für diese Serie bereits angewendet (nur Serien des Spielers) */
  eloApplied?: boolean;
  /** ELO-Änderung des Spielers in dieser Serie */
  eloDelta?: number;
}

export type TournamentStatus = 'preview' | 'active' | 'eliminated' | 'champion';

export interface Tournament {
  version: 1;
  id: string;
  name: string;
  prestige: Prestige;
  createdAt: number;
  participants: Participant[];
  /** Runden: [Viertelfinale (4), Halbfinale (2), Finale (1)] – spätere Runden entstehen, sobald die vorige fertig ist */
  rounds: BracketSeries[][];
  /** aktuelle Runde des Spielers */
  round: number;
  status: TournamentStatus;
  /** Runde, in der der Spieler ausgeschieden ist */
  eliminatedIn: number | null;
}

export function prestigeDef(p: Prestige): PrestigeDef {
  return getArenaConfig().tournament.prestige[p - 1];
}

export function roundName(r: number): string {
  return getArenaConfig().tournament.roundNames[r] ?? `Runde ${r + 1}`;
}

/** Format einer Runde: Viertel- und Halbfinale Bo3, Finale nach Prestige (1–2: Bo3, 3–4: Bo5). */
export function roundBestOf(prestige: Prestige, round: number): BestOf {
  const t = getArenaConfig().tournament;
  return (round >= t.roundNames.length - 1 ? prestigeDef(prestige).finalBestOf : t.seriesBestOf) as BestOf;
}

/** Prestige: Basis aus der Arena, mit 30 % +1 und 20 % −1, begrenzt auf 1..4. */
export function rollPrestige(arena: number, rng: Rng): Prestige {
  const t = getArenaConfig().tournament;
  const base = t.prestigeByArena[Math.min(t.prestigeByArena.length, Math.max(1, arena)) - 1];
  const r = rng.next();
  let p = base;
  if (r < t.upChance) p++;
  else if (r < t.upChance + t.downChance) p--;
  return Math.min(4, Math.max(1, p)) as Prestige;
}

/** Turniername: [Ort] + [Typ nach Prestige], nicht unter den letzten Namen. */
export function tournamentName(prestige: Prestige, rng: Rng, recent: string[]): string {
  const t = getArenaConfig().tournament;
  const type = prestigeDef(prestige).type;
  for (let i = 0; i < 200; i++) {
    const name = `${rng.pick(t.places)} ${type}`;
    if (!recent.includes(name)) return name;
  }
  const free = t.places.map((p) => `${p} ${type}`).find((n) => !recent.includes(n));
  return free ?? `${rng.pick(t.places)} ${type}`;
}

/** Archetypen für die 7 Bots: mindestens minArchetypes verschiedene, Stufen nach Prestige. */
export function pickArchetypes(prestige: Prestige, count: number, rng: Rng): ArchetypeDef[] {
  const c = getArenaConfig();
  const tiers = prestigeDef(prestige).archetypeTiers;
  const pool = c.archetypes.filter((a) => tiers.includes(a.tier));
  const byId = new Map<string, ArchetypeDef[]>();
  for (const a of pool) byId.set(a.id, [...(byId.get(a.id) ?? []), a]);
  const ids = rng.shuffle([...byId.keys()]);
  const out: ArchetypeDef[] = [];
  const need = Math.min(c.tournament.minArchetypes, ids.length);
  for (let i = 0; i < need; i++) out.push(rng.pick(byId.get(ids[i])!));
  while (out.length < count) out.push(rng.pick(pool));
  return rng.shuffle(out);
}

export interface PlayerEntry {
  name: string;
  avatar: AvatarData;
  elo: number;
}

/** Erzeugt ein neues Turnier (Vorschau) mit neuen, nur für dieses Turnier erzeugten Bots. */
export function generateTournament(rng: Rng, player: PlayerEntry, arena: number, recentNames: string[], now = Date.now()): Tournament {
  const prestige = rollPrestige(arena, rng);
  const def = prestigeDef(prestige);
  const name = tournamentName(prestige, rng, recentNames);
  const taken = new Set<string>([player.name]);
  const arches = pickArchetypes(prestige, 7, rng);
  const bots: Participant[] = arches.map((a, i) => {
    const elo = Math.max(0, Math.round(player.elo + def.eloBonus + rng.range(-def.spread, def.spread)));
    return {
      id: `t${i + 1}`,
      name: uniqueName(rng, taken),
      avatar: randomAvatar(rng),
      emblem: randomEmblem(rng),
      elo,
      isPlayer: false,
      archetype: a.id,
      archetypeName: a.name,
      deck: [...a.deck],
    };
  });
  const me: Participant = { id: 'p', name: player.name, avatar: { ...player.avatar }, emblem: null, elo: player.elo, isPlayer: true, archetype: null, archetypeName: null, deck: null };
  // Zufällige Auslosung
  const participants = rng.shuffle([me, ...bots]);
  const qf: BracketSeries[] = [];
  for (let i = 0; i < 4; i++) qf.push({ ...newSeries(roundBestOf(prestige, 0), rng), a: i * 2, b: i * 2 + 1 });
  return {
    version: 1,
    id: `${now.toString(36)}${rng.int(1e6).toString(36)}`,
    name,
    prestige,
    createdAt: now,
    participants,
    rounds: [qf],
    round: 0,
    status: 'preview',
    eliminatedIn: null,
  };
}

export function playerIndex(t: Tournament): number {
  return t.participants.findIndex((p) => p.isPlayer);
}

/** Aktuelle Serie des Spielers (oder null, wenn ausgeschieden/fertig). */
export function playerSeries(t: Tournament): BracketSeries | null {
  if (t.status !== 'active' && t.status !== 'preview') return null;
  const me = playerIndex(t);
  return t.rounds[t.round]?.find((s) => s.a === me || s.b === me) ?? null;
}

/** Seite des Spielers in einer Serie (0 = A, 1 = B). */
export function playerSide(t: Tournament, s: BracketSeries): Team {
  return s.a === playerIndex(t) ? 0 : 1;
}

export function opponentOf(t: Tournament, s: BracketSeries): Participant {
  return t.participants[playerSide(t, s) === 0 ? s.b : s.a];
}

export function seriesWinnerIndex(s: BracketSeries): number | null {
  const w = seriesWinner(s);
  return w === null ? null : w === 0 ? s.a : s.b;
}

/** Simuliert alle offenen Bot-Serien einer Runde. */
export function simulateRound(t: Tournament, r: number, rng: Rng): void {
  const me = playerIndex(t);
  for (const s of t.rounds[r] ?? []) {
    if (isDecided(s)) continue;
    if (s.a === me || s.b === me) continue;
    simulateSeries(s, t.participants[s.a].elo, t.participants[s.b].elo, rng);
  }
}

/** Legt die nächste Runde an, sobald alle Serien der Runde entschieden sind. */
function buildNextRound(t: Tournament, r: number, rng: Rng): boolean {
  const cur = t.rounds[r];
  if (!cur || cur.length < 2 || !cur.every(isDecided) || t.rounds[r + 1]) return false;
  const next: BracketSeries[] = [];
  for (let i = 0; i < cur.length; i += 2) {
    next.push({ ...newSeries(roundBestOf(t.prestige, r + 1), rng), a: seriesWinnerIndex(cur[i])!, b: seriesWinnerIndex(cur[i + 1])! });
  }
  t.rounds.push(next);
  return true;
}

/** Spielt das Turnier ohne den Spieler zu Ende (nach dem Ausscheiden). */
export function simulateToEnd(t: Tournament, rng: Rng): void {
  for (let r = 0; r < 3; r++) {
    if (!t.rounds[r]) break;
    simulateRound(t, r, rng);
    buildNextRound(t, r, rng);
  }
}

export interface MapOutcome {
  /** Serie entschieden? */
  decided: boolean;
  /** Spieler hat die Serie gewonnen (nur wenn entschieden) */
  won: boolean;
  series: BracketSeries;
  /** Runde, in der die Serie gespielt wurde */
  round: number;
}

/**
 * Trägt eine Map der Spieler-Serie ein. Ist die Serie entschieden, wird die Runde zu Ende simuliert und
 * das Turnier weitergeführt (nächste Runde, ausgeschieden oder Turniersieg).
 */
export function recordPlayerMap(t: Tournament, playerWon: boolean, rng: Rng): MapOutcome {
  const s = playerSeries(t);
  if (!s || t.status !== 'active') throw new Error('Keine laufende Serie');
  const side = playerSide(t, s);
  s.winners.push(playerWon ? side : ((1 - side) as Team));
  const round = t.round;
  if (!isDecided(s)) return { decided: false, won: false, series: s, round };
  const won = seriesWinner(s) === side;
  simulateRound(t, round, rng);
  if (!won) {
    t.status = 'eliminated';
    t.eliminatedIn = round;
    simulateToEnd(t, rng);
  } else if (round >= 2) {
    t.status = 'champion';
  } else {
    buildNextRound(t, round, rng);
    t.round = round + 1;
  }
  return { decided: true, won, series: s, round };
}

/** "2:1" aus Sicht des Spielers. */
export function playerScoreText(t: Tournament, s: BracketSeries): string {
  const [a, b] = seriesScore(s);
  return playerSide(t, s) === 0 ? `${a}:${b}` : `${b}:${a}`;
}

/** Prüft ein gespeichertes Turnier grob (null = verwerfen). */
export function normalizeTournament(raw: unknown): Tournament | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Tournament;
  if (t.version !== 1 || !Array.isArray(t.participants) || t.participants.length !== 8 || !Array.isArray(t.rounds) || !t.rounds.length) return null;
  if (!['preview', 'active', 'eliminated', 'champion'].includes(t.status)) return null;
  if (t.participants.filter((p) => p.isPlayer).length !== 1) return null;
  return t;
}

// ---------------------------------------------------------------- Trophäen

export interface Trophy {
  id: string;
  name: string;
  prestige: Prestige;
  /** Zeitpunkt des Turniersiegs */
  date: number;
  /** Komplettes Playoff-Bracket (Teilnehmer und alle 7 Serien mit Map-Ergebnissen) */
  bracket: { participants: Participant[]; rounds: BracketSeries[][] };
}

/** Trophäe nur bei Turniersieg; enthält das komplette Bracket. */
export function trophyFor(t: Tournament, now = Date.now()): Trophy | null {
  if (t.status !== 'champion') return null;
  return {
    id: t.id,
    name: t.name,
    prestige: t.prestige,
    date: now,
    bracket: JSON.parse(JSON.stringify({ participants: t.participants, rounds: t.rounds })),
  };
}
