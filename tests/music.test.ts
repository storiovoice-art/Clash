import { describe, expect, it } from 'vitest';
import { getAudioConfig } from '../src/logic/audio/audioConfig';
import { MusicDirector, type MusicOut } from '../src/logic/music/director';
import {
  chordTones,
  compileSection,
  compileStinger,
  degreeOffset,
  getMusicConfig,
  KIT_OFF,
  MUSIC_SECTIONS,
  SCALES,
  validateMusic,
} from '../src/logic/music/musicConfig';

const cfg = getMusicConfig();

class FakeOut implements MusicOut {
  t = 0;
  rendered = new Set<string>();
  plays: { voice: number; kit: string; piece: string; at: number; fade: number; loop: boolean }[] = [];
  stops: { voice: number; at: number; fade: number }[] = [];
  preview = false;
  constructor(all = true) {
    if (all) for (const k of cfg.kits) for (const p of ['intro', 'menu', 'match', 'intense', 'victory', 'defeat']) this.rendered.add(`${k.id}/${p}`);
  }
  now(): number {
    return this.t;
  }
  ready(kit: string, piece: string): boolean {
    return this.rendered.has(`${kit}/${piece}`);
  }
  duration(_kit: string, piece: string): number {
    return piece === 'intro' ? 2.5 : piece === 'victory' || piece === 'defeat' ? 5 : 20;
  }
  start(voice: number, kit: string, piece: string, at: number, fade: number, loop: boolean): void {
    this.plays.push({ voice, kit, piece, at, fade, loop });
  }
  stop(voice: number, at: number, fade: number): void {
    this.stops.push({ voice, at, fade });
  }
  setPreview(on: boolean): void {
    this.preview = on;
  }
  /** gleichzeitig hörbare Stimmen (ohne die gerade ausgeblendeten) */
  get audible(): number {
    return this.plays.filter((p) => !this.stops.some((s) => s.voice === p.voice)).length;
  }
}

function runFor(d: MusicDirector, out: FakeOut, seconds: number, dt = 0.1): void {
  for (let i = 0; i < seconds / dt; i++) {
    out.t += dt;
    d.tick();
  }
}

describe('Musik-Kits: Konfiguration', () => {
  it('vier Kits, gültig, mit allen Abschnitten und Jingles', () => {
    expect(validateMusic(cfg)).toEqual([]);
    expect(cfg.kits.map((k) => k.id)).toEqual(['burghalle', 'taverne', 'katakomben', 'eisenfeuer']);
    expect(cfg.default).toBe('burghalle');
    for (const k of cfg.kits) {
      expect(k.name.length).toBeGreaterThan(2);
      expect(k.description.length).toBeGreaterThan(10);
      for (const s of MUSIC_SECTIONS) {
        const loop = compileSection(k, s);
        expect(loop.steps).toBeGreaterThan(0);
        expect(loop.byStep.flat().length).toBeGreaterThan(10);
      }
      expect(compileStinger(k, 'victory').events.length).toBeGreaterThan(2);
      expect(compileStinger(k, 'defeat').events.length).toBeGreaterThan(2);
      // für später vorbereitet: Dateien je Abschnitt (noch nicht genutzt)
      expect('files' in k).toBe(true);
    }
  });

  it('Notation: Stufen, Vorzeichen, Oktaven und Akkorde', () => {
    expect(degreeOffset('1', SCALES.minor)).toBe(0);
    expect(degreeOffset('3', SCALES.minor)).toBe(3);
    expect(degreeOffset('#7', SCALES.minor)).toBe(11);
    expect(degreeOffset("5'", SCALES.major)).toBe(19);
    expect(degreeOffset('1,', SCALES.major)).toBe(-12);
    expect(chordTones(50, 'minor', '1')).toEqual([50, 53, 57]);
    expect(chordTones(50, 'minor', '5M')).toEqual([57, 61, 64]);
    expect(chordTones(55, 'major', '5')).toEqual([62, 66, 69]);
  });

  it('Endphase ist schneller als Kampf, Kampf schneller als Menü', () => {
    for (const k of cfg.kits) expect(k.sections.intense.tempo).toBeGreaterThan(k.sections.match.tempo);
    for (const k of cfg.kits) expect(k.sections.match.tempo).toBeGreaterThan(k.sections.menu.tempo);
  });

  it('niedrige Qualität spielt weniger Ebenen', () => {
    for (const k of cfg.kits) {
      const full = compileSection(k, 'match').byStep.flat().length;
      const low = compileSection(k, 'match', true).byStep.flat().length;
      expect(low).toBeLessThanOrEqual(full);
    }
    const k = cfg.kits.find((x) => x.id === 'eisenfeuer')!;
    expect(compileSection(k, 'match', true).byStep.flat().some((e) => e.voice === 'hat')).toBe(false);
  });
});

