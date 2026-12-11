// Gerenderte Musik des gewählten Kits als AudioBuffer (höchstens ein Kit im Speicher, plus kurz das
// Vorhör-Stück). Rendert portionsweise: im Ladebildschirm mit dessen Zeitbudget, sonst im Hintergrund
// mit kleinem Budget pro Bild. Spielt die Puffer über den Musik-Bus ab (Schleifen nahtlos).
import { getAudioConfig } from '../../logic/audio/audioConfig';
import { ALL_PIECES, PieceRenderJob, type MusicPiece, type RenderedPiece } from '../../logic/audio/musicRender';
import type { MusicOut } from '../../logic/music/director';
import { kitById, KIT_OFF } from '../../logic/music/musicConfig';
import type { AudioEngine } from './engine';

const key = (kit: string, piece: MusicPiece) => `${kit}/${piece}`;

export class MusicLibrary implements MusicOut {
  private buffers = new Map<string, AudioBuffer>();
  private jobs: PieceRenderJob[] = [];
  private jobKits: string[] = [];
  private voices = new Map<number, { src: AudioBufferSourceNode; gain: GainNode }>();
  private previewGain: GainNode;
  private pumping = false;
  /** Bytes der gerenderten Puffer */
  bytes = 0;
  onReady: (() => void) | null = null;

  constructor(
    private engine: AudioEngine,
    private previewBoost: () => number,
  ) {
    this.previewGain = engine.ctx.createGain();
    this.previewGain.gain.value = 0;
    this.previewGain.connect(engine.duck);
  }

  // ---------------- Rendern

  /** Kit vorbereiten: zuerst die angegebenen Stücke, alle anderen danach. Andere Kits werden verworfen. */
  want(kit: string, first: MusicPiece[] = ['intro', 'menu']): void {
    if (kit === KIT_OFF || !kitById(kit)) return;
    for (const k of [...this.buffers.keys()]) if (!k.startsWith(kit + '/') && !this.inUse(k)) this.drop(k);
    this.jobs = this.jobs.filter((j, i) => this.jobKits[i] === kit);
    this.jobKits = this.jobKits.filter((k) => k === kit);
    const order = [...first, ...ALL_PIECES.filter((p) => !first.includes(p))];
    for (const p of order) this.queue(kit, p);
    // Reihenfolge der Wünsche gilt auch für bereits eingereihte Stücke
    this.jobs.sort((a, b) => order.indexOf(a.piece) - order.indexOf(b.piece));
  }

  /** Nur ein Stück eines anderen Kits (Vorhören). */
  wantPiece(kit: string, piece: MusicPiece): void {
    if (!kitById(kit)) return;
    this.queue(kit, piece, true);
  }

  private queue(kit: string, piece: MusicPiece, front = false): void {
    if (this.buffers.has(key(kit, piece))) return;
    if (this.jobs.some((j, i) => this.jobKits[i] === kit && j.piece === piece)) return;
    const job = new PieceRenderJob(kitById(kit)!, piece);
    if (front) {
      this.jobs.unshift(job);
      this.jobKits.unshift(kit);
    } else {
      this.jobs.push(job);
      this.jobKits.push(kit);
    }
  }

  private inUse(k: string): boolean {
    return [...this.voices.values()].some((v) => v.src.buffer && this.buffers.get(k) === v.src.buffer);
  }

  private drop(k: string): void {
    const b = this.buffers.get(k);
    if (!b) return;
    this.bytes -= b.length * b.numberOfChannels * 4;
    this.buffers.delete(k);
  }

  get pending(): number {
    return this.jobs.length;
  }

  /** Fortschritt der angefragten Stücke eines Kits (0..1). */
  progress(kit: string, pieces: MusicPiece[]): number {
    let done = 0;
    for (const p of pieces) {
      if (this.buffers.has(key(kit, p))) done += 1;
      else {
        const i = this.jobs.findIndex((j, n) => this.jobKits[n] === kit && j.piece === p);
        if (i >= 0) done += this.jobs[i].progress * 0.95;
      }
    }
    return pieces.length ? done / pieces.length : 1;
  }

  /** Rendert im Zeitbudget weiter. Liefert true, wenn nichts mehr ansteht. */
  pump(budgetMs: number): boolean {
    const t0 = performance.now();
    const per = getAudioConfig().music.notesPerTask;
    while (this.jobs.length && performance.now() - t0 < budgetMs) {
      const job = this.jobs[0];
      if (job.step(per)) {
        this.jobs.shift();
        const kit = this.jobKits.shift()!;
        this.store(kit, job.result!);
        this.onReady?.();
      }
    }
    return this.jobs.length === 0;
  }

  /** Hintergrund-Rendern mit kleinem Budget je Bild (z. B. nach einem Kit-Wechsel). */
  pumpInBackground(budgetMs = 5): void {
    if (this.pumping) return;
    this.pumping = true;
    const run = () => {
      if (this.pump(budgetMs)) {
        this.pumping = false;
        return;
      }
      window.setTimeout(run, 16);
    };
    window.setTimeout(run, 0);
  }

  private store(kit: string, r: RenderedPiece): void {
    const ctx = this.engine.ctx;
    const buf = ctx.createBuffer(r.channels.length, r.channels[0].length, r.sr);
    r.channels.forEach((d, i) => buf.copyToChannel(d as Float32Array<ArrayBuffer>, i));
    this.buffers.set(key(kit, r.piece), buf);
    this.bytes += buf.length * buf.numberOfChannels * 4;
  }

  // ---------------- MusicOut

  now(): number {
    return this.engine.ctx.currentTime;
  }

  ready(kit: string, piece: MusicPiece): boolean {
    return this.buffers.has(key(kit, piece));
  }

  duration(kit: string, piece: MusicPiece): number {
    return this.buffers.get(key(kit, piece))?.duration ?? 0;
  }

  start(voice: number, kit: string, piece: MusicPiece, at: number, fade: number, loop: boolean): void {
    const buf = this.buffers.get(key(kit, piece));
    if (!buf) return;
    const ctx = this.engine.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    // weiche Einblendung (mindestens 5 ms)
    gain.gain.setTargetAtTime(1, at, Math.max(0.005, fade) / 3);
    src.connect(gain);
    gain.connect(this.engine.music);
    gain.connect(this.previewGain);
    src.start(at);
    this.engine.voices++;
    this.voices.set(voice, { src, gain });
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
      if (this.voices.get(voice)?.src === src) this.voices.delete(voice);
      this.engine.voices--;
    };
  }

  stop(voice: number, at: number, fade: number): void {
    const v = this.voices.get(voice);
    if (!v) return;
    const f = Math.max(0.02, fade);
    v.gain.gain.cancelScheduledValues(at);
    v.gain.gain.setTargetAtTime(0, at, f / 3);
    try {
      v.src.stop(at + f * 3);
    } catch {
      // schon beendet
    }
  }

  setPreview(on: boolean): void {
    this.previewGain.gain.setTargetAtTime(on ? this.previewBoost() : 0, this.engine.ctx.currentTime, 0.1);
  }

  /** Musik-Stimmen hart freigeben (z. B. beim Beenden der App) – hier nur für Tests der Freigabe. */
  get activeVoices(): number {
    return this.voices.size;
  }
}
