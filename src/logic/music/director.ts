// Musiksteuerung: welcher Abschnitt welches Kits gerade läuft, nahtlose Loops, weiche Überblendungen,
// Endphase, Sieg/Niederlage, Vorhören und Pause im Hintergrund. Plant Töne mit Vorlauf (lookahead)
// über eine Ausgabe-Schnittstelle; die WebAudio-Klangerzeugung steckt im Spiel (src/game/music).
import {
  compileSection,
  compileStinger,
  getMusicConfig,
  KIT_OFF,
  kitById,
  type CompiledLoop,
  type KitDef,
  type MusicConfig,
  type MusicSection,
  type NoteEvent,
  type StingerKind,
} from './musicConfig';

export type MusicScene = 'menu' | 'match' | 'result';

/** Klangausgabe (WebAudio im Spiel, Attrappe in Tests). Zeiten in Sekunden der Audio-Uhr. */
export interface MusicOut {
  now(): number;
  /** Neue Spur, blendet ab at über fade Sekunden ein */
  beginTrack(track: number, at: number, fade: number): void;
  /** Spur ab at über fade Sekunden ausblenden und danach freigeben */
  endTrack(track: number, at: number, fade: number): void;
  note(track: number, ev: NoteEvent, time: number, stepDur: number, kit: KitDef): void;
  /** Vorhören mit Mindestlautstärke (auch wenn die Musik leise gestellt ist) */
  setPreview(on: boolean): void;
}

/** Nahtloser Loop: Schritt n liegt immer bei start + n * stepDur, über Loop-Grenzen hinweg. */
export class LoopSequencer {
  private next = 0;
  constructor(
    readonly loop: CompiledLoop,
    private start: number,
  ) {}

  get startTime(): number {
    return this.start;
  }

  /** Alle Ereignisse bis until; nach langer Pause (Hintergrund) wird ohne Nachholen neu angesetzt. */
  collect(until: number, now: number): { time: number; ev: NoteEvent }[] {
    const out: { time: number; ev: NoteEvent }[] = [];
    const d = this.loop.stepDur;
    if (this.start + this.next * d < now - 0.25) {
      // zu weit zurück (Hintergrund): beim aktuellen Schritt weitermachen statt alles nachzuholen
      this.next = Math.ceil((now - this.start) / d);
    }
    while (this.start + this.next * d < until) {
      const t = this.start + this.next * d;
      for (const ev of this.loop.byStep[this.next % this.loop.steps]) out.push({ time: t, ev });
      this.next++;
    }
    return out;
  }

  /** Zeit des nächsten Takt- bzw. Loopanfangs ab t (für sauberes Umschalten). */
  nextBoundary(t: number, stepsPerBar: number): number {
    const d = this.loop.stepDur;
    const n = Math.ceil((t - this.start) / (d * stepsPerBar) - 1e-9);
    return this.start + n * stepsPerBar * d;
  }
}

interface Playing {
  track: number;
  kit: KitDef;
  section: MusicSection;
  seq: LoopSequencer;
}

export class MusicDirector {
  private cfg: MusicConfig;
  private kitId: string;
  private scene: MusicScene = 'menu';
  private intense = false;
  private hidden = false;
  private low = false;
  private playing: Playing | null = null;
  private trackSeq = 1;
  private stingerUntil = -1;
  private preview: { kit: string; until: number } | null = null;
  /** Alle geplanten Töne (nur für Tests und Statistik) */
  scheduled = 0;

  constructor(
    private out: MusicOut,
    kitId: string,
    cfg: MusicConfig = getMusicConfig(),
  ) {
    this.cfg = cfg;
    this.kitId = kitId === KIT_OFF || kitById(kitId, cfg) ? kitId : cfg.default;
  }

  get kit(): string {
    return this.kitId;
  }

  get current(): { kit: string; section: MusicSection } | null {
    return this.playing ? { kit: this.playing.kit.id, section: this.playing.section } : null;
  }

  setKit(id: string): void {
    this.kitId = id === KIT_OFF || kitById(id, this.cfg) ? id : this.cfg.default;
    this.tick();
  }

