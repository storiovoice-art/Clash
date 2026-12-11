// Kleiner Offline-Synthesizer (reine Rechnung, kein WebAudio): Oszillatoren ohne Aliasing (PolyBLEP),
// Hüllkurven mit Mindest-Ein-/Ausblendung, Biquad-Filter, Rauschen und ein einfacher Stereo-Hall.
// Musik und Klänge werden damit einmal in Puffer gerendert; im Spiel werden nur noch Puffer abgespielt.
// Eigener, deterministischer Zufallsgenerator (unabhängig von der Spiellogik).

/** Mindest-Einblendung und -Ausblendung jeder Note (Sekunden). */
export const MIN_ATTACK = 0.005;
export const MIN_RELEASE = 0.02;

export class AudioRng {
  private s: number;
  constructor(seed = 1) {
    this.s = seed >>> 0 || 0x9e3779b9;
  }
  /** 0 ≤ x < 1 */
  next(): number {
    let x = this.s;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.s = x >>> 0;
    return this.s / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
}

export type Wave = 'sine' | 'tri' | 'saw' | 'square' | 'noise';

export interface Osc {
  wave: Wave;
  /** Frequenz-Faktor relativ zur Grundfrequenz */
  ratio?: number;
  gain: number;
}

export interface FilterSpec {
  type: 'lowpass' | 'highpass' | 'bandpass';
  /** Grenzfrequenz am Anfang und (optional) am Ende der Note */
  f0: number;
  f1?: number;
  /** Dauer des Filterverlaufs (s) */
  sweep?: number;
  q?: number;
}

export interface VoiceSpec {
  /** Grundfrequenz (Hz), optional Verlauf nach f1 über pitchTime */
  freq: number;
  freqEnd?: number;
  pitchTime?: number;
  oscs: Osc[];
  /** Lautstärke (linear) */
  vol: number;
  /** Hüllkurve: Anstieg, gehaltene Dauer (ohne Ausklang), Ausklang. perc = exponentielles Abklingen über release. */
  attack: number;
  hold: number;
  release: number;
  perc?: boolean;
  filter?: FilterSpec;
  /** Stereo-Position -1..1 (0 = Mitte) */
  pan?: number;
}

// ---------------------------------------------------------------- Oszillatoren

function polyBlep(t: number, dt: number): number {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
}

function oscSample(w: Wave, ph: number, dt: number, rng: AudioRng): number {
  switch (w) {
    case 'sine':
      return Math.sin(ph * 2 * Math.PI);
    case 'tri':
      return ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph;
    case 'saw':
      return 2 * ph - 1 - polyBlep(ph, dt);
    case 'square': {
      let v = ph < 0.5 ? 1 : -1;
      v += polyBlep(ph, dt);
      v -= polyBlep((ph + 0.5) % 1, dt);
      return v;
    }
    case 'noise':
      return rng.next() * 2 - 1;
  }
}

// ---------------------------------------------------------------- Filter

export class Biquad {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;

  constructor(
    private type: FilterSpec['type'],
    private sr: number,
  ) {}

  set(freq: number, q = 0.707): void {
    const f = Math.min(Math.max(freq, 20), this.sr * 0.45);
    const w = (2 * Math.PI * f) / this.sr;
    const cs = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    let b0: number;
    let b1: number;
    let b2: number;
    if (this.type === 'lowpass') {
      b0 = (1 - cs) / 2;
      b1 = 1 - cs;
      b2 = (1 - cs) / 2;
    } else if (this.type === 'highpass') {
      b0 = (1 + cs) / 2;
      b1 = -(1 + cs);
      b2 = (1 + cs) / 2;
    } else {
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
    }
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = (-2 * cs) / a0;
    this.a2 = (1 - alpha) / a0;
  }

