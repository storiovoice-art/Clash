// Klangerzeugung der Musik-Kits per WebAudio: Oszillatoren, Rauschen, Filter und ein einfacher Hall.
// Jeder Ton wird mit Vorlauf auf der Audio-Uhr geplant; die Klangberechnung läuft im Audio-Thread
// des Browsers, nicht im Spiel-Thread. Keine Dateien, keine fremden Klänge.
import type { MusicOut } from '../../logic/music/director';
import type { KitDef, NoteEvent } from '../../logic/music/musicConfig';

function hz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface Track {
  gain: GainNode;
}

export class WebAudioMusicOut implements MusicOut {
  private tracks = new Map<number, Track>();
  private dry: GainNode;
  private wet: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private noiseBuf: AudioBuffer;
  /** Zusatzverstärkung beim Vorhören, falls die Musik leise gestellt ist */
  private previewGain: GainNode;

  constructor(
    private ctx: AudioContext,
    bus: GainNode,
    private low: () => boolean,
    private previewBoost: () => number,
  ) {
    this.previewGain = ctx.createGain();
    this.previewGain.gain.value = 0;
    this.previewGain.connect(ctx.destination);
    this.dry = ctx.createGain();
    this.dry.connect(bus);
    // Rauschen einmal erzeugen und wiederverwenden
    const len = ctx.sampleRate;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.ensureReverb(bus);
  }

  /** Einfacher Hall: abklingendes Rauschen als Impulsantwort (einmalig berechnet). */
  private ensureReverb(bus: GainNode): void {
    if (this.reverb) return;
    const ctx = this.ctx;
    const secs = 2.2;
    const len = Math.floor(ctx.sampleRate * secs);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = ir;
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.28;
    this.reverb.connect(this.wet).connect(bus);
  }

  now(): number {
    return this.ctx.currentTime;
  }

  beginTrack(track: number, at: number, fade: number): void {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(1, at + Math.max(0.02, fade));
    g.connect(this.dry);
    g.connect(this.previewGain);
    if (this.reverb && !this.low()) g.connect(this.reverb);
    this.tracks.set(track, { gain: g });
  }

  endTrack(track: number, at: number, fade: number): void {
    const t = this.tracks.get(track);
    if (!t) return;
    this.tracks.delete(track);
    const g = t.gain.gain;
    const now = this.ctx.currentTime;
    const start = Math.max(now, at);
    g.cancelScheduledValues(start);
    g.setValueAtTime(g.value || 1, start);
    g.linearRampToValueAtTime(0.0001, start + Math.max(0.02, fade));
    const ms = (start - now + fade + 3) * 1000;
    window.setTimeout(() => t.gain.disconnect(), ms);
  }

  setPreview(on: boolean): void {
    const t = this.ctx.currentTime;
    this.previewGain.gain.setTargetAtTime(on ? this.previewBoost() : 0, t, 0.1);
  }

