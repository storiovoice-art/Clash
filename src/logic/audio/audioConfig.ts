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
  bus: { masterGain: number; smoothing: number; limiter: CompressorDef; subCompressor: CompressorDef; musicScale: number };
  intro: { minSeconds: number; maxSeconds: number; fadeToMenu: number; unlockWaitMs: number };
  diagnostics: { intervalMs: number; clipLevel: number; dropoutMs: number };
}

export function validateAudio(c: AudioConfig): string[] {
  const e: string[] = [];
  if (!(c.music?.sampleRate >= 8000 && c.music.sampleRate <= 96000)) e.push('music.sampleRate ungültig');
  if (!(c.music?.maxPeakDb < 0)) e.push('music.maxPeakDb muss unter 0 dB liegen');
  if (!(c.bus?.masterGain > 0 && c.bus.masterGain <= 0.5)) e.push('bus.masterGain: mindestens 6 dB Reserve (≤ 0,5)');
  if (!(c.intro?.maxSeconds <= 3 && c.intro.minSeconds >= 2)) e.push('intro: 2 bis 3 s');
  const fade = c.music?.crossfade;
  if (!(fade >= 0.5 && fade <= 1)) e.push('music.crossfade: 0,5 bis 1 s');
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
