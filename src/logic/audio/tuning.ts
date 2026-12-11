// Stimmung der Spielklänge: tonale Klänge (Feuerball, Zauber, Magie) werden auf einen Ton der Tonleiter des
// gewählten Musik-Kits gelegt, damit sie nie dissonant zur Musik oder zueinander klingen. Perkussive Klänge
// bleiben neutral und bekommen nur eine kleine zufällige Tonhöhe (höchstens ±3 %).
import { SCALES } from '../music/musicConfig';
import type { AudioRng } from './dsp';
import type { SfxConfig } from './audioConfig';

export interface KitKey {
  root: number;
  scale: string;
}

/** Töne (MIDI) der Tonleiter in der Nähe des Bezugstons (±spread Stufen um den nächstgelegenen Ton). */
export function scaleNotesNear(key: KitKey, ref: number, spread: number): number[] {
  const steps = SCALES[key.scale] ?? SCALES.minor;
  const all: number[] = [];
  for (let oct = -2; oct <= 8; oct++) for (const s of steps) all.push(key.root % 12 + oct * 12 + s);
  all.sort((a, b) => a - b);
  let best = 0;
  for (let i = 1; i < all.length; i++) if (Math.abs(all[i] - ref) < Math.abs(all[best] - ref)) best = i;
  return all.slice(Math.max(0, best - spread), best + spread + 1);
}

/** Abspielrate eines Klangs: tonal = Tonleiterton × kleine Abweichung, sonst 1 ± pitchJitter. */
export function playbackRate(tonal: boolean, key: KitKey | null, rng: AudioRng, cfg: SfxConfig): number {
  if (!tonal || !key) return 1 + (rng.next() * 2 - 1) * cfg.pitchJitter;
  const notes = scaleNotesNear(key, cfg.tonalRefMidi, cfg.tonalSpread);
  const n = notes[Math.floor(rng.next() * notes.length)];
  return Math.pow(2, (n - cfg.tonalRefMidi) / 12) * (1 + (rng.next() * 2 - 1) * cfg.tonalJitter);
}

/** Stereo-Position nach der horizontalen Lage auf dem Feld (höchstens ±panMax). */
export function panFor(x: number, width: number, cfg: SfxConfig): number {
  if (!(width > 0)) return 0;
  const p = ((x / width) * 2 - 1) * cfg.panMax;
  return Math.max(-cfg.panMax, Math.min(cfg.panMax, p));
}