  run(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

// ---------------------------------------------------------------- Stimme

/** Gesamtdauer einer Stimme in Sekunden (inklusive Ausklang). */
export function voiceLength(v: VoiceSpec): number {
  return Math.max(MIN_ATTACK, v.attack) + Math.max(0, v.hold) + Math.max(MIN_RELEASE, v.release);
}

/**
 * Rendert eine Stimme additiv in die Kanäle (L, R) ab Sample start.
 * wrap > 0: Schreibposition läuft modulo wrap (nahtlose Schleife: Ausklänge am Ende landen am Anfang).
 */
export function renderVoice(out: Float32Array[], sr: number, start: number, v: VoiceSpec, rng: AudioRng, wrap = 0): void {
  const atk = Math.max(MIN_ATTACK, v.attack);
  const rel = Math.max(MIN_RELEASE, v.release);
  const hold = Math.max(0, v.hold);
  const nA = Math.max(1, Math.round(atk * sr));
  const nH = Math.round(hold * sr);
  const nR = Math.max(1, Math.round(rel * sr));
  const total = nA + nH + nR;
  const phases = v.oscs.map(() => rng.next());
  const ratios = v.oscs.map((o) => o.ratio ?? 1);
  const flt = v.filter ? new Biquad(v.filter.type, sr) : null;
  const fSweep = v.filter ? Math.max(1, Math.round((v.filter.sweep ?? atk + hold + rel) * sr)) : 1;
  if (flt && v.filter) flt.set(v.filter.f0, v.filter.q);
  const pan = Math.max(-1, Math.min(1, v.pan ?? 0));
  const gl = Math.cos(((pan + 1) * Math.PI) / 4) * Math.SQRT2;
  const gr = Math.sin(((pan + 1) * Math.PI) / 4) * Math.SQRT2;
  const stereo = out.length > 1;
  const pitchN = Math.max(1, Math.round((v.pitchTime ?? atk + hold) * sr));
  const fEnd = v.freqEnd ?? v.freq;
  const lnRatio = Math.log(Math.max(1e-3, fEnd) / Math.max(1e-3, v.freq));
  const len = out[0].length;
  for (let i = 0; i < total; i++) {
    // Hüllkurve: linearer Anstieg, gehalten, Ausklang (linear oder exponentiell), endet exakt bei 0
    let env: number;
    if (i < nA) env = (i + 1) / nA;
    else {
      // perc: exponentielles Abklingen ab dem Anschlag; sonst gehalten
      env = v.perc ? Math.exp((-5 * (i - nA)) / (nH + nR)) : 1;
      if (i >= nA + nH) env *= 1 - (i - nA - nH) / nR;
    }
    const f = i < pitchN ? v.freq * Math.exp((lnRatio * i) / pitchN) : fEnd;
    const dt = f / sr;
    let s = 0;
    for (let k = 0; k < v.oscs.length; k++) {
      const o = v.oscs[k];
      const d = dt * ratios[k];
      s += o.gain * oscSample(o.wave, phases[k], d, rng);
      phases[k] += d;
      if (phases[k] >= 1) phases[k] -= Math.floor(phases[k]);
    }
    if (flt && v.filter) {
      if (v.filter.f1 !== undefined && (i & 31) === 0 && i <= fSweep) {
        const t = i / fSweep;
        flt.set(v.filter.f0 * Math.pow(v.filter.f1 / v.filter.f0, t), v.filter.q);
      }
      s = flt.run(s);
    }
    s *= env * v.vol;
    let idx = start + i;
    if (wrap > 0) idx %= wrap;
    else if (idx >= len) break;
    if (idx < 0) continue;
    if (stereo) {
      out[0][idx] += s * gl;
      out[1][idx] += s * gr;
    } else out[0][idx] += s;
  }
}

// ---------------------------------------------------------------- Hall

const COMBS = [1116, 1188, 1277, 1356];
const ALLPASS = [556, 441];

/** Schroeder-Hall (4 Kämme, 2 Allpässe) je Kanal; leicht versetzte Längen ergeben Stereo-Breite. */
export class Reverb {
  private combs: { buf: Float32Array; i: number; store: number }[][] = [];
  private aps: { buf: Float32Array; i: number }[][] = [];

  constructor(
    sr: number,
    channels: number,
    private feedback = 0.76,
    private damp = 0.35,
  ) {
    const k = sr / 44100;
    for (let ch = 0; ch < channels; ch++) {
      const spread = ch * 23;
      this.combs.push(COMBS.map((n) => ({ buf: new Float32Array(Math.round((n + spread) * k)), i: 0, store: 0 })));
      this.aps.push(ALLPASS.map((n) => ({ buf: new Float32Array(Math.round((n + spread) * k)), i: 0 })));
    }
  }

  /** Verarbeitet in-place: dry-Signal aus src (Mono-Summe), Hall wird zu out addiert. */
  process(src: Float32Array[], out: Float32Array[], wet: number): void {
    const n = src[0].length;
    for (let ch = 0; ch < out.length; ch++) {
      const combs = this.combs[ch];
      const aps = this.aps[ch];
      const o = out[ch];
      for (let i = 0; i < n; i++) {
        const x = (src.length > 1 ? (src[0][i] + src[1][i]) * 0.5 : src[0][i]) * 0.25;
        let acc = 0;
        for (const c of combs) {
          const y = c.buf[c.i];
          c.store = y * (1 - this.damp) + c.store * this.damp;
          c.buf[c.i] = x + c.store * this.feedback;
          if (++c.i >= c.buf.length) c.i = 0;
          acc += y;
        }
        for (const a of aps) {
          const b = a.buf[a.i];
          const y = -acc + b;
          a.buf[a.i] = acc + b * 0.5;
          if (++a.i >= a.buf.length) a.i = 0;
          acc = y;
        }
        o[i] += acc * wet;
      }
    }
  }
}

// ---------------------------------------------------------------- Hilfen

export function peakOf(ch: Float32Array[]): number {
  let p = 0;
  for (const d of ch) for (let i = 0; i < d.length; i++) {
    const a = Math.abs(d[i]);
    if (a > p) p = a;
  }
  return p;
}

export function scale(ch: Float32Array[], g: number): void {
  for (const d of ch) for (let i = 0; i < d.length; i++) d[i] *= g;
}

/** Ein- und Ausblendung am Pufferrand (für Klänge, nicht für Schleifen). */
export function fadeEdges(ch: Float32Array[], sr: number, fadeIn = MIN_ATTACK, fadeOut = MIN_RELEASE): void {
  for (const d of ch) {
    const nI = Math.min(d.length, Math.round(fadeIn * sr));
    for (let i = 0; i < nI; i++) d[i] *= i / nI;
    const nO = Math.min(d.length, Math.round(fadeOut * sr));
    for (let i = 0; i < nO; i++) d[d.length - 1 - i] *= i / nO;
  }
}

export function midiHz(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}
