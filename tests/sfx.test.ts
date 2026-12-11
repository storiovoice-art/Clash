import { describe, expect, it } from 'vitest';
import { Bot } from '../src/logic/bot';
import { Match, type MatchEvent } from '../src/logic/match';
import { getAudioConfig, makeupDb, SOUND_KINDS, type SoundKind } from '../src/logic/audio/audioConfig';
import { AudioRng } from '../src/logic/audio/dsp';
import { measure, toDb } from '../src/logic/audio/measure';
import { SfxMixer, type AttackSoundMode } from '../src/logic/audio/mixer';
import { familyIds, familySlots, maxLengthOf, renderSfx, sfxJobs, type SfxBuffer } from '../src/logic/audio/sfxRender';
import { soundsFor, type SoundLookup, type SoundRequest } from '../src/logic/audio/soundEvents';
import { panFor, playbackRate, scaleNotesNear } from '../src/logic/audio/tuning';
import { getMusicConfig, SCALES } from '../src/logic/music/musicConfig';
import { SfxPlayer, type SfxHost } from '../src/game/audio/sfxPlayer';
import { cfg, clearTowers, newMatch, setHand } from './helpers';

const sfx = getAudioConfig().sfx;

function lookupFor(m: Match): SoundLookup {
  return {
    unit: (id) => {
      const e = m.entities.find((u) => u.id === id);
      return e ? { defId: e.defId, x: e.x } : null;
    },
    card: (id) => {
      const c = m.card(id);
      return { type: c.type, unit: c.unit };
    },
  };
}

/** Ereignisse eines Laufs sammeln und gleich (wie im Spiel) in Klang-Anfragen übersetzen */
function collect(m: Match, seconds: number, bots: Bot[] = []): { events: MatchEvent[]; sounds: { ev: MatchEvent; req: SoundRequest[]; defId: string | null }[] } {
  const look = lookupFor(m);
  const events: MatchEvent[] = [];
  const sounds: { ev: MatchEvent; req: SoundRequest[]; defId: string | null }[] = [];
  const dt = 1 / 30;
  for (let i = 0; i < seconds * 30 && !m.result; i++) {
    for (const b of bots) b.update(dt);
    m.step(dt);
    const ev = m.drainEvents();
    for (const b of bots) b.onEvents(ev);
    for (const e of ev) {
      events.push(e);
      sounds.push({ ev: e, req: soundsFor(e, look), defId: e.type === 'attack' ? (look.unit(e.id)?.defId ?? null) : null });
    }
  }
  return { events, sounds };
}

const buffers = new Map<string, SfxBuffer>();
function buf(family: string, slot: 'place' | 'attack' | 'impact' | 'main', v = 0): SfxBuffer {
  const k = `${family}/${slot}/${v}`;
  let b = buffers.get(k);
  if (!b) {
    const job = sfxJobs().find((j) => j.family === family && j.slot === slot && j.variant === v)!;
    b = renderSfx(family, slot, v, job.kind)!;
    buffers.set(k, b);
  }
  return b;
}

