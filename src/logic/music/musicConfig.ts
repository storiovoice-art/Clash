// Musik-Kits aus src/config/music.json: Typen, Notation und Übersetzung in Noten-Ereignisse.
// Reine Logik ohne WebAudio (testbar). Alle Stücke sind eigene Kompositionen als Musterdaten.
import musicJson from '../../config/music.json';

export type MusicSection = 'menu' | 'match' | 'intense';
export type StingerKind = 'victory' | 'defeat';
export const MUSIC_SECTIONS: MusicSection[] = ['menu', 'match', 'intense'];
export const KIT_OFF = 'aus';

export interface SectionDef {
  /** Schläge pro Minute */
  tempo: number;
  /** Schritte je Schlag (4 = Sechzehntel) und je Takt */
  stepsPerBeat?: number;
  stepsPerBar?: number;
  /** Akkord je Takt (Stufe) */
  chords: string[];
  /** Melodie je Takt */
  melody?: string[];
  leadVolume?: number;
  /** Ein Takt, relativ zum Akkord, wird wiederholt */
  bass?: string;
  arp?: string;
  /** Schlagzeug je Stimme */
  drums?: Record<string, string>;
}

export interface StingerDef {
  tempo: number;
  melody: string;
  chord: string;
  chordAt: number;
  /** Gesamtlänge in Schritten (Sechzehntel) */
  length: number;
}

/** Startsound beim Kaltstart (2–3 s, kein Song): Stimmen mit Stufen-Folgen, Akkorde als 1+3+5. */
export interface IntroDef {
  tempo: number;
  /** Länge in Schritten (Sechzehntel), ohne Ausklang */
  length: number;
  parts: { voice: string; seq: string; vel?: number }[];
}

export interface KitDef {
  id: string;
  name: string;
  description: string;
  /** Für später: Pfade zu OGG-Dateien je Abschnitt (wird noch nicht genutzt) */
  files: Partial<Record<MusicSection | StingerKind, string>> | null;
  root: number;
  scale: string;
  mix?: number;
  voices: { pad?: string; lead?: string; bass?: string; arp?: string };
  sections: Record<MusicSection, SectionDef>;
  stingers: Record<StingerKind, StingerDef>;
  intro: IntroDef;
}

export interface MusicConfig {
  default: string;
  crossfade: number;
  lookahead: number;
  previewSeconds: number;
  intenseFromSecondsLeft: number;
  kits: KitDef[];
}

export const SCALES: Record<string, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
};

/** Ein Ton im Ablauf: Stimme, MIDI-Ton, Startschritt, Länge (Schritte), Lautstärke 0..1. */
export interface NoteEvent {
  step: number;
  voice: string;
  midi: number;
  len: number;
  vel: number;
  /** Rolle im Satz (für weniger Ebenen bei niedriger Qualität) */
  part: 'pad' | 'lead' | 'bass' | 'arp' | 'drum';
}

export interface CompiledLoop {
  kit: string;
  section: MusicSection;
  stepDur: number;
  steps: number;
  /** Ereignisse je Schritt (Index = Schritt im Loop) */
  byStep: NoteEvent[][];
}

export interface CompiledStinger {
  stepDur: number;
  steps: number;
  events: NoteEvent[];
}

let cached: MusicConfig | null = null;

export function getMusicConfig(): MusicConfig {
  if (!cached) {
    const c = musicJson as unknown as MusicConfig;
    const errs = validateMusic(c);
    if (errs.length) throw new Error('Musik-Konfiguration ungültig: ' + errs.join('; '));
    cached = c;
  }
  return cached;
}

export function kitById(id: string, c: MusicConfig = getMusicConfig()): KitDef | null {
  return c.kits.find((k) => k.id === id) ?? null;
}

// ---------- Notation ----------

