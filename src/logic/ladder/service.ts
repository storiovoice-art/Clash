// Ablauf des Arenenmodus ohne Darstellung: Gegnersuche, Ergebnisse eintragen, Abbruch-Marker auswerten.
import { Rng } from '../rng';
import { KEYS, recordResult, type AbortMarker, type ArenaProgress, type JsonStore, type Outcome, type RatedResult } from './arenaState';
import { createBotPool, findOpponent, normalizePool, setBotElo, type PoolBot } from './botPool';
import { archetypeForElo, botSetupForElo, type EloBotSetup } from './botStrength';
import type { ArchetypeDef } from './arenaConfig';
import { defaultProfile, normalizeProfile, validateName, type PlayerProfile } from './profile';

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
    return { marker, result };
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
    this.progress = this.store.loadProgress();
    this.progress.recentTournamentNames = recent;
    this.pool = null;
    this.saveProgress();
  }
}