describe('Klänge: Klangfamilien', () => {
  it('jede Einheit, jede Karte, jeder Zauber und jede Fähigkeit hat eine Klangfamilie', () => {
    const fam = new Set(familyIds());
    for (const id of Object.keys(cfg.units)) {
      expect(sfx.units[id], id).toBeDefined();
      expect(fam.has(sfx.units[id])).toBe(true);
      expect(familySlots(sfx.units[id])).toContain('attack');
    }
    for (const c of cfg.cards) {
      if (c.type === 'spell') expect(familySlots(sfx.spells[c.id]), c.id).toContain('main');
      else expect(familySlots(sfx.cards[c.id] ?? sfx.units[c.unit!]), c.id).toContain('place');
    }
    for (const a of Object.values(sfx.abilities)) expect(familySlots(a)).toContain('main');
    expect(familySlots(sfx.tower)).toContain('main');
    // Einheiten mit Flächenschaden haben einen Aufprall
    for (const [id, u] of Object.entries(cfg.units)) if (u.splashRadius > 0 && u.projectileSpeed > 0) expect(familySlots(sfx.units[id]), id).toContain('impact');
  });

  it('alle Klänge (je 3 Varianten): kurz, ohne Übersteuern, ohne NaN, ohne Klicks, enden bei 0', () => {
    const jobs = sfxJobs();
    expect(jobs.filter((j) => j.family === 'knochen' && j.slot === 'attack').length).toBe(3);
    let bytes = 0;
    for (const j of jobs) {
      const b = renderSfx(j.family, j.slot, j.variant, j.kind)!;
      bytes += b.data.byteLength;
      const m = measure([b.data], b.sr);
      const name = `${j.family}/${j.slot}/${j.variant}`;
      expect(b.duration, name).toBeLessThanOrEqual(maxLengthOf(j.kind) + 1e-3);
      expect(m.nan, name).toBe(0);
      expect(m.clipped, name).toBe(0);
      expect(m.clicks, name).toBe(0);
      expect(Math.abs(b.data[0]), name).toBeLessThan(1e-3);
      expect(Math.abs(b.data[b.data.length - 1]), name).toBeLessThan(1e-3);
      expect(b.peak, name).toBeLessThanOrEqual(sfx.peaks[j.kind] + 1e-6);
    }
    expect(bytes / 1e6).toBeLessThan(16);
  }, 30_000);

  it('Varianten unterscheiden sich, Rendern ist deterministisch', () => {
    const a = renderSfx('schwert', 'attack', 0, 'melee')!;
    const b = renderSfx('schwert', 'attack', 1, 'melee')!;
    const a2 = renderSfx('schwert', 'attack', 0, 'melee')!;
    expect(Array.from(a.data)).toEqual(Array.from(a2.data));
    expect(Array.from(a.data.slice(0, 2000))).not.toEqual(Array.from(b.data.slice(0, 2000)));
  });
});

