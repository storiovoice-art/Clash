// Rendert die Musik-Kits offline in Puffer: Schleifen (Menü, Kampf, Endphase) nahtlos, Fanfare und
// Jingle mit Ausklang. Die Klangfarben entsprechen den bisherigen WebAudio-Stimmen der Kits,
// aber mit Mindest-Ein-/Ausblendung, Oszillatoren ohne Aliasing und leichtem Hall.
// Läuft portionsweise (step), damit der Ladebildschirm flüssig bleibt.
import { getAudioConfig } from './audioConfig';
import { AudioRng, midiHz, peakOf, renderVoice, Reverb, scale, type VoiceSpec, type Wave } from './dsp';
import { compileIntro, compileSection, compileStinger, type KitDef, type MusicSection, type NoteEvent, type StingerKind } from '../music/musicConfig';

export type MusicPiece = MusicSection | StingerKind | 'intro';
export const LOOP_PIECES: MusicSection[] = ['menu', 'match', 'intense'];
export const ALL_PIECES: MusicPiece[] = ['intro', 'menu', 'match', 'intense', 'victory', 'defeat'];

export function isLoop(p: MusicPiece): p is MusicSection {
  return p === 'menu' || p === 'match' || p === 'intense';
}

export interface RenderedPiece {
  piece: MusicPiece;
  sr: number;
  channels: Float32Array[];
  loop: boolean;
  /** Länge in Sekunden */
  duration: number;
}

const WAVE: Record<string, Wave> = { sawtooth: 'saw', square: 'square', triangle: 'tri', sine: 'sine' };

function osc(type: string, f: number, dur: number, vol: number, attack: number, release: number, pan: number, cutoff?: number, cutoffEnd?: number): VoiceSpec {
  const a = Math.min(attack, dur * 0.5);
  return {
    freq: f,
    oscs: [{ wave: WAVE[type], gain: 1 }],
    vol,
    attack: a,
    hold: Math.max(0, dur - a),
    release,
    pan,
    filter: cutoff ? { type: 'lowpass', f0: cutoff, f1: cutoffEnd, sweep: Math.min(dur, 0.6) } : undefined,
  };
}

function pluck(type: string, f: number, decay: number, vol: number, pan: number, cutoff?: number): VoiceSpec {
  return { freq: f, oscs: [{ wave: WAVE[type], gain: 1 }], vol, attack: 0.005, hold: 0, release: decay, perc: true, pan, filter: cutoff ? { type: 'lowpass', f0: cutoff } : undefined };
}

function drum(f0: number, f1: number, decay: number, vol: number, pan = 0): VoiceSpec {
  return { freq: f0, freqEnd: Math.max(20, f1), pitchTime: decay * 0.6, oscs: [{ wave: 'sine', gain: 1 }], vol, attack: 0.005, hold: 0, release: decay, perc: true, pan };
}

function noise(decay: number, vol: number, type: 'lowpass' | 'highpass' | 'bandpass', freq: number, pan = 0): VoiceSpec {
  return { freq: 100, oscs: [{ wave: 'noise', gain: 1 }], vol, attack: 0.005, hold: 0, release: decay, perc: true, pan, filter: { type, f0: freq, q: type === 'bandpass' ? 1.2 : 0.707 } };
}

const PAN: Record<NoteEvent['part'], number> = { pad: 0, lead: 0.1, bass: 0, arp: -0.25, drum: 0.05 };