describe('Musik: Ablauf', () => {
  it('wechselt weich zwischen Menü, Kampf und Endphase, nie doppelt', () => {
    const out = new FakeOut();
    const d = new MusicDirector(out, 'burghalle');
    d.setScene('menu');
    runFor(d, out, 2);
    expect(d.current).toEqual({ kit: 'burghalle', section: 'menu' });
    d.setScene('match');
    expect(d.current?.section).toBe('match');
    expect(out.stops[out.stops.length - 1].fade).toBeCloseTo(getAudioConfig().music.crossfade, 5);
    expect(out.plays[out.plays.length - 1].fade).toBeCloseTo(getAudioConfig().music.crossfade, 5);
    d.setIntense(true);
    expect(d.current?.section).toBe('intense');
    runFor(d, out, 3);
    expect(out.audible).toBe(1);
    expect(out.plays.every((p) => p.loop)).toBe(true);
  });

  it('Kit zur Laufzeit wechseln und "Aus"', () => {
    const out = new FakeOut();
    const d = new MusicDirector(out, 'burghalle');
    d.setScene('match');
    runFor(d, out, 1);
    d.setKit('eisenfeuer');
    runFor(d, out, 1);
    expect(d.current?.kit).toBe('eisenfeuer');
    expect(out.plays[out.plays.length - 1].kit).toBe('eisenfeuer');
    d.setKit(KIT_OFF);
    const n = out.plays.length;
    runFor(d, out, 3);
    expect(d.current).toBeNull();
    expect(out.plays.length).toBe(n);
    expect(out.audible).toBe(0);
    // unbekanntes Kit: Standard
    d.setKit('gibtsnicht');
    expect(d.kit).toBe('burghalle');
  });

  it('noch nicht gerendertes Stück: wartet und startet, sobald es fertig ist', () => {
    const out = new FakeOut(false);
    const d = new MusicDirector(out, 'taverne');
    d.setScene('menu');
    runFor(d, out, 1);
    expect(out.plays).toHaveLength(0);
    out.rendered.add('taverne/menu');
    runFor(d, out, 0.2);
    expect(out.plays).toHaveLength(1);
  });

  it('pausiert im Hintergrund ohne Umschalten und ohne Doppelwiedergabe', () => {
    const out = new FakeOut();
    const d = new MusicDirector(out, 'taverne');
    d.setScene('menu');
    runFor(d, out, 1);
    d.setHidden(true);
    const n = out.plays.length;
    d.setScene('match');
    runFor(d, out, 5);
    expect(out.plays.length).toBe(n);
    d.setHidden(false);
    runFor(d, out, 0.5);
    expect(d.current?.section).toBe('match');
    expect(out.audible).toBe(1);
  });

  it('Sieg-Fanfare, danach wieder Menümusik; Vorhören endet von selbst', () => {
    const out = new FakeOut();
    const d = new MusicDirector(out, 'katakomben');
    d.setScene('match');
    runFor(d, out, 1);
    d.playStinger('victory');
    expect(d.current?.section).toBe('victory');
    expect(out.plays[out.plays.length - 1].loop).toBe(false);
    runFor(d, out, 12);
    expect(d.current?.section).toBe('menu');
    d.startPreview('taverne');
    expect(out.preview).toBe(true);
    runFor(d, out, 1);
    expect(d.current).toEqual({ kit: 'taverne', section: 'match' });
    runFor(d, out, cfg.previewSeconds + 1);
    expect(out.preview).toBe(false);
    expect(d.current).toEqual({ kit: 'katakomben', section: 'menu' });
  });
});
