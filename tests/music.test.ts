import { describe, expect, it } from 'vitest';
import { LoopSequencer, MusicDirector, type MusicOut } from '../src/logic/music/director';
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
  type KitDef,
  type NoteEvent,
} from '../src/logic/music/musicConfig';

const cfg = getMusicConfig();

class FakeOut implements MusicOut {
  t = 0;
  notes: { track: number; time: number; ev: NoteEvent; kit: string }[] = [];
  begun: { track: number; at: number }[] = [];
  ended: { track: number; at: number; fade: number }[] = [];
  preview = false;
  now(): number {
    return this.t;
  }
  beginTrack(track: number, at: number): void {
    this.begun.push({ track, at });
  }
  endTrack(track: number, at: number, fade: number): void {
    this.ended.push({ track, at, fade });
  }
  note(track: number, ev: NoteEvent, time: number, _d: number, kit: KitDef): void {
    this.notes.push({ track, time, ev, kit: kit.id });
  }
  setPreview(on: boolean): void {
    this.preview = on;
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
  it('Loop ohne Lücken über die Loop-Grenze', () => {
    const k = cfg.kits[0];
    const loop = compileSection(k, 'menu');
    const seq = new LoopSequencer(loop, 1);
    const len = loop.steps * loop.stepDur;
    const ev = seq.collect(1 + len * 2.5, 1);
    // Taktanfänge der Flächen müssen exakt im Raster liegen, auch nach dem Loop-Ende
    const pads = ev.filter((e) => e.ev.part === 'pad' && e.ev.step === 0).map((e) => e.time);
    expect(pads.length).toBeGreaterThanOrEqual(3 * 3);
    const loopStarts = [...new Set(pads.map((t) => t.toFixed(6)))].map(Number);
    expect(loopStarts[1] - loopStarts[0]).toBeCloseTo(len, 6);
    expect(loopStarts[2] - loopStarts[1]).toBeCloseTo(len, 6);
    // Zeiten steigen ohne Sprung (jeder Schritt im Raster)
    for (const e of ev) {
      const k = (e.time - 1) / loop.stepDur;
      expect(Math.abs(k - Math.round(k))).toBeLessThan(1e-6);
    }
  });

  it('wechselt weich zwischen Menü, Kampf und Endphase', () => {
    const out = new FakeOut();
    const d = new MusicDirector(out, 'burghalle');
    d.setScene('menu');
    runFor(d, out, 2);
    expect(d.current).toEqual({ kit: 'burghalle', section: 'menu' });
    d.setScene('match');
    expect(d.current?.section).toBe('match');
    expect(out.ended[out.ended.length - 1].fade).toBeCloseTo(cfg.crossfade, 5);
    d.setIntense(true);
    expect(d.current?.section).toBe('intense');
    runFor(d, out, 3);
    expect(out.notes.length).toBeGreaterThan(10);
  });

  it('Kit zur Laufzeit wechseln und "Aus"', () => {
    const out = new FakeOut();
    const d = new MusicDirector(out, 'burghalle');
    d.setScene('match');
    runFor(d, out, 1);
    d.setKit('eisenfeuer');
    runFor(d, out, 1);
    expect(d.current?.kit).toBe('eisenfeuer');
    expect(out.notes[out.notes.length - 1].kit).toBe('eisenfeuer');
    d.setKit(KIT_OFF);
    const n = out.notes.length;
    runFor(d, out, 3);
    expect(d.current).toBeNull();
    expect(out.notes.length).toBe(n);
    // unbekanntes Kit: Standard
    d.setKit('gibtsnicht');
    expect(d.kit).toBe('burghalle');
  });

  it('pausiert im Hintergrund und holt danach nichts nach', () => {
    const out = new FakeOut();
    const d = new MusicDirector(out, 'taverne');
    d.setScene('menu');
    runFor(d, out, 1);
    d.setHidden(true);
    const n = out.notes.length;
    runFor(d, out, 5);
    expect(out.notes.length).toBe(n);
    d.setHidden(false);
    runFor(d, out, 0.5);
    const after = out.notes.slice(n);
    expect(after.length).toBeGreaterThan(0);
    // keine Töne in der Vergangenheit geplant
    for (const x of after) expect(x.time).toBeGreaterThan(out.t - 1);
  });

  it('Sieg-Fanfare, danach wieder Menümusik; Vorhören endet von selbst', () => {
    const out = new FakeOut();
    const d = new MusicDirector(out, 'katakomben');
    d.setScene('match');
    runFor(d, out, 1);
    d.stinger('victory');
    expect(d.current).toBeNull();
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
