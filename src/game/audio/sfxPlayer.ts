// Spielt die vorgerenderten Spielklänge ab: Puffer werden einmal beim Laden gerendert (Varianten inklusive),
// die Wiedergabe-Ketten (Lautstärke + Stereo-Position) werden aus einem Pool wiederverwendet. Der Mixer
// (logic/audio/mixer.ts) entscheidet über Stimmengrenze, Gruppierung, Mindestabstand, Priorität und Pegel.
// Nach dem Ende eines Klangs werden alle Knoten getrennt.
import { AudioRng } from '../../logic/audio/dsp';
import { getAudioConfig, type SfxConfig } from '../../logic/audio/audioConfig';
import { SfxMixer, type AttackSoundMode } from '../../logic/audio/mixer';
import { renderSfx, sfxJobs, sfxKey, type SfxBuffer } from '../../logic/audio/sfxRender';
import type { SoundRequest } from '../../logic/audio/soundEvents';
import { panFor, playbackRate, type KitKey } from '../../logic/audio/tuning';

/** Was der Player vom Audio-System braucht (im Test durch eine Attrappe ersetzbar). */
export interface SfxHost {
  ctx: BaseAudioContext;
  sub: Record<'units' | 'world' | 'ui', AudioNode>;
  voices: number;
  duckMusic(db: number, seconds: number): void;
}

interface Chain {
  gain: GainNode;
  pan: StereoPannerNode;
}

interface Live {
  src: AudioBufferSourceNode;
  chain: Chain;
}

export class SfxPlayer {
  readonly mixer: SfxMixer;
  private buffers = new Map<string, { buf: AudioBuffer; info: SfxBuffer }>();
  private jobs = sfxJobs();
  private jobIndex = 0;
  private pool: Chain[] = [];
  private live = new Map<number, Live>();
  private rng = new AudioRng(0x5eed);
  /** Anzahl erzeugter und noch verbundener Knoten (für Tests und Diagnose) */
  connected = 0;
  bytes = 0;

  constructor(
    private host: SfxHost,
    private cfg: SfxConfig = getAudioConfig().sfx,
  ) {
    this.mixer = new SfxMixer('all', cfg);
  }

  get progress(): number {
    return this.jobs.length ? this.jobIndex / this.jobs.length : 1;
  }

  /** Rendert Klänge im Zeitbudget. Liefert true, wenn alle fertig sind. */
  pump(budgetMs: number): boolean {
    const t0 = performance.now();
    while (this.jobIndex < this.jobs.length) {
      const j = this.jobs[this.jobIndex++];
      const info = renderSfx(j.family, j.slot, j.variant, j.kind, this.cfg);
      if (info) {
        const buf = this.host.ctx.createBuffer(1, info.data.length, info.sr);
        buf.copyToChannel(info.data as Float32Array<ArrayBuffer>, 0);
        this.buffers.set(sfxKey(j.family, j.slot, j.variant), { buf, info });
        this.bytes += info.data.byteLength;
      }
      if (performance.now() - t0 >= budgetMs) break;
    }
    return this.jobIndex >= this.jobs.length;
  }

  setMode(mode: AttackSoundMode): void {
    this.mixer.mode = mode;
  }

  get activeVoices(): number {
    return this.live.size;
  }

  private chain(): Chain {
    const c = this.pool.pop();
    if (c) return c;
    const ctx = this.host.ctx;
    return { gain: ctx.createGain(), pan: ctx.createStereoPanner() };
  }

  /** Spielt einen Klang (Rückgabe: Entscheidung des Mixers, für Tests). */
  play(req: SoundRequest, arenaWidth: number, key: KitKey | null): 'play' | 'merge' | 'drop' {
    // Noch nicht gerendert: diesen Klang sofort nachholen (kommt nur vor, wenn das Laden übersprungen wurde)
    let entry = this.buffers.get(sfxKey(req.family, req.slot, 0));
    if (!entry && this.jobIndex < this.jobs.length) {
      this.pump(50);
      entry = this.buffers.get(sfxKey(req.family, req.slot, 0));
    }
    if (!entry) return 'drop';
    const variant = Math.floor(this.rng.next() * this.cfg.variants);
    const e = this.buffers.get(sfxKey(req.family, req.slot, variant)) ?? entry;
    const rate = playbackRate(e.info.tonal, key, this.rng, this.cfg);
    const ctx = this.host.ctx;
    const t = ctx.currentTime;
    const d = this.mixer.request({ family: req.family, kind: req.kind, peak: e.info.peak, duration: e.buf.duration / rate, time: t, gain: req.gain });
    if (d.action === 'drop') return 'drop';
    if (d.action === 'merge') {
      const v = this.live.get(d.id);
      if (v) v.chain.gain.gain.setTargetAtTime(d.gain, t, 0.01);
      return 'merge';
    }
    for (const id of d.evict) this.fadeOut(id, t);
    const c = this.chain();
    const src = ctx.createBufferSource();
    src.buffer = e.buf;
    src.playbackRate.value = rate;
    c.gain.gain.cancelScheduledValues(t);
    c.gain.gain.setValueAtTime(d.gain, t);
    c.pan.pan.setValueAtTime(panFor(req.x, arenaWidth, this.cfg), t);
    src.connect(c.gain);
    c.gain.connect(c.pan);
    c.pan.connect(this.host.sub[this.cfg.bus[req.kind]]);
    this.connected += 3;
    this.host.voices++;
    this.live.set(d.id, { src, chain: c });
    src.onended = () => this.finish(d.id);
    src.start(t);
    // Kein Nachklingen über die Pufferlänge hinaus: stop zur Sicherheit am Ende
    src.stop(t + e.buf.duration / rate + 0.01);
    if (this.cfg.duck.kinds.includes(req.kind)) this.host.duckMusic(this.cfg.duck.db, this.cfg.duck.seconds);
    return 'play';
  }

  /** Verdrängte Stimme kurz ausblenden (≥ 20 ms, kein Klick) und dann beenden */
  private fadeOut(id: number, t: number): void {
    const v = this.live.get(id);
    if (!v) return;
    v.chain.gain.gain.cancelScheduledValues(t);
    v.chain.gain.gain.setTargetAtTime(0, t, 0.008);
    try {
      v.src.stop(t + 0.04);
    } catch {
      /* schon gestoppt */
    }
  }

  private finish(id: number): void {
    const v = this.live.get(id);
    if (!v) return;
    this.live.delete(id);
    this.mixer.release(id);
    v.src.onended = null;
    v.src.disconnect();
    v.chain.gain.disconnect();
    v.chain.pan.disconnect();
    this.connected -= 3;
    this.host.voices--;
    // Pool: genug für alle Stimmen plus gerade ausblendende verdrängte Stimmen
    if (this.pool.length < this.cfg.voices.all * 2 + 4) this.pool.push(v.chain);
  }

  /** Alles sofort leise beenden (Match verlassen) */
  stopAll(): void {
    const t = this.host.ctx.currentTime;
    for (const id of [...this.live.keys()]) this.fadeOut(id, t);
  }
}
