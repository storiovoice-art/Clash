// Audio-Konfiguration aus src/config/audio.json (Pegel, Busse, Musik-Rendering, Startsound, Mixer, Klänge).
import audioJson from '../../config/audio.json';

export interface CompressorDef {
  threshold: number;
  knee: number;
  ratio: number;
  attack: number;
  release: number;
}

export interface AudioConfig {
  music: {
    sampleRate: number;
    gain: number;
    maxPeakDb: number;
    reverbWet: number;
    reverbFeedback: number;
    reverbDamp: number;
    stingerTail: number;
    maxKitMB: number;
    notesPerTask: number;
    crossfade: number;
  };
  bus: { masterGain: number; smoothing: number; limiter: CompressorDef; subCompressor: CompressorDef; musicScale: number; compensateMakeup: boolean };
  intro: { minSeconds: number; maxSeconds: number; fadeToMenu: number; unlockWaitMs: number };
  diagnostics: { intervalMs: number; clipLevel: number; dropoutMs: number };
  sfx: SfxConfig;
}

export type SoundKind = 'place' | 'melee' | 'ranged' | 'impact' | 'ability' | 'spell' | 'tower';
export const SOUND_KINDS: SoundKind[] = ['place', 'melee', 'ranged', 'impact', 'ability', 'spell', 'tower'];

export interface SfxConfig {
  sampleRate: number;
  variants: number;
  maxLength: number;
  spellMaxLength: number;
  voices: { all: number; reduced: number };
  perFamily: number;
  minGap: number;
  groupLog: number;
  groupMax: number;
  budget: number;
  minGain: number;
  pitchJitter: number;
  tonalJitter: number;
  tonalRefMidi: number;
  tonalSpread: number;
  panMax: number;
  duck: { db: number; seconds: number; kinds: SoundKind[] };
  peaks: Record<SoundKind, number>;
  priority: Record<SoundKind, number>;
  bus: Record<SoundKind, 'units' | 'world' | 'ui'>;
  units: Record<string, string>;
  cards: Record<string, string>;
  spells: Record<string, string>;
  abilities: Record<string, string>;
  tower: string;
  crash: string;
  tonal: string[];
}

/**
 * Automatische Aufholverstärkung eines DynamicsCompressorNode (WebAudio-Spezifikation, harte Kennlinie):
 * (1 / Pegel bei 0 dBFS)^0,6. Wird hinter dem Kompressor wieder ausgeglichen, damit er nie lauter macht.
 */
export function makeupDb(d: CompressorDef): number {
  const at0 = d.threshold < 0 ? d.threshold + -d.threshold / d.ratio : 0;
  return -at0 * 0.6;
}

export function validateAudio(c: AudioConfig): string[] {
  const e: string[] = [];
  if (!(c.music?.sampleRate >= 8000 && c.music.sampleRate <= 96000)) e.push('music.sampleRate ungültig');
  if (!(c.music?.maxPeakDb < 0)) e.push('music.maxPeakDb muss unter 0 dB liegen');
  if (!(c.bus?.masterGain > 0 && c.bus.masterGain <= 0.5)) e.push('bus.masterGain: mindestens 6 dB Reserve (≤ 0,5)');
  if (!(c.intro?.maxSeconds <= 3 && c.intro.minSeconds >= 2)) e.push('intro: 2 bis 3 s');
  const fade = c.music?.crossfade;
  if (!(fade >= 0.5 && fade <= 1)) e.push('music.crossfade: 0,5 bis 1 s');
  const s = c.sfx;
  if (!s) e.push('sfx fehlt');
  else {
    if (!(s.maxLength <= 0.4 && s.spellMaxLength <= 0.9)) e.push('sfx: Klänge höchstens 0,4 s, Zauber 0,9 s');
    if (!(s.voices.all <= 10 && s.voices.reduced <= s.voices.all / 2)) e.push('sfx.voices: höchstens 10, Reduziert die Hälfte');
    if (!(s.perFamily <= 2 && s.minGap >= 0.09)) e.push('sfx: je Familie höchstens 2 Stimmen, mindestens 90 ms Abstand');
    if (!(s.pitchJitter <= 0.03 && s.tonalJitter <= 0.03)) e.push('sfx: Tonhöhe höchstens ±3 %');
    if (!(s.panMax <= 0.4)) e.push('sfx.panMax höchstens 0,4');
    if (!(s.duck.db >= 2 && s.duck.db <= 3)) e.push('sfx.duck: 2 bis 3 dB');
    if (s.bus && c.bus.subCompressor.knee !== 0) e.push('bus.subCompressor.knee muss 0 sein (exakter Ausgleich)');
  }
  return e;
}

let cached: AudioConfig | null = null;

export function getAudioConfig(): AudioConfig {
  if (!cached) {
    const c = audioJson as unknown as AudioConfig;
    const errs = validateAudio(c);
    if (errs.length) throw new Error('Audio-Konfiguration ungültig: ' + errs.join('; '));
    cached = c;
  }
  return cached;
}