  setScene(s: MusicScene): void {
    if (s !== 'match') this.intense = false;
    if (s !== 'result') this.stingerUntil = -1;
    this.scene = s;
    this.tick();
  }

  setIntense(on: boolean): void {
    if (this.intense === on) return;
    this.intense = on;
    this.tick();
  }

  setLowQuality(low: boolean): void {
    this.low = low;
  }

  /** App im Hintergrund: nichts mehr planen; danach wird ohne Nachholen weitergespielt. */
  setHidden(h: boolean): void {
    this.hidden = h;
    if (!h) this.tick();
  }

  /** Kurz in ein Kit hineinhören (Abschnitt "Kampf"), danach zurück. */
  startPreview(kitId: string): void {
    if (!kitById(kitId, this.cfg)) return;
    this.preview = { kit: kitId, until: this.out.now() + this.cfg.previewSeconds };
    this.out.setPreview(true);
    this.tick();
  }

  stopPreview(): void {
    if (!this.preview) return;
    this.preview = null;
    this.out.setPreview(false);
    this.tick();
  }

  get previewing(): string | null {
    return this.preview?.kit ?? null;
  }

  /** Siegesfanfare bzw. Niederlagen-Jingle; danach leise Menümusik. */
  stinger(kind: StingerKind): void {
    this.scene = 'result';
    this.intense = false;
    const kit = this.kitId === KIT_OFF ? null : kitById(this.kitId, this.cfg);
    const now = this.out.now();
    this.fadeOutPlaying(now, 0.5);
    if (!kit || this.hidden) {
      this.stingerUntil = now;
      return;
    }
    const st = compileStinger(kit, kind);
    const track = this.trackSeq++;
    const at = now + 0.3;
    this.out.beginTrack(track, at, 0.02);
    for (const ev of st.events) {
      this.out.note(track, ev, at + ev.step * st.stepDur, st.stepDur, kit);
      this.scheduled++;
    }
    const end = at + st.steps * st.stepDur;
    this.out.endTrack(track, end, 0.6);
    this.stingerUntil = end + 0.4;
  }

  private desired(now: number): { kit: KitDef; section: MusicSection } | null {
    if (this.preview && now >= this.preview.until) {
      this.preview = null;
      this.out.setPreview(false);
    }
    if (this.preview) return { kit: kitById(this.preview.kit, this.cfg)!, section: 'match' };
    if (this.kitId === KIT_OFF) return null;
    const kit = kitById(this.kitId, this.cfg)!;
    if (this.scene === 'result' && now < this.stingerUntil) return null;
    if (this.scene === 'match') return { kit, section: this.intense ? 'intense' : 'match' };
    return { kit, section: 'menu' };
  }

  private fadeOutPlaying(now: number, fade: number): void {
    if (!this.playing) return;
    this.out.endTrack(this.playing.track, now, fade);
    this.playing = null;
  }

  /** Regelmäßig aufrufen (z. B. alle 100 ms): Umschalten und Töne mit Vorlauf planen. */
  tick(): void {
    if (this.hidden) return;
    const now = this.out.now();
    const want = this.desired(now);
    const p = this.playing;
    if (!want) {
      this.fadeOutPlaying(now, this.cfg.crossfade);
      return;
    }
    if (!p || p.kit.id !== want.kit.id || p.section !== want.section) {
      // weiche Überblendung zwischen Menü, Kampf, Endphase und Kits
      const fade = this.cfg.crossfade;
      this.fadeOutPlaying(now, fade);
      const loop = compileSection(want.kit, want.section, this.low);
      const track = this.trackSeq++;
      const start = now + 0.06;
      this.out.beginTrack(track, start, fade);
      this.playing = { track, kit: want.kit, section: want.section, seq: new LoopSequencer(loop, start) };
    }
    const cur = this.playing!;
    for (const { time, ev } of cur.seq.collect(now + this.cfg.lookahead, now)) {
      this.out.note(cur.track, ev, time, cur.seq.loop.stepDur, cur.kit);
      this.scheduled++;
    }
  }
}
