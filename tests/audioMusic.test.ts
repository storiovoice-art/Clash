// Musik-Kits offline gerendert: Pegel, Übersteuerung, Klick-Sprünge, NaN, Schleifennaht und Speicher.
import { getAudioConfig } from '../src/logic/audio/audioConfig';
import { MIN_ATTACK, MIN_RELEASE, renderVoice, AudioRng, voiceLength } from '../src/logic/audio/dsp';
import { bytesOf, CLICK_JUMP, measure } from '../src/logic/audio/measure';
import { ALL_PIECES, isLoop, renderLoopLinear, renderPiece, type RenderedPiece } from '../src/logic/audio/musicRender';
import { getMusicConfig } from '../src/logic/music/musicConfig';

const kits = getMusicConfig().kits;
const ac = getAudioConfig();
const rendered = new Map<string, RenderedPiece[]>();
function kitPieces(id: string): RenderedPiece[] {
  if (!rendered.has(id)) rendered.set(id, ALL_PIECES.map((p) => renderPiece(kits.find((k) => k.id === id)!, p)));
  return rendered.get(id)!;
}

describe('Audio: Bus-Struktur und Konfiguration', () => {
  it('Master mit mindestens 6 dB Reserve, Begrenzer, Überblendung 0,5–1 s', () => {
    expect(ac.bus.masterGain).toBeLessThanOrEqual(0.5);
    expect(ac.bus.limiter.ratio).toBeGreaterThanOrEqual(10);
    expect(ac.bus.limiter.threshold).toBeLessThan(0);
    expect(ac.music.crossfade).toBeGreaterThanOrEqual(0.5);
    expect(ac.music.crossfade).toBeLessThanOrEqual(1);
  });

  it('jede Note hat mindestens 5 ms Einblendung und 20 ms Ausblendung', () => {
    const sr = 32000;
    const out = [new Float32Array(sr)];
    // Rechteck mit harter Hüllkurve angefordert: der Renderer erzwingt die Mindestwerte
    const v = { freq: 220, oscs: [{ wave: 'square' as const, gain: 1 }], vol: 0.1, attack: 0, hold: 0.1, release: 0 };
    renderVoice(out, sr, 100, v, new AudioRng(1));
    expect(voiceLength(v)).toBeCloseTo(MIN_ATTACK + 0.1 + MIN_RELEASE, 6);
    const d = out[0];
    expect(Math.abs(d[100])).toBeLessThan(0.1 / (MIN_ATTACK * sr) + 1e-6);
    const end = 100 + Math.round((MIN_ATTACK + 0.1 + MIN_RELEASE) * sr);
    expect(Math.abs(d[end - 1])).toBeLessThan(0.05);
    expect(d[end + 5]).toBe(0);
    expect(measure(out, sr).clicks).toBe(0);
  });
});

describe('Audio: Musik-Kits offline gerendert', () => {
  for (const kit of kits) {
    it(`${kit.id}: kein Übersteuern, keine Klicks, kein NaN, Pegelreserve`, { timeout: 30000 }, () => {
      for (const r of kitPieces(kit.id)) {
        const m = measure(r.channels, r.sr);
        const tag = `${kit.id}/${r.piece}`;
        expect(m.nan, tag).toBe(0);
        expect(m.clipped, tag).toBe(0);
        expect(m.clicks, tag).toBe(0);
        expect(m.maxJump, tag).toBeLessThan(CLICK_JUMP);
        expect(m.peakDb, tag).toBeLessThanOrEqual(ac.music.maxPeakDb + 0.01);
        expect(m.peakDb, tag).toBeGreaterThan(-26);
        // einmalige Stücke enden bei 0 (kein Abschneiden)
        if (!isLoop(r.piece)) for (const d of r.channels) expect(Math.abs(d[d.length - 1])).toBeLessThan(1e-3);
      }
    });

    it(`${kit.id}: Speicher des Kits unter der Grenze`, () => {
      const bytes = kitPieces(kit.id).reduce((s, r) => s + bytesOf(r.channels), 0);
      expect(bytes / 1e6).toBeLessThan(ac.music.maxKitMB);
    });
  }

  it('Schleifennaht ohne Sprung und ohne Pegelsprung (gleich wie durchgehend gespielt)', () => {
    for (const kit of kits)
      for (const r of kitPieces(kit.id).filter((p) => p.loop)) {
        const lin = renderLoopLinear(kit, r.piece as 'menu', 2, r.sr);
        const L = r.channels[0].length;
        const peakFix = Math.max(...r.channels.map((d) => d.reduce((p, x) => Math.max(p, Math.abs(x)), 0)));
        const linPeak = Math.max(...lin.map((d) => d.reduce((p, x) => Math.max(p, Math.abs(x)), 0)));
        const k = peakFix / linPeak; // gleiche Pegelanpassung
        // Bereich um die Naht: Ende + Anfang der Schleife gegen durchgehendes Spiel (Übergang 1. → 2. Durchlauf)
        const n = Math.round(r.sr * 0.05);
        let maxDiff = 0;
        for (let ch = 0; ch < 2; ch++)
          for (let i = -n; i < n; i++) {
            const loopV = r.channels[ch][(i + L) % L];
            const linV = lin[ch][L + i] * k;
            maxDiff = Math.max(maxDiff, Math.abs(loopV - linV));
          }
        expect(maxDiff, `${kit.id}/${r.piece}`).toBeLessThan(0.01);
        // Übergang Ende → Anfang ist so klein wie ein normaler Sample-Schritt
        const seam = Math.max(...r.channels.map((d) => Math.abs(d[0] - d[L - 1])));
        expect(seam, `${kit.id}/${r.piece}`).toBeLessThan(CLICK_JUMP / 4);
      }
  }, 120000);

  it('Startsound jedes Kits: 2 bis 3 s', () => {
    for (const kit of kits) {
      const intro = kitPieces(kit.id).find((p) => p.piece === 'intro')!;
      expect(intro.duration, kit.id).toBeGreaterThanOrEqual(ac.intro.minSeconds);
      expect(intro.duration, kit.id).toBeLessThanOrEqual(ac.intro.maxSeconds);
    }
  });
});
