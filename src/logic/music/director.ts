// Musiksteuerung: welches Stück welches Kits gerade läuft (Startsound, Menü, Kampf, Endphase, Fanfare,
// Jingle), weiche Überblendungen, Vorhören und Pause im Hintergrund. Die Stücke sind vorab offline
// gerendert (src/logic/audio/musicRender.ts); die Ausgabe spielt nur noch fertige Puffer ab.
import { getAudioConfig } from '../audio/audioConfig';
import type { MusicPiece } from '../audio/musicRender';
import { getMusicConfig, KIT_OFF, kitById, type MusicConfig, type MusicSection, type StingerKind } from './musicConfig';

export type MusicScene = 'loading' | 'menu' | 'match' | 'result';

/** Klangausgabe (WebAudio-Puffer im Spiel, Attrappe in Tests). Zeiten in Sekunden der Audio-Uhr. */
export interface MusicOut {
  now(): number;
  /** Ist das Stück des Kits schon gerendert? */
  ready(kit: string, piece: MusicPiece): boolean;
  /** Länge des gerenderten Stücks (s) */
  duration(kit: string, piece: MusicPiece): number;
  /** Startet ein Stück (Schleife oder einmalig) und blendet über fade ein. */
  start(voice: number, kit: string, piece: MusicPiece, at: number, fade: number, loop: boolean): void;
  /** Blendet eine Stimme ab at über fade aus und gibt sie danach frei. */
  stop(voice: number, at: number, fade: number): void;
  /** Vorhören mit Mindestlautstärke (auch wenn die Musik leise gestellt ist) */
  setPreview(on: boolean): void;
}

interface Playing {
  voice: number;
  kit: string;
  piece: MusicPiece;
  /** Ende eines einmaligen Stücks (Infinity bei Schleifen) */
  until: number;
}

export class MusicDirector {
  private cfg: MusicConfig;
  private kitId: string;
  private scene: MusicScene = 'menu';
  private intense = false;
  private hidden = false;
  private playing: Playing | null = null;
  private voiceSeq = 1;
  private stinger: { kind: StingerKind; until: number } | null = null;
  private intro: { until: number } | null = null;
  private preview: { kit: string; until: number } | null = null;
  /** Wie oft ein Stück gestartet wurde (Tests, Diagnose) */
  readonly starts: { kit: string; piece: MusicPiece; at: number }[] = [];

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

  get current(): { kit: string; section: MusicPiece } | null {
    return this.playing ? { kit: this.playing.kit, section: this.playing.piece } : null;
  }

  /** Anzahl gleichzeitig hörbarer Musik-Stimmen ohne Überblendung (0 oder 1). */
  get active(): number {
    return this.playing ? 1 : 0;
  }

  setKit(id: string): void {
    this.kitId = id === KIT_OFF || kitById(id, this.cfg) ? id : this.cfg.default;
    this.tick();
  }

  setScene(s: MusicScene): void {
    if (s !== 'match') this.intense = false;
    if (s !== 'result') this.stinger = null;
    this.scene = s;
    this.tick();
  }

  setIntense(on: boolean): void {
    if (this.intense === on) return;
    this.intense = on;
    this.tick();
  }

  /** App im Hintergrund: nichts umschalten (der Audio-Kontext pausiert); danach ohne Nachholen weiter. */
  setHidden(h: boolean): void {
    this.hidden = h;
    if (!h) this.tick();
  }

  /**
   * Startsound beim Kaltstart (nur im Ladebildschirm). Liefert true, wenn er spielt.
   * Kit "Aus", Hintergrund oder fehlender Puffer: kein Startsound.
   */
  playIntro(): boolean {
    if (this.kitId === KIT_OFF || this.hidden || this.intro || !this.out.ready(this.kitId, 'intro')) return false;
    const now = this.out.now();
    this.intro = { until: now + this.out.duration(this.kitId, 'intro') };
    this.tick();
    return true;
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
  playStinger(kind: StingerKind): void {
    this.scene = 'result';
    this.intense = false;
    const now = this.out.now();
    const kit = this.kitId;
    const ok = kit !== KIT_OFF && !this.hidden && this.out.ready(kit, kind);
    this.stinger = { kind, until: ok ? now + 0.3 + this.out.duration(kit, kind) : now };
    this.tick();
  }

  private desired(now: number): { kit: string; piece: MusicPiece; loop: boolean } | null {
    if (this.preview && now >= this.preview.until) {
      this.preview = null;
      this.out.setPreview(false);
    }
    if (this.preview) return { kit: this.preview.kit, piece: 'match', loop: true };
    if (this.intro && now >= this.intro.until) this.intro = null;
    if (this.kitId === KIT_OFF) return null;
    const kit = this.kitId;
    if (this.scene === 'loading') return this.intro ? { kit, piece: 'intro', loop: false } : null;
    if (this.scene === 'result' && this.stinger && now < this.stinger.until) {
      return this.stinger.until - now > 0.05 && this.out.ready(kit, this.stinger.kind) ? { kit, piece: this.stinger.kind, loop: false } : null;
    }
    const section: MusicSection = this.scene === 'match' ? (this.intense ? 'intense' : 'match') : 'menu';
    return { kit, piece: section, loop: true };
  }

  private fadeOut(now: number, fade: number): void {
    if (!this.playing) return;
    this.out.stop(this.playing.voice, now, fade);
    this.playing = null;
  }

  /** Regelmäßig aufrufen (z. B. alle 100 ms) und bei jeder Änderung: Umschalten mit Überblendung. */
  tick(): void {
    if (this.hidden) return;
    const now = this.out.now();
    const fade = getAudioConfig().music.crossfade;
    if (this.playing && now >= this.playing.until) this.playing = null;
    const want = this.desired(now);
    const p = this.playing;
    if (!want) {
      // Startsound bzw. Fanfare dürfen ausklingen, Schleifen werden ausgeblendet
      if (p && p.until === Infinity) this.fadeOut(now, fade);
      return;
    }
    if (p && p.kit === want.kit && p.piece === want.piece) return;
    if (!this.out.ready(want.kit, want.piece)) {
      // noch nicht gerendert: anderes Kit ausblenden, sonst das Laufende behalten
      if (p && p.kit !== want.kit) this.fadeOut(now, fade);
      return;
    }
    // Übergang vom Startsound ins Menü mit eigener Überblendzeit
    const f = p?.piece === 'intro' ? getAudioConfig().intro.fadeToMenu : fade;
    const stingerStart = want.piece === 'victory' || want.piece === 'defeat';
    this.fadeOut(now, stingerStart ? 0.5 : f);
    const voice = this.voiceSeq++;
    const at = now + (stingerStart ? 0.3 : 0.02);
    // Einmalige Stücke starten mit kurzer Einblendung, Schleifen mit Überblendung
    this.out.start(voice, want.kit, want.piece, at, want.loop ? f : 0.01, want.loop);
    this.starts.push({ kit: want.kit, piece: want.piece, at });
    this.playing = { voice, kit: want.kit, piece: want.piece, until: want.loop ? Infinity : at + this.out.duration(want.kit, want.piece) };
  }
}