describe('Klänge: Ereignisse der Spiellogik', () => {
  it('pro Karte genau ein Platzieren-Klang, auch bei Schwärmen', () => {
    for (const card of ['skelettarmee', 'koboldarmee', 'fledermausschwarm', 'ritter', 'kanonenturm', 'koboldfass', 'graeber']) {
      const m = newMatch('duel', 3);
      clearTowers(m);
      m.players[0].mana.value = 10;
      setHand(m, 0, [card, 'ritter', 'riese', 'magier']);
      expect(m.playCard(0, 0, 9, 24).ok, card).toBe(true);
      const { sounds } = collect(m, 3);
      const places = sounds.flatMap((s) => s.req).filter((r) => r.kind === 'place');
      expect(places.length, card).toBe(1);
    }
  });

  it('genau ein Angriffsklang pro Angriff, Fernkampf beim Abschuss, Flächenschaden mit Aufprall', () => {
    const m = newMatch('duel', 5);
    m.players[0].mana.value = 10;
    m.players[1].mana.value = 10;
    setHand(m, 0, ['magier', 'ritter', 'riese', 'skelett']);
    setHand(m, 1, ['ritter', 'magier', 'riese', 'skelett']);
    m.playCard(0, 0, 9, 22);
    m.playCard(0, 1, 6, 22);
    m.playCard(1, 0, 9, 10);
    const { sounds } = collect(m, 25);
    const attacks = sounds.filter((s) => s.ev.type === 'attack');
    expect(attacks.length).toBeGreaterThan(5);
    for (const a of attacks) {
      const ev = a.ev as Extract<MatchEvent, { type: 'attack' }>;
      // Arena-Türme sind keine Karten und schießen leise; jede Karten-Einheit klingt genau einmal pro Angriff
      const isCardUnit = !!a.defId && a.defId in sfx.units;
      expect(a.req.length).toBe(isCardUnit ? 1 : 0);
      if (a.req.length) expect(a.req[0].kind).toBe(ev.melee ? 'melee' : 'ranged');
    }
    const impacts = sounds.filter((s) => s.ev.type === 'impact');
    expect(impacts.length).toBeGreaterThan(0);
    for (const i of impacts) expect(i.req.every((r) => r.kind === 'impact')).toBe(true);
  });

  it('kein Klang beim Tod einer Einheit, keine Lauf- oder Dauerklänge; Turm-Zerstörung klingt', () => {
    const m = new Match({ mode: 'duel', playerDeck: cfg.balance.botDecks[0], seed: 11 });
    const bots = [new Bot(m, 0, 'hard', 12), new Bot(m, 1, 'medium', 13)];
    const { sounds } = collect(m, 240, bots);
    const deaths = sounds.filter((s) => s.ev.type === 'death');
    expect(deaths.length).toBeGreaterThan(0);
    for (const d of deaths) expect(d.req).toEqual([]);
    for (const s of sounds) if (['hit', 'spawn', 'emerge', 'reveal', 'clone', 'drop'].includes(s.ev.type)) expect(s.req, s.ev.type).toEqual([]);
    const towers = sounds.filter((s) => s.ev.type === 'towerDestroyed');
    expect(towers.length).toBeGreaterThan(0);
    for (const t of towers) expect(t.req.map((r) => r.kind)).toEqual(['tower']);
    // keine Schleifen: alle Klänge sind kurze Einzelpuffer
    for (const j of sfxJobs()) expect(['place', 'attack', 'impact', 'main']).toContain(j.slot);
    // alle Klang-Arten treten nur zu Ereignissen auf, nie pro Bild
    const perEvent = sounds.reduce((n, s) => Math.max(n, s.req.length), 0);
    expect(perEvent).toBeLessThanOrEqual(1);
  }, 60_000);

  it('Zauber: Platzieren und Wirken ergeben einen gemeinsamen Klang', () => {
    for (const card of ['pfeilhagel', 'blitztrank', 'eistrank', 'wuttrank', 'klonzauber', 'flammentopf']) {
      const m = newMatch('duel', 8);
      m.players[0].mana.value = 10;
      setHand(m, 0, [card, 'ritter', 'riese', 'magier']);
      expect(m.playCard(0, 0, 9, 12).ok, card).toBe(true);
      const { sounds } = collect(m, 2.5);
      const r = sounds.flatMap((s) => s.req).filter((x) => x.kind === 'spell' || x.kind === 'place');
      expect(r.length, card).toBe(1);
      expect(r[0].kind).toBe('spell');
    }
  });
});

