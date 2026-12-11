// Startsound beim Kaltstart: Entscheidung, ob er spielt (genau einmal pro Kaltstart, nur mit Einstellung
// "Startsound", Kit ≠ "Aus", Musik hörbar und freigegebenem Audio-Kontext). Rein logisch und testbar.
import { KIT_OFF } from '../music/musicConfig';

export type StartSoundResult = 'spielt' | 'aus' | 'blockiert' | 'schon gespielt' | 'nicht bereit';

export interface StartSoundEnv {
  /** Einstellung "Startsound" */
  enabled: boolean;
  kit: string;
  musicVolume: number;
  /** Zustand des Audio-Kontexts nach dem Versuch, ihn ohne Berührung zu starten */
  contextState: string;
  /** Puffer des Startsounds gerendert */
  ready: boolean;
}

export class StartSoundGate {
  private used = false;
  last: StartSoundResult | null = null;

  /** Einmal pro Kaltstart: true = jetzt abspielen. Jeder spätere Aufruf liefert false. */
  decide(env: StartSoundEnv): boolean {
    if (this.used) {
      this.last = 'schon gespielt';
      return false;
    }
    this.used = true;
    if (!env.enabled || env.kit === KIT_OFF || env.musicVolume <= 0) this.last = 'aus';
    else if (env.contextState !== 'running') this.last = 'blockiert';
    else if (!env.ready) this.last = 'nicht bereit';
    else this.last = 'spielt';
    return this.last === 'spielt';
  }
}
