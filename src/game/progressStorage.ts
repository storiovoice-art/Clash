// Münzen, Kartenlevel, Helden und Musik-Kit im Gerät (localStorage, eigener Schlüssel).
import { getConfig } from '../logic/config';
import { Progression } from '../logic/progress/progressState';

let prog: Progression | null = null;

/** Gemeinsamer Zugriff auf den Fortschritt mit Münzen. */
export function progression(): Progression {
  if (!prog) prog = new Progression(localStorage, getConfig().cards.map((c) => c.id));
  return prog;
}