describe('Klänge: Mixer', () => {
  const req = (family: string, kind: SoundKind, time: number, peak = 0.12) => ({ family, kind, peak, duration: 0.3, time });

  it('Stimmengrenze: höchstens 10 (Reduziert 5), niedrigste Priorität wird verdrängt', () => {
    const m = new SfxMixer('all');
    const fams = familyIds().filter((f) => !f.startsWith('zauber') && !f.startsWith('faehig') && f !== 'turm');
    for (let i = 0; i < 14; i++) m.request(req(fams[i], i < 7 ? 'place' : 'melee', 0, 0.05));
    expect(m.active.length).toBe(10);
    expect(m.active.filter((v) => v.kind === 'place').length).toBe(3);
    const r = new SfxMixer('reduced');
    for (let i = 0; i < 14; i++) r.request(req(fams[i], 'melee', 0, 0.05));
    expect(r.active.length).toBe(5);
    // neue Stimme mit niedrigster Priorität bei voller Grenze: verworfen
    expect(r.request(req(fams[20], 'place', 0, 0.05)).action).toBe('drop');
  });

  it('Prioritäten: Turm und Zauber > Fähigkeit > Fernkampf > Nahkampf > Platzieren', () => {
    const p = sfx.priority;
    expect(p.tower).toBeGreaterThanOrEqual(p.spell);
    expect(p.spell).toBeGreaterThan(p.ability);
    expect(p.ability).toBeGreaterThan(p.ranged);
    expect(p.ranged).toBeGreaterThan(p.melee);
    expect(p.melee).toBeGreaterThan(p.place);
    const m = new SfxMixer('all');
    const fams = familyIds();
    for (let i = 0; i < 10; i++) m.request(req(fams[i], 'melee', 0, 0.05));
    const d = m.request(req('zauber_eis', 'spell', 0.01, 0.2));
    expect(d.action).toBe('play');
    if (d.action === 'play') expect(d.evict.length).toBeGreaterThan(0);
    expect(m.active.some((v) => v.kind === 'spell')).toBe(true);
  });

  it('gleiche Familie: höchstens 2 Stimmen, Mindestabstand 90 ms, Gruppen-Stimme wächst logarithmisch', () => {
    const m = new SfxMixer('all');
    expect(m.request(req('schwert', 'melee', 0)).action).toBe('play');
    // zu kurz danach: zusammengefasst
    const d1 = m.request(req('schwert', 'melee', 0.05));
    expect(d1.action).toBe('merge');
    expect(m.request(req('schwert', 'melee', 0.1)).action).toBe('play');
    const gains: number[] = [];
    for (let i = 0; i < 30; i++) {
      const d = m.request(req('schwert', 'melee', 0.2 + i * 0.001));
      expect(d.action).toBe('merge');
      if (d.action === 'merge') gains.push(d.gain);
    }
    expect(m.active.filter((v) => v.family === 'schwert').length).toBe(2);
    // wächst, aber nur logarithmisch und gedeckelt
    expect(gains[gains.length - 1]).toBeGreaterThan(1);
    expect(gains[gains.length - 1]).toBeLessThanOrEqual(sfx.groupMax + 1e-9);
    expect(gains[29] - gains[19]).toBeLessThan(gains[9] - gains[0] + 1e-9);
    // nach dem Abstand wieder eigene Stimme, sobald eine frei ist
    expect(m.request(req('schwert', 'melee', 1)).action).toBe('play');
  });

  it('Angriffsgeräusche "Aus" spielen keine Angriffe, "Reduziert" keinen Zusatz-Aufprall', () => {
    const off = new SfxMixer('off');
    expect(off.request(req('schwert', 'melee', 0)).action).toBe('drop');
    expect(off.request(req('bogen', 'ranged', 0)).action).toBe('drop');
    expect(off.request(req('feuerball', 'impact', 0)).action).toBe('drop');
    expect(off.request(req('ritter', 'place', 0)).action).toBe('play');
    expect(off.request(req('turm', 'tower', 0, 0.3)).action).toBe('play');
    const red = new SfxMixer('reduced');
    expect(red.request(req('feuerball', 'impact', 0)).action).toBe('drop');
    expect(red.request(req('feuerball', 'ranged', 0)).action).toBe('play');
  });

  it('Stresstest: 40 gleichzeitige Ereignisse, Master-Spitze ≤ −1 dBFS, keine NaN', () => {
    const bus = getAudioConfig().bus;
    // Kompressoren werden ausgeglichen: hinter ihnen nie lauter als davor
    expect(bus.subCompressor.knee).toBe(0);
    expect(makeupDb(bus.subCompressor)).toBeCloseTo(5.76, 2);
    const music = Math.pow(10, getAudioConfig().music.maxPeakDb / 20);
    for (const mode of ['all', 'reduced'] as AttackSoundMode[]) {
      const m = new SfxMixer(mode);
      const rng = new AudioRng(9);
      const families = familyIds();
      const sr = sfx.sampleRate;
      const mix = new Float32Array(Math.round(sr * 1.2));
      const playing = new Map<number, { b: SfxBuffer; gain: number; at: number }>();
      for (let i = 0; i < 40; i++) {
        const f = families[Math.floor(rng.next() * families.length)];
        const slot = familySlots(f)[Math.floor(rng.next() * familySlots(f).length)];
        const b = buf(f, slot);
        const t = rng.next() * 0.05;
        const d = m.request({ family: f, kind: b.kind, peak: b.peak, duration: b.duration, time: t });
        if (d.action === 'play') {
          for (const id of d.evict) playing.delete(id);
          playing.set(d.id, { b, gain: d.gain, at: t });
        } else if (d.action === 'merge') {
          const p = playing.get(d.id);
          if (p) p.gain = d.gain;
        }
        expect(m.load()).toBeLessThanOrEqual(sfx.budget + 1e-9);
      }
      expect(playing.size).toBeLessThanOrEqual(m.maxVoices());
      for (const p of playing.values()) {
        const o = Math.round(p.at * sr);
        for (let i = 0; i < p.b.data.length && o + i < mix.length; i++) mix[o + i] += p.b.data[i] * p.gain;
      }
      let peak = 0;
      for (let i = 0; i < mix.length; i++) {
        expect(Number.isNaN(mix[i])).toBe(false);
        peak = Math.max(peak, Math.abs(mix[i]));
      }
      // Effekte (volle Lautstärke) + Musik (volle Lautstärke) hinter der Master-Reserve
      const master = (peak + music) * bus.masterGain;
      expect(toDb(master), mode).toBeLessThanOrEqual(-1);
    }
  });
});

