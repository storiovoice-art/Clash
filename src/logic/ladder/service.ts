// Ablauf des Arenenmodus ohne Darstellung: Ergebnisse eintragen, Abbruch-Marker auswerten.
import { recordResult, type AbortMarker, type ArenaProgress, type JsonStore, type RatedResult } from './arenaState';

export class ArenaService {
  progress: ArenaProgress;

  constructor(readonly store: JsonStore) {
    this.progress = store.loadProgress();
  }

  saveProgress(): void {
    this.store.saveProgress(this.progress);
  }

  /** Map-Start: Marker setzen (zählt als Niederlage, falls die App mittendrin beendet wird). */
  markStart(m: AbortMarker): void {
    this.store.setAbortMarker(m);
  }

  /** Map-Ende (regulär oder aufgegeben): Marker löschen. */
  markEnd(): void {
    this.store.clearAbortMarker();
  }

  /** Ladder-Match (Bo1) eintragen. */
  recordLadder(opponent: string, oppElo: number, outcome: 'win' | 'loss' | 'draw'): RatedResult {
    const r = recordResult(this.progress, { kind: 'ladder', opponent, oppElo, outcome });
    this.saveProgress();
    return r;
  }

  /**
   * Beim App-Start: Gibt es einen Marker, zählt die abgebrochene Map genau einmal als Niederlage.
   * Liefert den Marker (oder null), damit Turnier und Bot-Pool nachziehen können.
   */
  resolveAbort(): { marker: AbortMarker; result: RatedResult | null } | null {
    const marker = this.store.takeAbortMarker();
    if (!marker) return null;
    let result: RatedResult | null = null;
    if (marker.kind === 'ladder') result = this.recordLadder(marker.opponent, marker.oppElo, 'loss');
    return { marker, result };
  }
}
