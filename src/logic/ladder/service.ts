// Ablauf des Arenenmodus ohne Darstellung: Gegnersuche, Ergebnisse eintragen, Abbruch-Marker auswerten.
import { Rng } from '../rng';
import { KEYS, recordResult, type AbortMarker, type ArenaProgress, type JsonStore, type Outcome, type RatedResult } from './arenaState';
import { createBotPool, findOpponent, normalizePool, setBotElo, type PoolBot } from './botPool';
import { archetypeForElo, botSetupForElo, type EloBotSetup } from './botStrength';
import type { ArchetypeDef } from './arenaConfig';
import { defaultProfile, normalizeProfile, validateName, type PlayerProfile } from './profile';
import { arenaOf } from './elo';
import { getArenaConfig } from './arenaConfig';
import {
  applyVetoResult,
  generateTournament,
  normalizeTournament,
  opponentOf,
  playerScoreText,
  playerSeries,
  recordPlayerMap,
  roundName,
  simulateToEnd,
  trophyFor,
  type MapOutcome,
  type Tournament,
  type Trophy,
} from './tournament';
import { applyMove, type VetoMove } from '../maps/veto';
import type { Team } from '../types';

/** Alles, was ein Ladder-Match über den Gegner braucht. */
export interface LadderOpponent {
  bot: PoolBot;
  setup: EloBotSetup;
  archetype: ArchetypeDef;
}

export class ArenaService {
  progress: ArenaProgress;
  private pool: PoolBot[] | null = null;
  rng: Rng;

  constructor(
    readonly store: JsonStore,
    seed?: number,
  ) {
    this.progress = store.loadProgress();
    this.rng = new Rng(seed ?? Math.floor(Math.random() * 1e9));
  }

  saveProgress(): void {
    this.store.saveProgress(this.progress);
  }

  // ---------------------------------------------------------------- Bot-Pool

  /** Pool laden; beim ersten Start zufällig erzeugen und dauerhaft speichern. */
  bots(): PoolBot[] {
    if (this.pool) return this.pool;
    const stored = normalizePool(this.store.read(KEYS.bots));
    if (stored) this.pool = stored;
    else {
      this.pool = createBotPool(this.rng);
      this.saveBots();
    }
    return this.pool;
  }

  saveBots(): void {
    if (this.pool) this.store.write(KEYS.bots, this.pool);
  }

  /** Gegnersuche für ein Ladder-Match (Bo1). */
  findLadderOpponent(): LadderOpponent {
    const bot = findOpponent(this.bots(), this.progress.stats.elo, this.progress.lastOpponentId, this.rng);
    this.progress.lastOpponentId = bot.id;
    this.saveProgress();
    return { bot, setup: botSetupForElo(bot.elo), archetype: archetypeForElo(bot.elo, this.rng) };
  }

  // ---------------------------------------------------------------- Marker

  /** Map-Start: Marker setzen (zählt als Niederlage, falls die App mittendrin beendet wird). */
  markStart(m: AbortMarker): void {
    this.store.setAbortMarker(m);
  }

  /** Map-Ende (regulär oder aufgegeben): Marker löschen. */
  markEnd(): void {
    this.store.clearAbortMarker();
  }

  // ---------------------------------------------------------------- Ladder

  /** Ladder-Match (Bo1) eintragen; die ELO des Bots ändert sich spiegelbildlich. */
  recordLadder(botId: string, opponent: string, oppElo: number, outcome: Outcome): RatedResult {
    const r = recordResult(this.progress, { kind: 'ladder', opponent, oppElo, outcome });
    this.saveProgress();
    const pool = this.bots();
    if (pool.some((b) => b.id === botId)) {
      setBotElo(pool, botId, r.oppAfter);
      this.saveBots();
    }
    return r;
  }

  /**
   * Beim App-Start: Gibt es einen Marker, zählt die abgebrochene Map genau einmal als Niederlage.
   */
  resolveAbort(): { marker: AbortMarker; result: RatedResult | null } | null {
    const marker = this.store.takeAbortMarker();
    if (!marker) return null;
    let result: RatedResult | null = null;
    if (marker.kind === 'ladder') result = this.recordLadder(marker.botId, marker.opponent, marker.oppElo, 'loss');
    else {
      const t = this.tournament();
      const s = t ? playerSeries(t) : null;
      // nur, wenn genau diese Map noch offen ist
      if (t && s && t.status === 'active' && t.id === marker.tournamentId && t.round === marker.round && s.winners.length === marker.map) {
        result = this.recordTournamentMap(false).rated;
      }
    }
    return { marker, result };
  }

  // ---------------------------------------------------------------- Turniere

  private activeTournament: Tournament | null | undefined;

  /** Das eine gespeicherte Turnier (Vorschau, laufend oder beendet) oder null. */
  tournament(): Tournament | null {
    if (this.activeTournament === undefined) this.activeTournament = normalizeTournament(this.store.read(KEYS.tournament));
    return this.activeTournament;
  }

  saveTournament(): void {
    if (this.activeTournament) this.store.write(KEYS.tournament, this.activeTournament);
    else this.store.remove(KEYS.tournament);
  }

  /** Neues zufälliges Turnier als Vorschau ("Neu würfeln" erzeugt ein anderes). */
  newTournament(now = Date.now()): Tournament {
    const profile = this.profile() ?? this.suggestProfile();
    const p = this.progress;
    const t = generateTournament(this.rng, { name: profile.name, avatar: profile.avatar, elo: p.stats.elo }, arenaOf(p.stats.elo), p.recentTournamentNames, now);
    p.recentTournamentNames.push(t.name);
    const keep = getArenaConfig().tournament.recentNames;
    if (p.recentTournamentNames.length > keep) p.recentTournamentNames.splice(0, p.recentTournamentNames.length - keep);
    this.saveProgress();
    this.activeTournament = t;
    this.saveTournament();
    return t;
  }