/** Klangfarben der Kits (wie bisher in WebAudio, gleiche Lautstärkeverhältnisse). */
export function voicesFor(ev: NoteEvent, stepDur: number, kit: KitDef): VoiceSpec[] {
  const dur = Math.max(0.05, ev.len * stepDur);
  const v = ev.vel * (kit.mix ?? 1);
  const f = midiHz(ev.midi);
  const p = PAN[ev.part];
  switch (ev.voice) {
    case 'strings':
      return [osc('sawtooth', f * 0.997, dur, 0.022 * v, 0.35, 0.6, -0.3, 1400), osc('sawtooth', f * 1.003, dur, 0.022 * v, 0.35, 0.6, 0.3, 1400)];
    case 'drone':
      return [osc('triangle', f, dur, 0.02 * v, 0.4, 0.5, p, 900)];
    case 'organ':
      return [osc('sine', f, dur, 0.035 * v, 0.08, 0.3, -0.15), osc('sine', f * 2, dur, 0.018 * v, 0.08, 0.3, 0.15), osc('sine', f * 4, dur, 0.008 * v, 0.08, 0.3, 0)];
    case 'power':
      return [osc('sawtooth', f, dur, 0.016 * v, 0.05, 0.3, -0.2, 900), osc('square', f / 2, dur, 0.01 * v, 0.05, 0.3, 0.2, 600)];
    case 'brass':
      return [osc('sawtooth', f, dur * 0.95, 0.05 * v, 0.05, 0.15, p, 2200, 700)];
    case 'fanfare':
      return [osc('square', f, dur * 0.9, 0.035 * v, 0.02, 0.1, p, 2600), osc('sawtooth', f * 1.004, dur * 0.9, 0.02 * v, 0.02, 0.1, -p, 2000)];
    case 'flute':
      return [osc('sine', f, dur * 0.95, 0.07 * v, 0.06, 0.12, p), osc('triangle', f * 2, dur * 0.95, 0.008 * v, 0.06, 0.12, p)];
    case 'bells':
      return [pluck('sine', f, 2.4, 0.06 * v, p), pluck('sine', f * 2.76, 1.1, 0.02 * v, -p), pluck('sine', f * 5.4, 0.5, 0.01 * v, p)];
    case 'cello':
      return [osc('sawtooth', f, dur, 0.04 * v, 0.08, 0.25, p, 600)];
    case 'lutebass':
      return [pluck('triangle', f, Math.min(0.9, dur + 0.2), 0.12 * v, p)];
    case 'subbass':
      return [osc('sine', f, dur, 0.12 * v, 0.2, 0.4, p)];
    case 'drivebass':
      return [osc('sawtooth', f, dur * 0.85, 0.06 * v, 0.005, 0.05, p, 700)];
    case 'pizz':
      return [pluck('triangle', f, 0.35, 0.05 * v, p)];
    case 'lute':
      return [pluck('square', f, 0.45, 0.03 * v, p, 1800)];
    case 'organlow':
      return [osc('sine', f, dur * 0.9, 0.03 * v, 0.03, 0.15, p)];
    case 'timpani':
      return [drum(f, f * 0.94, 1.1, 0.22 * v), noise(0.08, 0.04 * v, 'lowpass', 600)];
    case 'boom':
    case 'heartbeat':
      return [drum(70, 38, 0.45, 0.3 * v)];
    case 'kick':
      return [drum(130, 45, 0.3, 0.35 * v)];
    case 'tom':
      return [drum(150, 80, 0.35, 0.2 * v, -0.15)];
    case 'handdrum':
      return [drum(190, 100, 0.22, 0.2 * v, 0.15)];
    case 'snare':
      return [noise(0.16, 0.12 * v, 'bandpass', 1800), drum(200, 150, 0.1, 0.08 * v)];
    case 'hat':
      return [noise(0.04, 0.05 * v, 'highpass', 7000, 0.3)];
    case 'shaker':
      return [noise(0.06, 0.04 * v, 'highpass', 5500, -0.3)];
    default:
      return [osc('triangle', f, dur, 0.04 * v, 0.02, 0.1, p)];
  }
}

interface Scheduled {
  at: number;
  ev: NoteEvent;
  stepDur: number;
}

/** Ereignisse eines Stücks mit Startzeit (Sekunden). */
function scoreOf(kit: KitDef, piece: MusicPiece): { notes: Scheduled[]; length: number; loop: boolean } {
  if (isLoop(piece)) {
    const loop = compileSection(kit, piece, false);
    const notes: Scheduled[] = [];
    loop.byStep.forEach((evs, step) => evs.forEach((ev) => notes.push({ at: step * loop.stepDur, ev, stepDur: loop.stepDur })));
    return { notes, length: loop.steps * loop.stepDur, loop: true };
  }
  const st = piece === 'intro' ? compileIntro(kit) : compileStinger(kit, piece);
  const notes = st.events.map((ev) => ({ at: ev.step * st.stepDur, ev, stepDur: st.stepDur }));
  return { notes, length: st.steps * st.stepDur, loop: false };
}

/**
 * Portionsweises Rendern eines Stücks. step() rendert bis zu maxNotes Noten; danach Hall und
 * Pegelbegrenzung. done = fertig, result = Puffer.
 */