describe('Klänge: Stimmung und Panning', () => {
  it('tonale Klänge liegen auf der Tonleiter des Kits, kleine Abweichung höchstens ±3 %', () => {
    const rng = new AudioRng(4);
    for (const kit of getMusicConfig().kits) {
      const key = { root: kit.root, scale: kit.scale };
      const notes = scaleNotesNear(key, sfx.tonalRefMidi, sfx.tonalSpread);
      const steps = SCALES[kit.scale];
      for (const n of notes) expect(steps).toContain((((n - kit.root) % 12) + 12) % 12);
      for (let i = 0; i < 50; i++) {
        const rate = playbackRate(true, key, rng, sfx);
        const semis = 12 * Math.log2(rate) + sfx.tonalRefMidi;
        const nearest = notes.reduce((a, n) => (Math.abs(n - semis) < Math.abs(a - semis) ? n : a));
        expect(Math.abs(Math.pow(2, (semis - nearest) / 12) - 1)).toBeLessThanOrEqual(sfx.tonalJitter + 1e-9);
      }
    }
    for (let i = 0; i < 50; i++) expect(Math.abs(playbackRate(false, null, rng, sfx) - 1)).toBeLessThanOrEqual(0.03);
  });

  it('Panning nach Position höchstens ±0,4', () => {
    expect(panFor(0, 18, sfx)).toBeCloseTo(-0.4);
    expect(panFor(18, 18, sfx)).toBeCloseTo(0.4);
    expect(panFor(9, 18, sfx)).toBeCloseTo(0);
    expect(Math.abs(panFor(-5, 18, sfx))).toBeLessThanOrEqual(0.4);
  });
});

// ---------------------------------------------------------------- Attrappe für WebAudio

class FakeParam {
  value = 0;
  setValueAtTime(v: number): void {
    this.value = v;
  }
  setTargetAtTime(v: number): void {
    this.value = v;
  }
  cancelScheduledValues(): void {}
}

class FakeNode {
  out = new Set<FakeNode>();
  constructor(reg: Set<FakeNode>) {
    reg.add(this);
  }
  connect(n: FakeNode): FakeNode {
    this.out.add(n);
    return n;
  }
  disconnect(): void {
    this.out.clear();
  }
}

function fakeHost(): { host: SfxHost; nodes: Set<FakeNode>; ended: () => void; ducks: number[] } {
  const nodes = new Set<FakeNode>();
  const sources: (FakeNode & { onended: (() => void) | null })[] = [];
  const ducks: number[] = [];
  const ctx = {
    currentTime: 0,
    createBuffer: (_c: number, len: number, sr: number) => ({ duration: len / sr, copyToChannel: () => undefined }),
    createGain: () => Object.assign(new FakeNode(nodes), { gain: new FakeParam() }),
    createStereoPanner: () => Object.assign(new FakeNode(nodes), { pan: new FakeParam() }),
    createBufferSource: () => {
      const s = Object.assign(new FakeNode(nodes), { buffer: null, playbackRate: new FakeParam(), onended: null as (() => void) | null, start: () => undefined, stop: () => undefined });
      sources.push(s);
      return s;
    },
  };
  const bus = new FakeNode(new Set());
  const host = { ctx: ctx as unknown as BaseAudioContext, sub: { units: bus, world: bus, ui: bus } as unknown as SfxHost['sub'], voices: 0, duckMusic: (db: number) => void ducks.push(db) };
  const ended = () => {
    for (const s of sources.splice(0)) s.onended?.();
  };
  return { host, nodes, ended, ducks };
}

