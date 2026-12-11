// Spielklänge als kurze, einmal vorgerenderte Puffer (reine Rechnung mit dem Offline-Synthesizer aus dsp.ts).
// Je Klangfamilie: Platzieren, Angriff und (bei Flächenschaden) Aufprall, jeweils in mehreren Varianten.
// Tonale Familien werden um den Bezugston (tonalRefMidi, A4) herum gebaut und beim Abspielen auf die
// Tonleiter des Musik-Kits gestimmt. Keine Schleifen, kein Nachklingen über die Pufferlänge hinaus.
import { AudioRng, fadeEdges, midiHz, peakOf, renderVoice, scale, voiceLength, type FilterSpec, type VoiceSpec, type Wave } from './dsp';
import { getAudioConfig, type SfxConfig, type SoundKind } from './audioConfig';

interface Layer {
  t: number;
  v: VoiceSpec;
}

type Recipe = (r: AudioRng, ref: number) => Layer[];

interface FamilyDef {
  place?: Recipe;
  attack?: Recipe;
  impact?: Recipe;
  /** Zauber, Helden-Fähigkeit oder Turm: ein einziger Klang */
  main?: Recipe;
}

// ---------------------------------------------------------------- Bausteine

function osc(wave: Wave, freq: number, o: Partial<VoiceSpec> & { end?: number; extra?: { wave: Wave; ratio: number; gain: number }[] } = {}): VoiceSpec {
  return {
    freq,
    freqEnd: o.end,
    pitchTime: o.pitchTime,
    oscs: [{ wave, gain: 1 }, ...(o.extra ?? [])],
    vol: o.vol ?? 1,
    attack: o.attack ?? 0.005,
    hold: o.hold ?? 0,
    release: o.release ?? 0.12,
    perc: o.perc ?? true,
    filter: o.filter,
  };
}

function noise(filter: FilterSpec, o: Partial<VoiceSpec> = {}): VoiceSpec {
  return {
    freq: 100,
    oscs: [{ wave: 'noise', gain: 1 }],
    vol: o.vol ?? 1,
    attack: o.attack ?? 0.005,
    hold: o.hold ?? 0,
    release: o.release ?? 0.12,
    perc: o.perc ?? true,
    filter,
  };
}

const bp = (f0: number, f1?: number, q = 1.2, sweep?: number): FilterSpec => ({ type: 'bandpass', f0, f1, q, sweep });
const lp = (f0: number, f1?: number, q = 0.8, sweep?: number): FilterSpec => ({ type: 'lowpass', f0, f1, q, sweep });
const hp = (f0: number, f1?: number, q = 0.8, sweep?: number): FilterSpec => ({ type: 'highpass', f0, f1, q, sweep });

/** Metallischer Klang aus unharmonischen Teiltönen */
function metal(freq: number, vol: number, release: number): VoiceSpec {
  return osc('sine', freq, {
    vol,
    release,
    extra: [
      { wave: 'sine', ratio: 1.47, gain: 0.6 },
      { wave: 'sine', ratio: 2.09, gain: 0.45 },
      { wave: 'sine', ratio: 2.76, gain: 0.3 },
    ],
  });
}

function thud(f0: number, f1: number, vol: number, release: number): VoiceSpec {
  return osc('sine', f0, { end: f1, pitchTime: release * 0.6, vol, release });
}

const jit = (r: AudioRng, x: number, amount = 0.06): number => x * (1 + (r.next() * 2 - 1) * amount);

/** Mehrere kurze Klicks (Knochen, Funken, Splitter) */
function clicks(r: AudioRng, n: number, t0: number, span: number, f: number, vol: number): Layer[] {
  const out: Layer[] = [];
  for (let i = 0; i < n; i++) out.push({ t: t0 + (span * i) / Math.max(1, n - 1) + r.range(0, 0.012), v: noise(bp(jit(r, f, 0.25), undefined, 3), { vol: vol * r.range(0.6, 1), release: 0.025 }) });
  return out;
}

