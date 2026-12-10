// Speicher des Arenenmodus im Gerät (localStorage), getrennt vom bisherigen Spielstand.
import { JsonStore } from '../logic/ladder/arenaState';
import { ArenaService } from '../logic/ladder/service';

let svc: ArenaService | null = null;

function storage(): Storage {
  return localStorage;
}

/** Gemeinsamer Zugriff auf ELO, Statistik, Bot-Pool, Turnier, Trophäen und Profil. */
export function arena(): ArenaService {
  if (!svc) svc = new ArenaService(new JsonStore(storage()));
  return svc;
}

/** Beim Start: eine beim letzten Mal abgebrochene Map als Niederlage werten (genau einmal). */
export function resolveAbortOnStart(): void {
  try {
    arena().resolveAbort();
  } catch {
    // defekter Speicher: ignorieren
  }
}