describe('Klänge: Wiedergabe (Attrappe)', () => {
  it('alle Knoten werden nach dem Ende getrennt, Ketten werden wiederverwendet', () => {
    const { host, nodes, ended, ducks } = fakeHost();
    const p = new SfxPlayer(host);
    while (!p.pump(1000));
    const fams = familyIds();
    const chainCount = () => [...nodes].filter((n) => 'gain' in n || 'pan' in n).length;
    let afterFirst = 0;
    for (let round = 0; round < 5; round++) {
      for (let i = 0; i < 40; i++) {
        const f = fams[(i * 7 + round) % fams.length];
        const slot = familySlots(f)[0];
        const kind: SoundKind = slot === 'main' ? (f.startsWith('zauber') ? 'spell' : f.startsWith('faehig') ? 'ability' : 'tower') : slot === 'attack' ? 'melee' : slot === 'impact' ? 'impact' : 'place';
        p.play({ family: f, slot, kind, x: i % 18, gain: 1 }, 18, { root: 50, scale: 'minor' });
      }
      // Mixer: höchstens 10 Stimmen; verdrängte Stimmen blenden noch kurz aus (≥ 20 ms) und zählen bis dahin mit
      expect(p.mixer.active.length).toBeLessThanOrEqual(10);
      expect(host.voices).toBe(p.activeVoices);
      ended();
      expect(p.activeVoices).toBe(0);
      expect(host.voices).toBe(0);
      expect(p.connected).toBe(0);
      for (const n of nodes) expect(n.out.size).toBe(0);
      if (round === 0) afterFirst = chainCount();
    }
    // Pool: nach der ersten Runde werden die Ketten nur noch wiederverwendet
    expect(chainCount()).toBe(afterFirst);
    expect(afterFirst).toBeLessThanOrEqual(2 * (sfx.voices.all * 2 + 4));
    // große Ereignisse senken die Musik um 2–3 dB
    expect(ducks.length).toBeGreaterThan(0);
    for (const d of ducks) expect(d).toBeGreaterThanOrEqual(2);
  });
});

describe('Klänge: Spielergebnis unabhängig von Audio', () => {
  it('gleicher Seed, gleiches Ergebnis bei allen Audio-Einstellungen', () => {
    const outcome = (mode: AttackSoundMode | null): string => {
      const m = new Match({ mode: 'duel', playerDeck: cfg.balance.botDecks[1], seed: 77 });
      const bots = [new Bot(m, 0, 'medium', 78), new Bot(m, 1, 'hard', 79)];
      const mixer = mode ? new SfxMixer(mode) : null;
      const look = lookupFor(m);
      const dt = 1 / 30;
      for (let i = 0; i < 200 * 30 && !m.result; i++) {
        for (const b of bots) b.update(dt);
        m.step(dt);
        const ev = m.drainEvents();
        for (const b of bots) b.onEvents(ev);
        if (mixer) for (const e of ev) for (const r of soundsFor(e, look)) mixer.request({ family: r.family, kind: r.kind, peak: 0.1, duration: 0.3, time: m.time });
      }
      return JSON.stringify({ r: m.result, t: m.time.toFixed(3), e: m.entities.map((e) => [e.id, e.hp, e.x.toFixed(3)]) });
    };
    const base = outcome(null);
    for (const mode of ['all', 'reduced', 'off'] as AttackSoundMode[]) expect(outcome(mode)).toBe(base);
  }, 60_000);
});

// Hilfen zur Vollständigkeit der Arten
it('alle Klang-Arten sind konfiguriert', () => {
  for (const k of SOUND_KINDS) {
    expect(sfx.peaks[k]).toBeGreaterThan(0);
    expect(sfx.priority[k]).toBeGreaterThan(0);
    expect(sfx.bus[k]).toBeDefined();
  }
});