  /** "Teilnehmen": Vorschau wird zum laufenden Turnier. */
  joinTournament(): Tournament | null {
    const t = this.tournament();
    if (!t || t.status !== 'preview') return t;
    t.status = 'active';
    this.progress.stats.tournamentsPlayed++;
    this.saveProgress();
    this.saveTournament();
    return t;
  }

  /**
   * Eine Map der aktuellen Turnierserie eintragen. Bei entschiedener Serie wird die ELO genau einmal
   * angewendet (Formel mit der ELO des Serien-Gegners); bei Turniersieg gibt es die Trophäe.
   */
  recordTournamentMap(playerWon: boolean): { outcome: MapOutcome; rated: RatedResult | null; trophy: Trophy | null } {
    const t = this.tournament();
    if (!t) throw new Error('Kein Turnier');
    const series = playerSeries(t)!;
    const opp = opponentOf(t, series);
    const outcome = recordPlayerMap(t, playerWon, this.rng);
    let rated: RatedResult | null = null;
    let trophy: Trophy | null = null;
    if (outcome.decided && !series.eloApplied) {
      series.eloApplied = true;
      rated = recordResult(this.progress, {
        kind: 'tournament',
        opponent: opp.name,
        oppElo: opp.elo,
        outcome: outcome.won ? 'win' : 'loss',
        label: `${roundName(outcome.round)} ${playerScoreText(t, series)}`,
      });
      series.eloDelta = rated.delta;
      if (t.status === 'champion') {
        this.progress.stats.tournamentsWon++;
        trophy = trophyFor(t);
        if (trophy) this.addTrophy(trophy);
      }
      this.saveProgress();
    }
    this.saveTournament();
    return { outcome, rated, trophy };
  }

  /** Ein Zug im Map-Veto der aktuellen Spieler-Serie. Der Zustand wird nach jedem Zug gespeichert. */
  vetoMove(map: number, team: Team, auto = false): VetoMove {
    const t = this.tournament();
    const s = t && t.status === 'active' ? playerSeries(t) : null;
    if (!t || !s || !s.veto) throw new Error('Kein offenes Map-Veto');
    const mv = applyMove(s.veto, map, team, auto);
    applyVetoResult(s);
    this.saveTournament();
    return mv;
  }

  /** "Turnier verlassen": zählt als ausgeschieden. Eine angefangene Serie wird als verloren gewertet. */
  leaveTournament(): RatedResult | null {
    const t = this.tournament();
    if (!t) return null;
    let rated: RatedResult | null = null;
    if (t.status === 'active') {
      const s = playerSeries(t);
      if (s && s.winners.length > 0) {
        // restliche Maps als Niederlage, bis die Serie entschieden ist
        while (t.status === 'active' && playerSeries(t) === s) rated = this.recordTournamentMap(false).rated ?? rated;
      } else {
        t.status = 'eliminated';
        t.eliminatedIn = t.round;
        simulateToEnd(t, this.rng);
      }
    }
    this.activeTournament = null;
    this.saveTournament();
    return rated;
  }

  /** Beendetes Turnier entfernen (z. B. vor "Neues Turnier"). */
  clearTournament(): void {
    this.activeTournament = null;
    this.saveTournament();
  }

  // ---------------------------------------------------------------- Trophäen

  trophies(): Trophy[] {
    const raw = this.store.read<Trophy[]>(KEYS.trophies);
    return Array.isArray(raw) ? raw.filter((t) => t && typeof t.name === 'string' && t.bracket) : [];
  }

  trophyCount(): number {
    return this.trophies().length;
  }

  private addTrophy(t: Trophy): void {
    const list = this.trophies();
    if (list.some((x) => x.id === t.id)) return;
    list.unshift(t);
    this.store.write(KEYS.trophies, list);
  }

  /** "Trophäen löschen" */
  clearTrophies(): void {
    this.store.remove(KEYS.trophies);
  }

  // ---------------------------------------------------------------- Profil

  /** Gespeichertes Profil oder null (dann erscheint die Einrichtung). */
  profile(): PlayerProfile | null {
    return normalizeProfile(this.store.read(KEYS.profile), this.rng);
  }

  /** Vorschlag für die Einrichtung: zufälliger Avatar, "Spieler" plus Zahl. */
  suggestProfile(): PlayerProfile {
    return defaultProfile(this.rng);
  }

  /** Speichert Name und Avatar (false bei ungültigem Namen). */
  saveProfile(p: PlayerProfile): boolean {
    if (validateName(p.name) !== null) return false;
    this.store.write(KEYS.profile, { version: 1, name: p.name.trim(), avatar: { ...p.avatar } });
    return true;
  }

  /** Profil zurücksetzen: beim nächsten Öffnen erscheint wieder die Einrichtung. */
  resetProfile(): void {
    this.store.remove(KEYS.profile);
  }

  // ---------------------------------------------------------------- Zurücksetzen

  /** ELO, Arena-Statistiken und Bot-Pool zurücksetzen (Deck und andere Daten bleiben). */
  resetProgress(): void {
    const recent = this.progress.recentTournamentNames;
    this.store.remove(KEYS.progress);
    this.store.remove(KEYS.bots);
    this.store.remove(KEYS.abort);
    this.store.remove(KEYS.tournament);
    this.activeTournament = undefined;
    this.progress = this.store.loadProgress();
    this.progress.recentTournamentNames = recent;
    this.pool = null;
    this.saveProgress();
  }
}