function whoosh(f0: number, f1: number, vol: number, len: number, t = 0): Layer {
  return { t, v: noise(bp(f0, f1, 1.4, len), { vol, attack: len * 0.35, release: len * 0.65, perc: false }) };
}

// ---------------------------------------------------------------- Familien

const FAMILIES: Record<string, FamilyDef> = {
  // Knochenklappern (Skelette)
  knochen: {
    place: (r) => [...clicks(r, 5, 0, 0.16, 2600, 0.8), { t: 0.02, v: osc('tri', jit(r, 700), { vol: 0.35, release: 0.06 }) }, { t: 0.1, v: osc('tri', jit(r, 540), { vol: 0.3, release: 0.06 }) }],
    attack: (r) => [...clicks(r, 3, 0, 0.05, 3000, 0.7), { t: 0, v: thud(jit(r, 190), 90, 0.6, 0.09) }],
  },
  // Schwerthieb und Rüstung (Ritter, Heldenritter)
  schwert: {
    place: (r) => [{ t: 0, v: metal(jit(r, 420), 0.5, 0.22) }, { t: 0.06, v: metal(jit(r, 610), 0.35, 0.18) }, { t: 0, v: noise(bp(2200), { vol: 0.4, release: 0.05 }) }],
    attack: (r) => [whoosh(700, 2800, 0.5, 0.09), { t: 0.07, v: metal(jit(r, 1150), 0.55, 0.2) }, { t: 0.07, v: noise(hp(3000), { vol: 0.35, release: 0.04 }) }],
  },
  // Feuerball mit Fauchen und Einschlag (Magier, Erzmagier) – tonal
  feuerball: {
    place: (r, a) => [whoosh(300, 1800, 0.6, 0.25), { t: 0.05, v: osc('tri', a / 2, { end: a, pitchTime: 0.15, vol: 0.4, release: 0.2 }) }, ...clicks(r, 3, 0.1, 0.15, 4000, 0.25)],
    attack: (r, a) => [{ t: 0, v: noise(bp(1600, 600, 1, 0.25), { vol: 0.7, attack: 0.01, release: 0.25 }) }, { t: 0, v: osc('sine', a, { vol: 0.35, release: 0.22, extra: [{ wave: 'sine', ratio: 2, gain: 0.3 }] }) }, ...clicks(r, 2, 0.05, 0.1, 5000, 0.2)],
    impact: (r, a) => [{ t: 0, v: thud(a / 4, a / 8, 0.7, 0.25) }, { t: 0, v: noise(lp(1800, 200, 0.8, 0.3), { vol: 0.6, release: 0.3 }) }, ...clicks(r, 3, 0.03, 0.12, 4500, 0.2)],
  },
  // Blubbernde Giftkugel (Hexe) – tonal
  gift: {
    place: (r, a) => [0, 0.07, 0.15].map((t, i) => ({ t: t + r.range(0, 0.01), v: osc('sine', (a / 2) * [1, 1.5, 2][i], { end: (a / 2) * [1, 1.5, 2][i] * 1.4, pitchTime: 0.05, vol: 0.5, release: 0.07 }) })),
    attack: (r, a) => [0, 0.05, 0.11].map((t, i) => ({ t: t + r.range(0, 0.01), v: osc('sine', a * [1, 1.25, 1.5][i], { end: a * [1, 1.25, 1.5][i] * 1.5, pitchTime: 0.04, vol: 0.5, release: 0.06 }) })),
    impact: (r, a) => [{ t: 0, v: noise(bp(900, 300, 2, 0.15), { vol: 0.5, release: 0.15 }) }, { t: 0.02, v: osc('sine', a / 2, { end: a, pitchTime: 0.05, vol: 0.4, release: 0.08 }) }, { t: 0.09, v: osc('sine', a * 0.75, { end: a * 1.1, pitchTime: 0.04, vol: 0.3, release: 0.06 }) }],
  },
  // Dumpfes Stampfen (Riese, Titan, Riesenkobold)
  stampfen: {
    place: (r) => [{ t: 0, v: thud(jit(r, 75), 40, 1, 0.3) }, { t: 0, v: noise(lp(350), { vol: 0.5, release: 0.15 }) }],
    attack: (r) => [{ t: 0, v: thud(jit(r, 65), 35, 1, 0.32) }, { t: 0, v: noise(lp(260), { vol: 0.6, release: 0.2 }) }, ...clicks(r, 2, 0.03, 0.06, 1200, 0.2)],
  },
  // Bombenfass-Abschuss (Schwarzskelett)
  bombenfass: {
    place: (r) => [{ t: 0, v: thud(jit(r, 160), 90, 0.6, 0.12) }, { t: 0.05, v: noise(hp(4200), { vol: 0.35, attack: 0.02, release: 0.25, perc: false }) }],
    attack: (r) => [whoosh(400, 1400, 0.5, 0.16), { t: 0, v: noise(bp(4500, undefined, 1.5), { vol: 0.3, attack: 0.01, release: 0.3 }) }, ...clicks(r, 3, 0.04, 0.2, 4500, 0.2)],
    impact: (r) => [{ t: 0, v: thud(jit(r, 85), 38, 0.9, 0.32) }, { t: 0, v: noise(lp(2200, 160, 0.7, 0.32), { vol: 0.8, release: 0.34 }) }, ...clicks(r, 3, 0.02, 0.15, 3000, 0.2)],
  },
  // Leises Schimmern (Geist) – tonal
  schimmer: {
    place: (r, a) => [1, 1.5, 2].map((k, i) => ({ t: i * 0.07 + r.range(0, 0.01), v: osc('sine', a * k, { vol: 0.35, attack: 0.03, release: 0.22 }) })),
    attack: (r, a) => [{ t: 0, v: osc('sine', a * 2, { vol: 0.4, attack: 0.015, release: 0.2, extra: [{ wave: 'sine', ratio: 1.5, gain: 0.5 }] }) }, { t: 0, v: noise(hp(5000), { vol: 0.15, release: 0.12 }) }],
  },
  // Erdgrab und Auftauchen mit Staub (Gräber)
  erdgrab: {
    place: (r) => [0, 0.1, 0.2].map((t) => ({ t: t + r.range(0, 0.02), v: noise(bp(jit(r, 600, 0.2), 300, 1.5, 0.08), { vol: 0.6, release: 0.09 }) })).concat([{ t: 0, v: thud(60, 45, 0.5, 0.35) }]),
    attack: (r) => [{ t: 0, v: metal(jit(r, 880), 0.4, 0.15) }, { t: 0, v: noise(bp(700), { vol: 0.45, release: 0.08 }) }],
  },
  // Fass-Wurf und Platzen (Koboldfass)
  fass: {
    place: (r) => [whoosh(350, 1200, 0.6, 0.3), { t: 0, v: osc('saw', jit(r, 140), { end: 120, vol: 0.2, release: 0.15, filter: bp(600, undefined, 3) }) }],
    impact: (r) => [{ t: 0, v: thud(jit(r, 95), 50, 0.9, 0.22) }, { t: 0, v: noise(bp(1500, 700, 1.2, 0.15), { vol: 0.6, release: 0.16 }) }, ...clicks(r, 5, 0.01, 0.12, 2200, 0.4)],
  },
  // Kobolde (Dolchstich)
  kobold: {
    place: (r) => [0, 0.09].map((t, i) => ({ t, v: osc('saw', jit(r, 560 + i * 140), { end: 820 + i * 140, pitchTime: 0.06, vol: 0.4, release: 0.07, filter: bp(1300, undefined, 2) }) })),
    attack: (r) => [{ t: 0, v: noise(hp(3200), { vol: 0.5, release: 0.04 }) }, { t: 0.01, v: osc('tri', jit(r, 1500), { vol: 0.3, release: 0.04 }) }],
  },
  // Flügelflattern und Quieken (Fledermäuse)
  fledermaus: {
    place: (r) => [0, 0.035, 0.07, 0.105, 0.14].map((t) => ({ t: t + r.range(0, 0.006), v: noise(lp(900), { vol: 0.5, release: 0.025 }) })).concat([{ t: 0.08, v: osc('sine', jit(r, 2500), { end: 3200, pitchTime: 0.05, vol: 0.25, release: 0.06 }) }]),
    attack: (r) => [{ t: 0, v: osc('sine', jit(r, 2700), { end: 3300, pitchTime: 0.04, vol: 0.3, release: 0.05 }) }, { t: 0, v: noise(lp(1000), { vol: 0.4, release: 0.03 }) }, { t: 0.04, v: noise(lp(900), { vol: 0.35, release: 0.03 }) }],
  },
  // Armbrust (Armbrustschütze, Armbrustschützin)
  armbrust: {
    place: (r) => [...clicks(r, 3, 0, 0.12, 1800, 0.6), { t: 0.14, v: thud(220, 160, 0.4, 0.06) }],
    attack: (r) => [{ t: 0, v: osc('saw', jit(r, 190), { end: 160, vol: 0.5, release: 0.14, filter: lp(1600) }) }, { t: 0, v: noise(hp(2500), { vol: 0.4, release: 0.03 }) }, whoosh(1500, 3500, 0.25, 0.1, 0.02)],
  },
  // Bogen (Bogenschützinnen)
  bogen: {
    place: (r) => [{ t: 0, v: osc('tri', jit(r, 300), { vol: 0.5, release: 0.15 }) }, { t: 0.05, v: noise(bp(1200), { vol: 0.25, release: 0.05 }) }],
    attack: (r) => [{ t: 0, v: osc('tri', jit(r, 240), { end: 220, vol: 0.45, release: 0.12 }) }, whoosh(2000, 4200, 0.35, 0.12, 0.01)],
  },
  // Speer (Speerwerfer)
  speer: {
    place: (r) => [{ t: 0, v: thud(jit(r, 260), 200, 0.5, 0.08) }, { t: 0.08, v: thud(jit(r, 240), 190, 0.4, 0.08) }],
    attack: (r) => [whoosh(500, 2000, 0.6, 0.18), { t: 0, v: noise(lp(400), { vol: 0.3, release: 0.06 }) }, { t: 0.02, v: thud(jit(r, 150), 100, 0.2, 0.06) }],
  },
  // Holzaufprall (Rammbock)
  holz: {
    place: (r) => [{ t: 0, v: osc('saw', jit(r, 110), { end: 95, vol: 0.25, attack: 0.03, release: 0.2, filter: bp(500, undefined, 3), perc: false }) }, { t: 0.15, v: thud(120, 70, 0.7, 0.15) }],
    attack: (r) => [{ t: 0, v: thud(jit(r, 115), 60, 1, 0.22) }, { t: 0, v: noise(bp(520, undefined, 1.5), { vol: 0.6, release: 0.1 }) }, { t: 0, v: osc('tri', jit(r, 230), { vol: 0.35, release: 0.1 }) }],
  },
  // Kanonenschuss (Kanonenturm)
  kanone: {
    place: (r) => [{ t: 0, v: metal(jit(r, 300), 0.4, 0.18) }, { t: 0.04, v: thud(140, 80, 0.5, 0.12) }],
    attack: (r) => [{ t: 0, v: thud(jit(r, 95), 40, 1, 0.3) }, { t: 0, v: noise(lp(1700, 180, 0.8, 0.3), { vol: 0.8, release: 0.3 }) }, { t: 0, v: noise(hp(2500), { vol: 0.4, release: 0.03 }) }],
  },
  // Flakschuss (Luftabwehrturm)
  flak: {
    place: (r) => [{ t: 0, v: metal(jit(r, 500), 0.4, 0.15) }, { t: 0.07, v: metal(jit(r, 640), 0.3, 0.12) }],
    attack: (r) => [0, 0.07].map((t) => ({ t, v: noise(bp(jit(r, 1300, 0.1), 500, 1, 0.08), { vol: 0.7, release: 0.08 }) })).concat([{ t: 0, v: thud(210, 120, 0.5, 0.1) }]),
  },
  // Knochenbolzen (Knochenturm)
  knochenbolzen: {
    place: (r) => [...clicks(r, 4, 0, 0.14, 2300, 0.7), { t: 0, v: thud(150, 90, 0.5, 0.12) }],
    attack: (r) => [{ t: 0, v: osc('tri', jit(r, 420), { end: 380, vol: 0.45, release: 0.09 }) }, ...clicks(r, 2, 0, 0.03, 3200, 0.4)],
  },
  // Flammenstoß (Drachen)
  flamme: {
    place: (r) => [whoosh(200, 900, 0.7, 0.32), { t: 0.02, v: osc('saw', jit(r, 70), { end: 90, vol: 0.25, attack: 0.05, release: 0.25, filter: lp(400), perc: false }) }],
    attack: (r) => [{ t: 0, v: noise(bp(950, 380, 0.9, 0.32), { vol: 0.8, attack: 0.02, release: 0.33, perc: false }) }, { t: 0, v: noise(lp(300), { vol: 0.4, attack: 0.02, release: 0.3 }) }, ...clicks(r, 3, 0.05, 0.2, 4500, 0.2)],
    impact: (r) => [...clicks(r, 4, 0, 0.18, 4200, 0.35), { t: 0, v: noise(lp(800, 300, 0.8, 0.2), { vol: 0.4, release: 0.2 }) }],
  },
  // Kleiner Flammenstoß (Babydrache)
  flammeklein: {
    place: (r) => [whoosh(400, 1500, 0.6, 0.22), { t: 0.08, v: osc('sine', jit(r, 900), { end: 1200, vol: 0.2, release: 0.08 }) }],
    attack: (r) => [{ t: 0, v: noise(bp(1500, 700, 1, 0.22), { vol: 0.7, attack: 0.015, release: 0.22, perc: false }) }, ...clicks(r, 2, 0.05, 0.12, 5000, 0.2)],
    impact: (r) => [...clicks(r, 3, 0, 0.12, 4800, 0.35), { t: 0, v: noise(lp(1200, 400), { vol: 0.3, release: 0.12 }) }],
  },
  // Katapult (Knarren, Abschuss, Aufprall)
  katapult: {
    place: (r) => [{ t: 0, v: osc('saw', jit(r, 120), { end: 150, vol: 0.25, attack: 0.04, release: 0.2, filter: bp(650, undefined, 4), perc: false }) }, { t: 0.2, v: thud(130, 80, 0.5, 0.1) }],
    attack: (r) => [{ t: 0, v: osc('saw', jit(r, 130), { end: 170, vol: 0.25, attack: 0.03, release: 0.1, filter: bp(700, undefined, 4), perc: false }) }, { t: 0.12, v: thud(140, 70, 0.7, 0.12) }, whoosh(400, 1500, 0.4, 0.15, 0.13)],
    impact: (r) => [{ t: 0, v: thud(jit(r, 80), 40, 1, 0.25) }, { t: 0, v: noise(lp(700), { vol: 0.6, release: 0.18 }) }, ...clicks(r, 4, 0.02, 0.1, 1800, 0.35)],
  },
  // Schleimklatschen (Schleimgolem, Schleime)
  schleim: {
    place: (r) => [{ t: 0, v: osc('sine', jit(r, 320), { end: 120, pitchTime: 0.15, vol: 0.6, release: 0.17 }) }, { t: 0, v: noise(bp(700, 300, 2, 0.15), { vol: 0.5, release: 0.15 }) }],
    attack: (r) => [{ t: 0, v: noise(bp(1100, 300, 1.8, 0.12), { vol: 0.7, release: 0.12 }) }, { t: 0, v: osc('sine', jit(r, 220), { end: 80, pitchTime: 0.1, vol: 0.5, release: 0.12 }) }],
  },
  // Hufschläge und Hammer (Sigma Rider)
  hufe: {
    place: (r) => [0, 0.09, 0.18, 0.27].map((t) => ({ t: t + r.range(0, 0.008), v: noise(bp(1100, undefined, 2), { vol: 0.5, release: 0.04 }) })).concat([0, 0.18].map((t) => ({ t, v: thud(300, 200, 0.35, 0.05) }))),
    attack: (r) => [{ t: 0, v: metal(jit(r, 640), 0.5, 0.2) }, { t: 0, v: thud(jit(r, 110), 55, 0.8, 0.18) }],
  },
  // Klingenschnitt (Samurai)
  klinge: {
    place: (r) => [{ t: 0, v: noise(hp(1800, 6000, 1, 0.3), { vol: 0.4, attack: 0.08, release: 0.22, perc: false }) }, { t: 0.25, v: osc('sine', jit(r, 2400), { vol: 0.25, release: 0.12 }) }],
    attack: (r) => [{ t: 0, v: noise(hp(2800, 6500, 1, 0.08), { vol: 0.6, attack: 0.01, release: 0.08 }) }, { t: 0.04, v: osc('sine', jit(r, 3100), { vol: 0.25, release: 0.12, extra: [{ wave: 'sine', ratio: 1.51, gain: 0.4 }] }) }],
  },
  // Bombenabwurf mit Pfeifen (Heißluftballon)
  ballon: {
    place: (r) => [{ t: 0, v: noise(lp(1100), { vol: 0.5, attack: 0.05, release: 0.3, perc: false }) }, { t: 0, v: thud(jit(r, 90), 70, 0.3, 0.2) }],
    attack: (r) => [{ t: 0, v: osc('sine', jit(r, 1800), { end: 850, pitchTime: 0.36, vol: 0.4, attack: 0.02, hold: 0.2, release: 0.15, perc: false }) }],
    impact: (r) => [{ t: 0, v: thud(jit(r, 80), 35, 1, 0.32) }, { t: 0, v: noise(lp(2000, 150, 0.7, 0.33), { vol: 0.8, release: 0.34 }) }],
  },
  // Schildschlag (Schildwache)
  schild: {
    place: (r) => [{ t: 0, v: metal(jit(r, 360), 0.4, 0.2) }, { t: 0, v: thud(170, 100, 0.5, 0.1) }],
    attack: (r) => [{ t: 0, v: thud(jit(r, 150), 75, 0.9, 0.15) }, { t: 0, v: metal(jit(r, 560), 0.35, 0.16) }, { t: 0, v: noise(bp(900), { vol: 0.4, release: 0.05 }) }],
  },
  // Schrei (Greif)
  schrei: {
    place: (r) => [0, 0.06].map((t) => ({ t, v: noise(lp(800), { vol: 0.5, release: 0.05 }) })).concat([{ t: 0.1, v: osc('saw', jit(r, 1200), { end: 950, vol: 0.3, attack: 0.02, release: 0.18, filter: bp(1900, undefined, 3), perc: false }) }]),
    attack: (r) => [{ t: 0, v: osc('saw', jit(r, 1450), { end: 1000, vol: 0.45, attack: 0.015, release: 0.2, filter: bp(2100, undefined, 3), perc: false }) }, { t: 0, v: noise(hp(3000), { vol: 0.25, release: 0.08 }) }],
  },
  // Turm zerstört (bleibt erhalten)
  turm: {
    main: (r) => [{ t: 0, v: thud(jit(r, 70), 32, 1, 0.38) }, { t: 0, v: noise(lp(1600, 120, 0.7, 0.38), { vol: 0.9, release: 0.38 }) }, ...clicks(r, 6, 0.04, 0.28, 1600, 0.45)],
  },
  // ---- Zauber (Platzieren und Wirken in einem Klang)
  zauber_pfeile: {
    main: (r) => Array.from({ length: 8 }, (_, i) => whoosh(jit(r, 1800, 0.2), 4200, 0.45, 0.14, 0.06 + i * 0.08 + r.range(0, 0.03))),
  },
  zauber_blitz: {
    main: (r, a) => [{ t: 0, v: osc('saw', a * 2, { end: a, pitchTime: 0.2, vol: 0.4, release: 0.25, filter: lp(4000, 900) }) }, { t: 0.12, v: noise(bp(2800, undefined, 1.2), { vol: 0.6, release: 0.08 }) }, ...clicks(r, 6, 0.12, 0.2, 3500, 0.3), { t: 0.14, v: thud(a / 4, a / 8, 0.8, 0.5) }],
  },
  zauber_eis: {
    main: (r, a) => [2, 3, 4, 6].map((k, i) => ({ t: i * 0.07 + r.range(0, 0.01), v: osc('sine', a * k, { vol: 0.35, release: 0.5, extra: [{ wave: 'sine', ratio: 2.01, gain: 0.2 }] }) })).concat([{ t: 0, v: noise(hp(6000), { vol: 0.25, attack: 0.05, release: 0.5, perc: false }) }]),
  },
  zauber_wut: {
    main: (r, a) => [{ t: 0, v: osc('saw', a / 4, { end: a / 2, pitchTime: 0.5, vol: 0.5, attack: 0.05, hold: 0.25, release: 0.35, filter: lp(300, 2200, 1.5, 0.6), perc: false, extra: [{ wave: 'saw', ratio: 1.005, gain: 0.7 }] }) }, { t: 0.05, v: thud(a / 8, a / 16, 0.6, 0.3) }],
  },
  zauber_klon: {
    main: (r, a) => [0, 0.14, 0.28].flatMap((t, i) => [{ t, v: osc('sine', a * [1, 1.5, 2][i], { vol: 0.4 - i * 0.08, attack: 0.02, release: 0.3 }) }, { t: t + 0.02, v: osc('tri', a * [1, 1.5, 2][i] * 2, { vol: 0.12, release: 0.2 }) }]),
  },
  zauber_feuer: {
    main: (r, a) => [whoosh(300, 1500, 0.6, 0.35), { t: 0.35, v: thud(a / 4, a / 8, 0.9, 0.35) }, { t: 0.35, v: noise(lp(2000, 200, 0.8, 0.4), { vol: 0.7, release: 0.4 }) }, { t: 0.35, v: osc('tri', a / 2, { vol: 0.25, release: 0.35 }) }, ...clicks(r, 4, 0.4, 0.3, 4500, 0.25)],
  },
  // ---- Helden-Fähigkeiten
  faehigkeit_flammenring: {
    main: (r, a) => [{ t: 0, v: thud(a / 4, a / 8, 0.9, 0.4) }, { t: 0, v: osc('saw', a / 2, { end: a, pitchTime: 0.3, vol: 0.3, attack: 0.03, release: 0.4, filter: lp(800, 3000, 1, 0.4) }) }, { t: 0.02, v: noise(bp(800, 2500, 1, 0.4), { vol: 0.5, release: 0.45 }) }],
  },
  faehigkeit_schildwall: {
    main: (r, a) => [{ t: 0, v: metal(jit(r, 330, 0.02), 0.5, 0.4) }, { t: 0.05, v: osc('tri', a, { vol: 0.35, attack: 0.02, release: 0.5, extra: [{ wave: 'tri', ratio: 1.5, gain: 0.6 }] }) }, { t: 0, v: thud(150, 90, 0.6, 0.15) }],
  },
  faehigkeit_erdbeben: {
    main: (r) => [{ t: 0, v: thud(55, 30, 1, 0.6) }, { t: 0, v: noise(lp(220), { vol: 0.8, attack: 0.02, hold: 0.2, release: 0.5, perc: false }) }, { t: 0.15, v: thud(70, 35, 0.6, 0.3) }, ...clicks(r, 5, 0.1, 0.5, 900, 0.35)],
  },
  faehigkeit_totenruf: {
    main: (r, a) => [{ t: 0, v: osc('sine', a / 2, { vol: 0.4, attack: 0.08, hold: 0.2, release: 0.4, perc: false, extra: [{ wave: 'sine', ratio: 1.498, gain: 0.6 }] }) }, ...clicks(r, 8, 0.15, 0.5, 2600, 0.5)],
  },
  faehigkeit_feuerraserei: {
    main: (r, a) => [{ t: 0, v: noise(bp(600, 1600, 0.9, 0.6), { vol: 0.6, attack: 0.05, hold: 0.2, release: 0.4, perc: false }) }, { t: 0, v: osc('saw', a / 4, { end: a / 2, pitchTime: 0.5, vol: 0.35, attack: 0.05, hold: 0.2, release: 0.4, filter: lp(500, 1800), perc: false }) }],
  },
  faehigkeit_schleimflut: {
    main: (r) => [0, 0.1, 0.2, 0.32].map((t) => ({ t: t + r.range(0, 0.02), v: osc('sine', jit(r, 260, 0.2), { end: 110, pitchTime: 0.12, vol: 0.5, release: 0.14 }) })).concat([{ t: 0, v: noise(bp(800, 300, 1.5, 0.5), { vol: 0.4, attack: 0.03, release: 0.5 }) }]),
  },
};