export class PieceRenderJob {
  readonly sr: number;
  private notes: Scheduled[];
  private pos = 0;
  private dry: Float32Array[];
  private rng: AudioRng;
  private loop: boolean;
  private len: number;
  result: RenderedPiece | null = null;

  constructor(
    private kit: KitDef,
    readonly piece: MusicPiece,
    sr = getAudioConfig().music.sampleRate,
  ) {
    this.sr = sr;
    const sc = scoreOf(kit, piece);
    this.notes = sc.notes;
    this.loop = sc.loop;
    const tail = this.loop ? 0 : getAudioConfig().music.stingerTail;
    this.len = Math.round((sc.length + tail) * sr);
    this.dry = [new Float32Array(this.len), new Float32Array(this.len)];
    // eigener Zufall je Kit und Stück: gleiche Eingabe = gleicher Klang
    let seed = 7;
    for (const c of kit.id + piece) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    this.rng = new AudioRng(seed);
  }

  get progress(): number {
    return this.notes.length ? this.pos / this.notes.length : 1;
  }

  get done(): boolean {
    return this.result !== null;
  }

  /** Rendert bis zu maxNotes Noten; liefert true, wenn das Stück fertig ist. */
  step(maxNotes = 64): boolean {
    if (this.result) return true;
    const end = Math.min(this.notes.length, this.pos + maxNotes);
    for (; this.pos < end; this.pos++) {
      const n = this.notes[this.pos];
      for (const v of voicesFor(n.ev, n.stepDur, this.kit)) renderVoice(this.dry, this.sr, Math.round(n.at * this.sr), v, this.rng, this.loop ? this.len : 0);
    }
    if (this.pos < this.notes.length) return false;
    this.finish();
    return true;
  }

  private finish(): void {
    const cfg = getAudioConfig().music;
    const out = [new Float32Array(this.dry[0]), new Float32Array(this.dry[1])];
    const rv = new Reverb(this.sr, 2, cfg.reverbFeedback, cfg.reverbDamp);
    if (this.loop) {
      // Hall zweimal über die Schleife: der zweite Durchlauf enthält den Nachhall des ersten → nahtlos
      const tmp = [new Float32Array(this.len), new Float32Array(this.len)];
      rv.process(this.dry, tmp, cfg.reverbWet);
    }
    rv.process(this.dry, out, cfg.reverbWet);
    scale(out, cfg.gain);
    // Sicherheitsgrenze: nie über den Zielpegel (Reserve für Effekte und Master)
    const p = peakOf(out);
    const maxPeak = Math.pow(10, cfg.maxPeakDb / 20);
    if (p > maxPeak) scale(out, maxPeak / p);
    if (!this.loop) {
      // Ausklang am Ende sicher auf 0
      const n = Math.round(0.05 * this.sr);
      for (const d of out) for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n;
    }
    this.result = { piece: this.piece, sr: this.sr, channels: out, loop: this.loop, duration: this.len / this.sr };
    this.dry = [];
  }
}

/**
 * Zum Prüfen der Schleifennaht: rendert eine Schleife cycles-mal hintereinander ohne Umbruch
 * (so, als liefe die Musik durchgehend) mit denselben Klangfarben, Hall und Pegel.
 */
export function renderLoopLinear(kit: KitDef, section: MusicSection, cycles: number, sr = getAudioConfig().music.sampleRate): Float32Array[] {
  const cfg = getAudioConfig().music;
  const sc = scoreOf(kit, section);
  const L = Math.round(sc.length * sr);
  const dry = [new Float32Array(L * cycles), new Float32Array(L * cycles)];
  let seed = 7;
  for (const c of kit.id + section) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  for (let k = 0; k < cycles; k++) {
    const rng = new AudioRng(seed);
    for (const n of sc.notes) for (const v of voicesFor(n.ev, n.stepDur, kit)) renderVoice(dry, sr, k * L + Math.round(n.at * sr), v, rng, 0);
  }
  const out = [new Float32Array(dry[0]), new Float32Array(dry[1])];
  new Reverb(sr, 2, cfg.reverbFeedback, cfg.reverbDamp).process(dry, out, cfg.reverbWet);
  scale(out, cfg.gain);
  return out;
}

/** Rendert ein Stück am Stück (Tests, Diagnose). */
export function renderPiece(kit: KitDef, piece: MusicPiece, sr?: number): RenderedPiece {
  const job = new PieceRenderJob(kit, piece, sr);
  while (!job.step(100000));
  return job.result!;
}