/** Stufe mit Oktav- und Vorzeichen-Markern ("#7", "1'", "5,", "b5''") in einen Halbtonabstand zum Grundton. */
export function degreeOffset(token: string, scale: number[]): number {
  const m = /^([b#]?)([1-7])([',]*)$/.exec(token);
  if (!m) throw new Error(`Ungültige Stufe "${token}"`);
  const deg = Number(m[2]) - 1;
  let semis = scale[deg];
  if (m[1] === '#') semis += 1;
  if (m[1] === 'b') semis -= 1;
  for (const ch of m[3]) semis += ch === "'" ? 12 : -12;
  return semis;
}

/** Liest "Stufe:Länge"-Folgen. Pause = r. */
export function parseSeq(s: string): { token: string; len: number }[] {
  return s
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => {
      const [token, l] = t.split(':');
      const len = Number(l);
      if (!token || !Number.isFinite(len) || len <= 0) throw new Error(`Ungültiger Eintrag "${t}"`);
      return { token, len };
    });
}

export function seqLength(s: string): number {
  return parseSeq(s).reduce((a, n) => a + n.len, 0);
}

/** Akkord (Stufe mit optionalem M/m) in drei Töne um den Grundton (Grundton, Terz, Quinte). */
export function chordTones(root: number, scaleName: string, chord: string): [number, number, number] {
  const scale = SCALES[scaleName];
  const m = /^([b#]?[1-7])([Mm]?)$/.exec(chord);
  if (!m) throw new Error(`Ungültiger Akkord "${chord}"`);
  const base = root + degreeOffset(m[1], scale);
  const deg = Number(m[1].replace(/[b#]/, '')) - 1;
  // diatonische Terz und Quinte
  const third = scale[(deg + 2) % 7] + ((deg + 2) >= 7 ? 12 : 0) - scale[deg];
  const fifth = scale[(deg + 4) % 7] + ((deg + 4) >= 7 ? 12 : 0) - scale[deg];
  let t = third;
  if (m[2] === 'M') t = 4;
  if (m[2] === 'm') t = 3;
  return [base, base + t, base + (m[2] ? 7 : fifth)];
}

/** Ton relativ zum Akkord: R, 3, 5, 8, 10, 12 (mit Oktaven). */
export function relTone(chord: [number, number, number], token: string): number {
  switch (token) {
    case 'R':
      return chord[0];
    case '3':
      return chord[1];
    case '5':
      return chord[2];
    case '8':
      return chord[0] + 12;
    case '10':
      return chord[1] + 12;
    case '12':
      return chord[2] + 12;
  }
  throw new Error(`Ungültiger Akkordton "${token}"`);
}

export function sectionTiming(sec: SectionDef): { stepDur: number; stepsPerBar: number } {
  const spb = sec.stepsPerBeat ?? 4;
  return { stepDur: 60 / sec.tempo / spb, stepsPerBar: sec.stepsPerBar ?? 16 };
}

// ---------- Übersetzung ----------

/** Baut einen Loop eines Abschnitts. low = weniger Ebenen (kein Arpeggio, keine Becken/Rasseln). */
export function compileSection(kit: KitDef, section: MusicSection, low = false): CompiledLoop {
  const sec = kit.sections[section];
  const scale = SCALES[kit.scale];
  const { stepDur, stepsPerBar } = sectionTiming(sec);
  const bars = sec.chords.length;
  const steps = bars * stepsPerBar;
  const byStep: NoteEvent[][] = Array.from({ length: steps }, () => []);
  const push = (e: NoteEvent) => byStep[e.step % steps].push(e);
  const chords = sec.chords.map((c) => chordTones(kit.root, kit.scale, c));
  const v = kit.voices;
  for (let b = 0; b < bars; b++) {
    const ch = chords[b];
    const s0 = b * stepsPerBar;
    if (v.pad) for (const n of ch) push({ step: s0, voice: v.pad, midi: n, len: stepsPerBar, vel: 0.5, part: 'pad' });
    if (v.bass && sec.bass) {
      let at = s0;
      for (const n of parseSeq(sec.bass)) {
        if (n.token !== 'r') push({ step: at, voice: v.bass, midi: relTone(ch, n.token) - 12, len: n.len, vel: 0.8, part: 'bass' });
        at += n.len;
      }
    }
    if (v.arp && sec.arp && !low) {
      let at = s0;
      for (const n of parseSeq(sec.arp)) {
        if (n.token !== 'r') push({ step: at, voice: v.arp, midi: relTone(ch, n.token) + 12, len: n.len, vel: 0.45, part: 'arp' });
        at += n.len;
      }
    }
    if (v.lead && sec.melody) {
      let at = s0;
      for (const n of parseSeq(sec.melody[b])) {
        if (n.token !== 'r') push({ step: at, voice: v.lead, midi: kit.root + 12 + degreeOffset(n.token, scale), len: n.len, vel: sec.leadVolume ?? 0.7, part: 'lead' });
        at += n.len;
      }
    }
    for (const [voice, pat] of Object.entries(sec.drums ?? {})) {
      if (low && (voice === 'hat' || voice === 'shaker')) continue;
      for (let i = 0; i < stepsPerBar; i++) {
        const c = pat[i % pat.length];
        if (c === 'x' || c === 'o') push({ step: s0 + i, voice, midi: ch[0] - 12, len: 1, vel: c === 'x' ? 1 : 0.55, part: 'drum' });
      }
    }
  }
  return { kit: kit.id, section, stepDur, steps, byStep };
}

/** Siegesfanfare bzw. Niederlagen-Jingle (einmalig). */
export function compileStinger(kit: KitDef, which: StingerKind): CompiledStinger {
  const st = kit.stingers[which];
  const scale = SCALES[kit.scale];
  const stepDur = 60 / st.tempo / 4;
  const events: NoteEvent[] = [];
  let at = 0;
  const lead = kit.voices.lead ?? 'brass';
  for (const n of parseSeq(st.melody)) {
    if (n.token !== 'r') events.push({ step: at, voice: lead, midi: kit.root + 12 + degreeOffset(n.token, scale), len: n.len, vel: 0.8, part: 'lead' });
    at += n.len;
  }
  const ch = chordTones(kit.root, kit.scale, st.chord);
  const restLen = Math.max(4, st.length - st.chordAt);
  if (kit.voices.pad) for (const m of ch) events.push({ step: st.chordAt, voice: kit.voices.pad, midi: m, len: restLen, vel: 0.6, part: 'pad' });
  if (kit.voices.bass) events.push({ step: st.chordAt, voice: kit.voices.bass, midi: ch[0] - 12, len: restLen, vel: 0.8, part: 'bass' });
  return { stepDur, steps: st.length, events };
}

/** Startsound eines Kits (einmalig, Stimmen frei wählbar, Akkorde als 1+3+5). */
export function compileIntro(kit: KitDef): CompiledStinger {
  const it = kit.intro;
  const scale = SCALES[kit.scale];
  const stepDur = 60 / it.tempo / 4;
  const events: NoteEvent[] = [];
  for (const part of it.parts) {
    let at = 0;
    for (const n of parseSeq(part.seq)) {
      if (n.token !== 'r') {
        for (const t of n.token.split('+')) {
          events.push({ step: at, voice: part.voice, midi: kit.root + 12 + degreeOffset(t, scale), len: n.len, vel: part.vel ?? 0.8, part: 'lead' });
        }
      }
      at += n.len;
    }
  }
  return { stepDur, steps: it.length, events };
}

// ---------- Prüfung ----------

export function validateMusic(c: MusicConfig): string[] {
  const e: string[] = [];
  if (!c.kits.length) e.push('keine Kits');
  if (!c.kits.some((k) => k.id === c.default)) e.push('default-Kit fehlt');
  const ids = new Set<string>();
  for (const k of c.kits) {
    if (ids.has(k.id) || k.id === KIT_OFF) e.push(`Kit-id doppelt oder reserviert: ${k.id}`);
    ids.add(k.id);
    if (!SCALES[k.scale]) e.push(`${k.id}: Tonleiter ${k.scale} unbekannt`);
    for (const s of MUSIC_SECTIONS) {
      const sec = k.sections[s];
      if (!sec) {
        e.push(`${k.id}: Abschnitt ${s} fehlt`);
        continue;
      }
      const { stepsPerBar } = sectionTiming(sec);
      try {
        sec.chords.forEach((ch) => chordTones(k.root, k.scale, ch));
        if (sec.melody) {
          if (sec.melody.length !== sec.chords.length) e.push(`${k.id}/${s}: Melodie braucht ${sec.chords.length} Takte`);
          sec.melody.forEach((bar, i) => {
            const l = seqLength(bar);
            if (l !== stepsPerBar) e.push(`${k.id}/${s}: Melodie-Takt ${i + 1} hat ${l} statt ${stepsPerBar} Schritte`);
            parseSeq(bar).forEach((n) => n.token !== 'r' && degreeOffset(n.token, SCALES[k.scale]));
          });
        }
        for (const [name, pat] of [
          ['bass', sec.bass],
          ['arp', sec.arp],
        ] as const) {
          if (!pat) continue;
          if (seqLength(pat) !== stepsPerBar) e.push(`${k.id}/${s}: ${name} muss ${stepsPerBar} Schritte haben`);
          parseSeq(pat).forEach((n) => n.token !== 'r' && relTone([0, 4, 7], n.token));
        }
        for (const [voice, pat] of Object.entries(sec.drums ?? {})) {
          if (stepsPerBar % pat.length !== 0 && pat.length % stepsPerBar !== 0) e.push(`${k.id}/${s}: Schlagzeug ${voice} passt nicht in den Takt`);
          if (!/^[xo.]+$/.test(pat)) e.push(`${k.id}/${s}: Schlagzeug ${voice} enthält ungültige Zeichen`);
        }
      } catch (err) {
        e.push(`${k.id}/${s}: ${(err as Error).message}`);
      }
    }
    if (!k.intro || !(k.intro.tempo > 0) || !(k.intro.length > 0) || !k.intro.parts?.length) e.push(`${k.id}: intro fehlt`);
    else
      for (const part of k.intro.parts) {
        try {
          if (seqLength(part.seq) > k.intro.length) e.push(`${k.id}/intro: ${part.voice} länger als das Stück`);
          parseSeq(part.seq).forEach((n) => n.token !== 'r' && n.token.split('+').forEach((t) => degreeOffset(t, SCALES[k.scale])));
        } catch (err) {
          e.push(`${k.id}/intro: ${(err as Error).message}`);
        }
      }
    for (const w of ['victory', 'defeat'] as StingerKind[]) {
      const st = k.stingers?.[w];
      if (!st) {
        e.push(`${k.id}: ${w} fehlt`);
        continue;
      }
      try {
        if (seqLength(st.melody) > st.length) e.push(`${k.id}/${w}: Melodie länger als das Stück`);
        chordTones(k.root, k.scale, st.chord);
      } catch (err) {
        e.push(`${k.id}/${w}: ${(err as Error).message}`);
      }
    }
  }
  return e;
}
