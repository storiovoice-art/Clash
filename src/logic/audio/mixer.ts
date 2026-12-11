// Mixer-Regeln für Spielklänge (reine Logik, deterministisch, ohne WebAudio):
// - höchstens N gleichzeitige Stimmen (Alle 10, Reduziert 5), Angriffsgeräusche "Aus" spielen keine Angriffe
// - je Klangfamilie höchstens 2 Stimmen und mindestens 90 ms Abstand; weitere Treffer werden zu einer
//   etwas lauteren Gruppen-Stimme zusammengefasst (Lautstärke wächst nur logarithmisch)
// - Priorität: Turm-Zerstörung und Zauber > Helden-Fähigkeit > Fernkampf > Nahkampf > Platzieren;
//   ist die Grenze erreicht, wird die niedrigste Priorität verdrängt oder der neue Klang verworfen
// - Pegelreserve: die Summe der Spitzen aller Stimmen bleibt unter dem Budget (Master-Spitze ≤ −1 dBFS)
import { getAudioConfig, type SfxConfig, type SoundKind } from './audioConfig';

export type AttackSoundMode = 'all' | 'reduced' | 'off';

export interface MixRequest {
  family: string;
  kind: SoundKind;
  /** Spitzenpegel des Puffers (vor gain) */
  peak: number;
  duration: number;
  /** Zeitpunkt in Sekunden (Audio-Uhr) */
  time: number;
  gain?: number;
}

export interface MixVoice {
  id: number;
  family: string;
  kind: SoundKind;
  priority: number;
  start: number;
  end: number;
  peak: number;
  /** Grundlautstärke und aktuelle Lautstärke (Gruppen-Stimmen werden lauter) */
  base: number;
  gain: number;
  count: number;
}

export type MixDecision =
  | { action: 'play'; id: number; gain: number; evict: number[] }
  | { action: 'merge'; id: number; gain: number }
  | { action: 'drop'; reason: 'mode' | 'limit' | 'budget' | 'gap' };

const ATTACK_KINDS: SoundKind[] = ['melee', 'ranged', 'impact'];

export class SfxMixer {
  private voices: MixVoice[] = [];
  private lastStart = new Map<string, number>();
  private nextId = 1;
  mode: AttackSoundMode;

  constructor(
    mode: AttackSoundMode = 'all',
    private cfg: SfxConfig = getAudioConfig().sfx,
  ) {
    this.mode = mode;
  }

  get active(): readonly MixVoice[] {
    return this.voices;
  }

  maxVoices(): number {
    return this.mode === 'reduced' ? this.cfg.voices.reduced : this.cfg.voices.all;
  }

  /** Summe der Spitzen aller aktiven Stimmen (vor dem Master) */
  load(): number {
    let s = 0;
    for (const v of this.voices) s += v.peak * v.gain;
    return s;
  }

  private prune(time: number): void {
    this.voices = this.voices.filter((v) => v.end > time);
  }

  /** Stimme vorzeitig freigeben (z. B. wenn der Puffer zu Ende ist) */
  release(id: number): void {
    this.voices = this.voices.filter((v) => v.id !== id);
  }

  request(r: MixRequest): MixDecision {
    const cfg = this.cfg;
    this.prune(r.time);
    if (this.mode === 'off' && ATTACK_KINDS.includes(r.kind)) return { action: 'drop', reason: 'mode' };
    // Reduziert: nur der Hauptklang (kein zusätzlicher Aufprall)
    if (this.mode === 'reduced' && r.kind === 'impact') return { action: 'drop', reason: 'mode' };
    const base = r.gain ?? 1;
    const priority = cfg.priority[r.kind];
    const same = this.voices.filter((v) => v.family === r.family);
    const last = this.lastStart.get(r.family);
    const tooSoon = last !== undefined && r.time - last < cfg.minGap;
    if (same.length >= cfg.perFamily || tooSoon) {
      // Gruppen-Stimme: die jüngste Stimme der Familie wird etwas lauter (logarithmisch, gedeckelt)
      const g = same.reduce<MixVoice | null>((a, v) => (!a || v.start > a.start ? v : a), null);
      if (!g) return { action: 'drop', reason: 'gap' };
      g.count++;
      const want = Math.min(cfg.groupMax, 1 + cfg.groupLog * Math.log(g.count)) * g.base;
      const room = cfg.budget - (this.load() - g.peak * g.gain);
      const gain = Math.max(g.gain, Math.min(want, room / Math.max(1e-6, g.peak)));
      g.gain = gain;
      return { action: 'merge', id: g.id, gain };
    }
    // Verdrängbar: nur niedrigere Priorität, zuerst die niedrigste, bei Gleichstand die älteste
    const victims = this.voices.filter((v) => v.priority < priority).sort((a, b) => a.priority - b.priority || a.start - b.start);
    const evict: number[] = [];
    let count = this.voices.length;
    let load = this.load();
    const gainFor = (): number => Math.min(base, (cfg.budget - load) / Math.max(1e-6, r.peak));
    // Stimmengrenze und Pegelreserve (notfalls leiser einsetzen)
    while (count >= this.maxVoices() || gainFor() < cfg.minGain * base) {
      const v = victims.shift();
      if (!v) return { action: 'drop', reason: count >= this.maxVoices() ? 'limit' : 'budget' };
      evict.push(v.id);
      count--;
      load -= v.peak * v.gain;
    }
    for (const id of evict) this.release(id);
    const gain = gainFor();
    const id = this.nextId++;
    this.voices.push({ id, family: r.family, kind: r.kind, priority, start: r.time, end: r.time + r.duration, peak: r.peak, base, gain, count: 1 });
    this.lastStart.set(r.family, r.time);
    return { action: 'play', id, gain, evict };
  }
}
