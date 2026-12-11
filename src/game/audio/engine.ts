// Audio-Kontext und Bus-Struktur:
//   Musik ─┐
//   Effekte (Einheiten, Zauber/Türme, Oberfläche; je mit leichtem Kompressor) ─┤→ Master (Reserve) → Begrenzer → Ausgang
// Die Lautstärkeregler wirken auf die Hauptbusse "Musik" und "Effekte". Alle Pegeländerungen
// werden geglättet (setTargetAtTime). Dazu eine kleine Diagnose (Zustand, Stimmen, Spitzen, Aussetzer).
import { getAudioConfig, makeupDb, type CompressorDef } from '../../logic/audio/audioConfig';

export type SfxBus = 'units' | 'world' | 'ui';

export interface AudioDiagnostics {
  state: string;
  voices: number;
  /** Spitzen über der Grenze vor dem Begrenzer (seit Start) */
  clipped: number;
  /** Aussetzer der Audio-Uhr gegenüber der Wanduhr */
  dropouts: number;
  /** Startsound: gespielt / blockiert / aus */
  intro: string;
}

export class AudioEngine {
  readonly ctx: AudioContext;
  readonly master: GainNode;
  readonly music: GainNode;
  /** Kurzes Absenken der Musik bei großen Ereignissen */
  readonly duck: GainNode;
  readonly fx: GainNode;
  readonly sub: Record<SfxBus, GainNode>;
  private analyser: AnalyserNode;
  private probe: Float32Array<ArrayBuffer>;
  /** aktive Stimmen (Musik und Klänge) */
  voices = 0;
  clipped = 0;
  dropouts = 0;
  introState = '–';
  private lastAudio = -1;
  private lastWall = 0;

  constructor(ctx: AudioContext) {
    const cfg = getAudioConfig().bus;
    this.ctx = ctx;
    // Kompressor mit Ausgleich seiner automatischen Aufholverstärkung: macht nie lauter, senkt nur Spitzen
    const comp = (d: CompressorDef, next: AudioNode): DynamicsCompressorNode => {
      const c = ctx.createDynamicsCompressor();
      c.threshold.value = d.threshold;
      c.knee.value = d.knee;
      c.ratio.value = d.ratio;
      c.attack.value = d.attack;
      c.release.value = d.release;
      const g = ctx.createGain();
      g.gain.value = cfg.compensateMakeup ? Math.pow(10, -makeupDb(d) / 20) : 1;
      c.connect(g).connect(next);
      return c;
    };
    // Master: feste Reserve (≥ 6 dB), danach Begrenzer
    this.master = ctx.createGain();
    this.master.gain.value = cfg.masterGain;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.probe = new Float32Array(this.analyser.fftSize);
    this.master.connect(comp(cfg.limiter, ctx.destination));
    this.master.connect(this.analyser);
    // Musik
    this.music = ctx.createGain();
    this.music.gain.value = 0;
    this.duck = ctx.createGain();
    this.music.connect(this.duck).connect(this.master);
    // Effekte mit Unterbussen
    this.fx = ctx.createGain();
    this.fx.gain.value = 0;
    this.fx.connect(this.master);
    const mk = (): GainNode => {
      const g = ctx.createGain();
      g.connect(comp(cfg.subCompressor, this.fx));
      return g;
    };
    this.sub = { units: mk(), world: mk(), ui: mk() };
  }

  /** Geglättete Lautstärke der Hauptbusse. */
  setVolumes(music: number, sfx: number): void {
    const t = this.ctx.currentTime;
    const tc = getAudioConfig().bus.smoothing;
    this.music.gain.setTargetAtTime(music * getAudioConfig().bus.musicScale, t, tc * 3);
    this.fx.gain.setTargetAtTime(sfx, t, tc);
  }

  /** Musik kurz um db absenken und wieder anheben (große Ereignisse). */
  duckMusic(db: number, seconds: number): void {
    const t = this.ctx.currentTime;
    const g = this.duck.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(Math.pow(10, -Math.abs(db) / 20), t, 0.02);
    g.setTargetAtTime(1, t + seconds, 0.06);
  }

  /** Diagnose regelmäßig aktualisieren (nur wenn die Anzeige an ist). */
  sample(): AudioDiagnostics {
    const cfg = getAudioConfig().diagnostics;
    const now = performance.now();
    if (this.ctx.state === 'running') {
      this.analyser.getFloatTimeDomainData(this.probe);
      // vor dem Begrenzer, nach der Master-Reserve: Werte über der Grenze wären ohne Reserve übersteuert
      for (let i = 0; i < this.probe.length; i++) if (Math.abs(this.probe[i]) >= cfg.clipLevel) this.clipped++;
      if (this.lastAudio >= 0) {
        const wall = (now - this.lastWall) / 1000;
        const audio = this.ctx.currentTime - this.lastAudio;
        if (wall - audio > cfg.dropoutMs / 1000 && wall < 2) this.dropouts++;
      }
      this.lastAudio = this.ctx.currentTime;
      this.lastWall = now;
    } else this.lastAudio = -1;
    return { state: this.ctx.state, voices: this.voices, clipped: this.clipped, dropouts: this.dropouts, intro: this.introState };
  }
}