  note(track: number, ev: NoteEvent, time: number, stepDur: number, kit: KitDef): void {
    const t = this.tracks.get(track);
    if (!t) return;
    const out = t.gain;
    const dur = Math.max(0.05, ev.len * stepDur);
    const v = ev.vel * (kit.mix ?? 1);
    const f = hz(ev.midi);
    const low = this.low();
    switch (ev.voice) {
      // ---- Flächen
      case 'strings':
        this.osc(out, 'sawtooth', f * 0.997, time, dur, 0.022 * v, 0.35, 0.6, 1400);
        if (!low) this.osc(out, 'sawtooth', f * 1.003, time, dur, 0.022 * v, 0.35, 0.6, 1400);
        break;
      case 'drone':
        this.osc(out, 'triangle', f, time, dur, 0.02 * v, 0.4, 0.5, 900);
        break;
      case 'organ':
        this.osc(out, 'sine', f, time, dur, 0.035 * v, 0.08, 0.3);
        this.osc(out, 'sine', f * 2, time, dur, 0.018 * v, 0.08, 0.3);
        if (!low) this.osc(out, 'sine', f * 4, time, dur, 0.008 * v, 0.08, 0.3);
        break;
      case 'power':
        this.osc(out, 'sawtooth', f, time, dur, 0.016 * v, 0.05, 0.3, 900);
        if (!low) this.osc(out, 'square', f / 2, time, dur, 0.01 * v, 0.05, 0.3, 600);
        break;
      // ---- Melodie
      case 'brass':
        this.osc(out, 'sawtooth', f, time, dur * 0.95, 0.05 * v, 0.05, 0.15, 2200, 700);
        break;
      case 'fanfare':
        this.osc(out, 'square', f, time, dur * 0.9, 0.035 * v, 0.02, 0.1, 2600);
        if (!low) this.osc(out, 'sawtooth', f * 1.004, time, dur * 0.9, 0.02 * v, 0.02, 0.1, 2000);
        break;
      case 'flute':
        this.osc(out, 'sine', f, time, dur * 0.95, 0.07 * v, 0.06, 0.12);
        if (!low) this.osc(out, 'triangle', f * 2, time, dur * 0.95, 0.008 * v, 0.06, 0.12);
        break;
      case 'bells':
        this.pluck(out, 'sine', f, time, 2.4, 0.06 * v);
        this.pluck(out, 'sine', f * 2.76, time, 1.1, 0.02 * v);
        if (!low) this.pluck(out, 'sine', f * 5.4, time, 0.5, 0.01 * v);
        break;
      // ---- Bass und Gezupftes
      case 'cello':
        this.osc(out, 'sawtooth', f, time, dur, 0.04 * v, 0.08, 0.25, 600);
        break;
      case 'lutebass':
        this.pluck(out, 'triangle', f, time, Math.min(0.9, dur + 0.2), 0.12 * v);
        break;
      case 'subbass':
        this.osc(out, 'sine', f, time, dur, 0.12 * v, 0.2, 0.4);
        break;
      case 'drivebass':
        this.osc(out, 'sawtooth', f, time, dur * 0.85, 0.06 * v, 0.005, 0.05, 700);
        break;
      case 'pizz':
        this.pluck(out, 'triangle', f, time, 0.35, 0.05 * v);
        break;
      case 'lute':
        this.pluck(out, 'square', f, time, 0.45, 0.03 * v, 1800);
        break;
      case 'organlow':
        this.osc(out, 'sine', f, time, dur * 0.9, 0.03 * v, 0.03, 0.15);
        break;
      // ---- Schlagwerk
      case 'timpani':
        this.drum(out, f, f * 0.94, time, 1.1, 0.22 * v);
        if (!low) this.noise(out, time, 0.08, 0.04 * v, 'lowpass', 600);
        break;
      case 'boom':
      case 'heartbeat':
        this.drum(out, 70, 38, time, 0.45, 0.3 * v);
        break;
      case 'kick':
        this.drum(out, 130, 45, time, 0.3, 0.35 * v);
        break;
      case 'tom':
        this.drum(out, 150, 80, time, 0.35, 0.2 * v);
        break;
      case 'handdrum':
        this.drum(out, 190, 100, time, 0.22, 0.2 * v);
        break;
      case 'snare':
        this.noise(out, time, 0.16, 0.12 * v, 'bandpass', 1800);
        this.drum(out, 200, 150, time, 0.1, 0.08 * v);
        break;
      case 'hat':
        this.noise(out, time, 0.04, 0.05 * v, 'highpass', 7000);
        break;
      case 'shaker':
        this.noise(out, time, 0.06, 0.04 * v, 'highpass', 5500);
        break;
      default:
        this.osc(out, 'triangle', f, time, dur, 0.04 * v, 0.02, 0.1);
    }
  }

  /** Gehaltener Ton mit Hüllkurve und optionalem Tiefpass (Filter-Hüllkurve von f0 nach f1). */
  private osc(out: AudioNode, type: OscillatorType, f: number, t: number, dur: number, vol: number, attack: number, release: number, cutoff?: number, cutoffEnd?: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    const g = ctx.createGain();
    const a = Math.min(attack, dur * 0.5);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setValueAtTime(vol, t + Math.max(a, dur - 0.01));
    g.gain.linearRampToValueAtTime(0.0001, t + dur + release);
    let node: AudioNode = o;
    if (cutoff) {
      const fl = ctx.createBiquadFilter();
      fl.type = 'lowpass';
      fl.frequency.setValueAtTime(cutoff, t);
      if (cutoffEnd) fl.frequency.linearRampToValueAtTime(cutoffEnd, t + Math.min(dur, 0.6));
      node.connect(fl);
      node = fl;
    }
    node.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + release + 0.05);
  }

  /** Gezupfter oder angeschlagener Ton (schneller Anstieg, exponentielles Abklingen). */
  private pluck(out: AudioNode, type: OscillatorType, f: number, t: number, decay: number, vol: number, cutoff?: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    let node: AudioNode = o;
    if (cutoff) {
      const fl = ctx.createBiquadFilter();
      fl.type = 'lowpass';
      fl.frequency.value = cutoff;
      node.connect(fl);
      node = fl;
    }
    node.connect(g).connect(out);
    o.start(t);
    o.stop(t + decay + 0.05);
  }

  /** Trommel: Sinus mit fallender Tonhöhe. */
  private drum(out: AudioNode, f0: number, f1: number, t: number, decay: number, vol: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + decay * 0.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + decay + 0.05);
  }

  /** Gefiltertes Rauschen (Snare, Rassel, Becken). */
  private noise(out: AudioNode, t: number, decay: number, vol: number, type: BiquadFilterType, freq: number): void {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(fl).connect(g).connect(out);
    const offset = Math.random() * 0.8;
    src.start(t, offset, decay + 0.05);
  }
}