// ---------------------------------------------------------------- Rendern

export interface SfxBuffer {
  family: string;
  kind: SoundKind;
  variant: number;
  sr: number;
  data: Float32Array;
  duration: number;
  peak: number;
  tonal: boolean;
}

export type SfxSlot = 'place' | 'attack' | 'impact' | 'main';

export function familyIds(): string[] {
  return Object.keys(FAMILIES);
}

export function familySlots(family: string): SfxSlot[] {
  const f = FAMILIES[family];
  if (!f) return [];
  return (['place', 'attack', 'impact', 'main'] as SfxSlot[]).filter((s) => !!f[s]);
}

/** Art des Klangs für Pegel und Länge */
export function slotKind(family: string, slot: SfxSlot, melee = false): SoundKind {
  if (slot === 'place') return 'place';
  if (slot === 'impact') return 'impact';
  if (slot === 'attack') return melee ? 'melee' : 'ranged';
  if (family.startsWith('zauber_')) return 'spell';
  if (family.startsWith('faehigkeit_')) return 'ability';
  return 'tower';
}

export function maxLengthOf(kind: SoundKind, cfg: SfxConfig = getAudioConfig().sfx): number {
  return kind === 'spell' || kind === 'ability' ? cfg.spellMaxLength : cfg.maxLength;
}

function seedOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Rendert einen Klang (Mono). Ergebnis ist begrenzt auf die Höchstlänge, sauber ein- und ausgeblendet. */
export function renderSfx(family: string, slot: SfxSlot, variant: number, kind: SoundKind, cfg: SfxConfig = getAudioConfig().sfx): SfxBuffer | null {
  const recipe = FAMILIES[family]?.[slot];
  if (!recipe) return null;
  const sr = cfg.sampleRate;
  const rng = new AudioRng(seedOf(`${family}/${slot}/${variant}`));
  const ref = midiHz(cfg.tonalRefMidi);
  const layers = recipe(rng, ref);
  const maxLen = maxLengthOf(kind, cfg);
  let len = 0;
  for (const l of layers) len = Math.max(len, l.t + voiceLength(l.v));
  len = Math.min(maxLen, len);
  const data = new Float32Array(Math.max(1, Math.ceil(len * sr)));
  for (const l of layers) renderVoice([data], sr, Math.round(l.t * sr), l.v, rng);
  fadeEdges([data], sr);
  const p = peakOf([data]);
  if (p > 0) scale([data], cfg.peaks[kind] / p);
  return { family, kind, variant, sr, data, duration: data.length / sr, peak: peakOf([data]), tonal: cfg.tonal.includes(family), };
}

/** Alle Klänge (Familien × Arten × Varianten) als Liste von Aufträgen, damit das Rendern verteilt werden kann. */
export function sfxJobs(cfg: SfxConfig = getAudioConfig().sfx): { family: string; slot: SfxSlot; variant: number; kind: SoundKind }[] {
  const jobs: { family: string; slot: SfxSlot; variant: number; kind: SoundKind }[] = [];
  for (const family of familyIds()) {
    for (const slot of familySlots(family)) {
      // Angriffe werden je nach Einheit als Nah- oder Fernkampf gespielt; der Puffer ist derselbe (Pegel der Fernkampf-Art)
      const kind = slotKind(family, slot, false);
      for (let v = 0; v < cfg.variants; v++) jobs.push({ family, slot, variant: v, kind });
    }
  }
  return jobs;
}

/** Schlüssel eines Puffers */
export function sfxKey(family: string, slot: SfxSlot, variant: number): string {
  return `${family}/${slot}/${variant}`;
}
