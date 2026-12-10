// Ablauf der Arena- und Turnier-Matches zwischen Menü, Match und Ergebnis (ohne Zeichnen).
import { arenaName, arenaOf } from '../logic/ladder/elo';
import type { AbortMarker } from '../logic/ladder/arenaState';
import type { AvatarData, EmblemData } from '../logic/ladder/identity';
import { newSeries, type BestOf, type SeriesState } from '../logic/ladder/series';
import { opponentOf, playerSeries, playerSide, roundName, type Prestige } from '../logic/ladder/tournament';
import type { Team } from '../logic/types';
import { arena } from './arenaStorage';

export interface Fighter {
  name: string;
  avatar: AvatarData;
  emblem: EmblemData | null;
  elo: number;
}

/** Alles, was ein Arena- oder Turnier-Match über Gegner, Map und Serie wissen muss. */
export interface ArenaMatchCtx {
  kind: 'ladder' | 'tournament';
  /** Map-Thema (1..10) */
  map: number;
  bestOf: BestOf;
  /** Stand der Serie vor dieser Map (Seite A/B wie im Bracket) */
  series: SeriesState;
  playerSide: Team;
  player: Fighter;
  opponent: Fighter & { id: string; deck: string[] };
  tournament?: { id: string; name: string; prestige: Prestige; round: number; roundName: string };
}

export function mapLabel(n: number): string {
  return `${arenaName(n)}`;
}

/** Neues Ladder-Match (Bo1) gegen den passenden Bot aus dem Pool, auf der Map der aktuellen Arena. */
export function ladderMatch(): ArenaMatchCtx | null {
  const svc = arena();
  const profile = svc.profile();
  if (!profile) return null;
  const opp = svc.findLadderOpponent();
  const elo = svc.progress.stats.elo;
  const map = arenaOf(elo);
  return {
    kind: 'ladder',
    map,
    bestOf: 1,
    series: newSeries(1, svc.rng, map),
    playerSide: 0,
    player: { name: profile.name, avatar: profile.avatar, emblem: null, elo },
    opponent: { id: opp.bot.id, name: opp.bot.name, avatar: opp.bot.avatar, emblem: opp.bot.emblem, elo: opp.bot.elo, deck: [...opp.archetype.deck] },
  };
}

/** Nächste Map der laufenden Turnierserie (null, wenn keine offen ist). */
export function tournamentMatch(): ArenaMatchCtx | null {
  const svc = arena();
  const t = svc.tournament();
  const profile = svc.profile();
  if (!t || t.status !== 'active' || !profile) return null;
  const s = playerSeries(t);
  if (!s) return null;
  const opp = opponentOf(t, s);
  return {
    kind: 'tournament',
    map: s.maps[s.winners.length] ?? 1,
    bestOf: s.bestOf,
    series: { bestOf: s.bestOf, maps: [...s.maps], winners: [...s.winners] },
    playerSide: playerSide(t, s),
    player: { name: profile.name, avatar: profile.avatar, emblem: null, elo: svc.progress.stats.elo },
    opponent: { id: opp.id, name: opp.name, avatar: opp.avatar, emblem: opp.emblem, elo: opp.elo, deck: [...(opp.deck ?? [])] },
    tournament: { id: t.id, name: t.name, prestige: t.prestige, round: t.round, roundName: roundName(t.round) },
  };
}

/** Marker für den Map-Start (abgebrochene Map = Niederlage beim nächsten Start). */
export function abortMarkerFor(ctx: ArenaMatchCtx): AbortMarker {
  if (ctx.kind === 'ladder') return { kind: 'ladder', botId: ctx.opponent.id, opponent: ctx.opponent.name, oppElo: ctx.opponent.elo, t: Date.now() };
  return { kind: 'tournament', tournamentId: ctx.tournament!.id, round: ctx.tournament!.round, series: 0, map: ctx.series.winners.length, t: Date.now() };
}
