// Feuer- und Fass-Effekte als Partikel (reine Rechnung, ohne Phaser, eigener Zufallsgenerator).
// Schichten: heller Kern (additiv), wachsender Feuerball aus mehreren weichen, unregelmäßig skalierenden
// Flächen, Funken mit Schwerkraft, aufsteigender Rauch, Druckwellenring, Bruchstücke (Holzsplitter),
// kurzer Lichtschein und nachlassender Brandfleck am Boden. Feste Partikelzahl (vorbelegter Pool),
// Grenzen je Effekt und insgesamt; die Effekte-Qualität steuert Menge und Schichten.
import effectsJson from '../../config/effects.json';

export type FxQuality = 'low' | 'medium' | 'high';
export type PKind = 'core' | 'flame' | 'smoke' | 'spark' | 'ring' | 'splinter' | 'scorch' | 'light' | 'ember';
export const P_KINDS: PKind[] = ['core', 'flame', 'smoke', 'spark', 'ring', 'splinter', 'scorch', 'light', 'ember'];
export type FireStyle = 'fireball' | 'bomb' | 'keg' | 'blast' | 'breath' | 'flamering' | 'frenzy';
export type TrailStyle = 'fire' | 'fuse' | 'keg';

export interface EffectsConfig {
  global: Record<FxQuality, number>;
  perEffect: Record<FxQuality, number>;
  layers: Record<FxQuality, PKind[]>;
  counts: Record<PKind, number>;
  trailPerSecond: Record<FxQuality, number>;
  scorchSeconds: number;
  lightSeconds: number;
  gravity: number;
  keg: { arcHeight: number; spins: number; jumpSeconds: number };
}

export function getEffectsConfig(): EffectsConfig {
  return effectsJson as unknown as EffectsConfig;
}

export class FxRng {
  private s: number;
  constructor(seed = 0x1234567) {
    this.s = seed >>> 0 || 1;
  }
  next(): number {
    let x = this.s;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.s = x >>> 0;
    return this.s / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
}

export interface Particle {
  active: boolean;
  kind: PKind;
  /** Bodenposition (Felder) und Höhe über dem Boden */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Schwerkraft-Faktor (1 = volle Schwerkraft, negativ = Auftrieb) */
  g: number;
  /** Abbremsung je Sekunde (0..1) */
  drag: number;
  life: number;
  max: number;
  /** Größe (Felder) am Anfang und Ende */
  s0: number;
  s1: number;
  a0: number;
  rot: number;
  vr: number;
  tint: number;
  /** unregelmäßiges Skalieren (Flammen) */
  wobble: number;
  seed: number;
  bounce: boolean;
}

const FLAME = [0xffe070, 0xffb030, 0xff7a18, 0xff5a10];
const SMOKE = [0x3a3632, 0x4a443e, 0x5a524a];
const DUST = [0x8a6e4e, 0x9a7a52, 0xa88a62];
const WOOD = [0x8a5a2a, 0x6e4620, 0xa06a34];

interface StyleDef {
  power: number;
  layers: Partial<Record<PKind, number>>;
  smoke: number[];
  fire: boolean;
  scorch: boolean;
}

/** Anteile der Schichten je Stil (Faktor auf counts) */
const STYLES: Record<FireStyle, StyleDef> = {
  fireball: { power: 1, layers: { core: 1, flame: 1, smoke: 0.7, spark: 0.8, ring: 1, scorch: 1, light: 1, ember: 0.8 }, smoke: SMOKE, fire: true, scorch: true },
  bomb: { power: 1.15, layers: { core: 1, flame: 1, smoke: 1, spark: 1, ring: 1, splinter: 0.6, scorch: 1, light: 1, ember: 0.6 }, smoke: SMOKE, fire: true, scorch: true },
  keg: { power: 0.9, layers: { core: 1, smoke: 0.8, ring: 1, splinter: 1, spark: 0.3 }, smoke: DUST, fire: false, scorch: false },
  blast: { power: 1.5, layers: { core: 1, flame: 1.2, smoke: 1.2, spark: 1, ring: 1, splinter: 0.8, scorch: 1, light: 1, ember: 1 }, smoke: SMOKE, fire: true, scorch: true },
  breath: { power: 0.8, layers: { core: 0.5, flame: 1, smoke: 0.4, spark: 0.5, scorch: 1, light: 1, ember: 1 }, smoke: SMOKE, fire: true, scorch: true },
  flamering: { power: 1.2, layers: { core: 1, flame: 1.6, smoke: 0.6, spark: 1, ring: 1, scorch: 1, light: 1, ember: 1 }, smoke: SMOKE, fire: true, scorch: true },
  frenzy: { power: 0.7, layers: { flame: 1, spark: 0.6, light: 1, ember: 1 }, smoke: SMOKE, fire: true, scorch: false },
};

export class FireParticles {
  readonly pool: Particle[];
  private free: number[] = [];
  private rng: FxRng;
  quality: FxQuality = 'high';
  /** Zähler für Tests und Diagnose */
  spawned = 0;
  rejected = 0;

  constructor(
    private cfg: EffectsConfig = getEffectsConfig(),
    seed = 7,
  ) {
    const n = Math.max(cfg.global.low, cfg.global.medium, cfg.global.high);
    this.pool = Array.from({ length: n }, () => blank());
    for (let i = n - 1; i >= 0; i--) this.free.push(i);
    this.rng = new FxRng(seed);
  }

  get count(): number {
    return this.pool.length - this.free.length;
  }

  private cap(): number {
    return this.cfg.global[this.quality];
  }

  private spawn(kind: PKind, init: Partial<Particle>): Particle | null {
    if (this.count >= this.cap() || !this.free.length) {
      this.rejected++;
      return null;
    }
    const p = this.pool[this.free.pop()!];
    Object.assign(p, blank(), init, { active: true, kind });
    p.max = p.life;
    p.seed = this.rng.next() * 100;
    this.spawned++;
    return p;
  }

  private has(kind: PKind): boolean {
    return this.cfg.layers[this.quality].includes(kind);
  }

  /** Explosion bzw. Feuerstoß am Boden (x, y in Feldern, size = Radius in Feldern). Liefert die Zahl neuer Partikel. */
  explode(style: FireStyle, x: number, y: number, size: number): number {
    const st = STYLES[style];
    const r = this.rng;
    const q = this.quality;
    const P = st.power;
    const R = Math.max(0.5, size);
    // Anzahl je Schicht, gedeckelt auf das Effekt-Budget
    const want: [PKind, number][] = [];
    let total = 0;
    for (const k of P_KINDS) {
      const f = st.layers[k];
      if (!f || !this.has(k)) continue;
      const n = Math.max(1, Math.round(this.cfg.counts[k] * f * (q === 'low' ? 0.4 : q === 'medium' ? 0.65 : 1)));
      want.push([k, n]);
      total += n;
    }
    const scale = total > this.cfg.perEffect[q] ? this.cfg.perEffect[q] / total : 1;
    let made = 0;
    for (const [k, n0] of want) {
      const n = Math.max(1, Math.floor(n0 * scale));
      for (let i = 0; i < n; i++) {
        const a = r.next() * Math.PI * 2;
        let p: Particle | null = null;
        switch (k) {
          case 'core':
            p = this.spawn(k, { x, y, z: 0.3 * R, life: 0.16 * P + 0.05, s0: R * 0.9 * P, s1: R * 2 * P, a0: 1, tint: st.fire ? 0xfff4c8 : 0xfff0d8 });
            break;
          case 'flame': {
            const rr = (style === 'flamering' ? R : R * 0.45) * Math.sqrt(r.next());
            const sp = style === 'flamering' ? 1.2 : 0.8;
            p = this.spawn(k, {
              x: x + Math.cos(a) * rr,
              y: y + Math.sin(a) * rr * 0.6,
              z: 0.15 * R,
              vx: Math.cos(a) * sp * P,
              vy: Math.sin(a) * sp * 0.5 * P,
              vz: r.range(0.8, 1.8),
              g: -0.05,
              drag: 0.9,
              life: r.range(0.35, 0.6) * P,
              s0: R * r.range(0.35, 0.55),
              s1: R * r.range(1.1, 1.6) * P,
              a0: 0.95,
              tint: FLAME[Math.floor(r.next() * FLAME.length)],
              wobble: 0.25,
              rot: r.next() * 6.28,
              vr: r.range(-2, 2),
            });
            break;
          }
          case 'smoke': {
            const rr = R * 0.5 * Math.sqrt(r.next());
            p = this.spawn(k, {
              x: x + Math.cos(a) * rr,
              y: y + Math.sin(a) * rr * 0.6,
              z: 0.2 * R,
              vx: Math.cos(a) * 0.4,
              vy: Math.sin(a) * 0.2,
              vz: r.range(0.6, 1.2),
              g: -0.02,
              drag: 0.7,
              life: r.range(0.9, 1.5),
              s0: R * 0.5,
              s1: R * r.range(1.3, 1.9),
              a0: st.fire ? 0.55 : 0.6,
              tint: st.smoke[Math.floor(r.next() * st.smoke.length)],
              wobble: 0.1,
              rot: r.next() * 6.28,
              vr: r.range(-0.6, 0.6),
            });
            break;
          }
          case 'spark': {
            const sp = r.range(3, 6) * P;
            p = this.spawn(k, { x, y, z: 0.25 * R, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.5, vz: r.range(2, 5) * P, g: 1, drag: 0.4, life: r.range(0.35, 0.65), s0: 0.16, s1: 0.06, a0: 1, tint: 0xffd060 });
            break;
          }
          case 'ember':
            p = this.spawn(k, { x: x + (r.next() - 0.5) * R, y: y + (r.next() - 0.5) * R * 0.5, z: 0.4 * R, vx: (r.next() - 0.5) * 0.6, vy: 0, vz: r.range(0.6, 1.4), g: -0.02, drag: 0.5, life: r.range(0.8, 1.4), s0: 0.12, s1: 0.04, a0: 0.9, tint: 0xff9a30 });
            break;
          case 'ring':
            p = this.spawn(k, { x, y, life: 0.32, s0: R * 0.5, s1: R * 2.3 * P, a0: st.fire ? 0.75 : 0.65, tint: st.fire ? 0xffc890 : 0xe0d0b0 });
            break;
          case 'splinter': {
            const sp = r.range(2, 4.5) * P;
            p = this.spawn(k, { x, y, z: 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.5, vz: r.range(3, 6), g: 1, drag: 0.3, life: r.range(0.8, 1.2), s0: r.range(0.22, 0.36), s1: r.range(0.22, 0.36), a0: 1, tint: WOOD[Math.floor(r.next() * WOOD.length)], rot: r.next() * 6.28, vr: r.range(-14, 14), bounce: true });
            break;
          }
          case 'scorch':
            if (st.scorch) p = this.spawn(k, { x, y, life: this.cfg.scorchSeconds, s0: R * 1.7, s1: R * 1.8, a0: 0.55, tint: 0x1a1210, rot: r.next() * 6.28 });
            break;
          case 'light':
            p = this.spawn(k, { x, y, life: this.cfg.lightSeconds * P, s0: R * 2.6 * P, s1: R * 3 * P, a0: 0.5, tint: 0xff9040 });
            break;
        }
        if (p) made++;
      }
    }
    return made;
  }

  /** Schweif einer Flugbahn (Feuer, Zündfunken, Fass): rate über die Zeit dt */
  trail(style: TrailStyle, x: number, y: number, z: number, dt: number): number {
    const r = this.rng;
    const per = this.cfg.trailPerSecond[this.quality] * (style === 'keg' ? 0.4 : style === 'fuse' ? 0.6 : 1);
    // gleichmäßig über die Zeit (bruchteilige Partikel per Zufall)
    const want = per * dt;
    let n = Math.floor(want);
    if (r.next() < want - n) n++;
    let made = 0;
    for (let i = 0; i < n; i++) {
      let p: Particle | null;
      if (style === 'fire')
        p = this.spawn('flame', { x: x + (r.next() - 0.5) * 0.15, y, z, vx: (r.next() - 0.5) * 0.4, vz: 0.4, g: -0.02, drag: 0.8, life: r.range(0.18, 0.3), s0: 0.45, s1: 0.12, a0: 0.9, tint: FLAME[Math.floor(r.next() * FLAME.length)], wobble: 0.2 });
      else if (style === 'fuse')
        p = this.spawn('spark', { x, y, z, vx: (r.next() - 0.5) * 2, vy: (r.next() - 0.5), vz: r.range(0.5, 2), g: 1, drag: 0.4, life: r.range(0.2, 0.35), s0: 0.13, s1: 0.04, a0: 1, tint: 0xffe080 });
      else p = this.spawn('smoke', { x, y, z, vz: 0.2, g: 0, drag: 0.6, life: 0.4, s0: 0.25, s1: 0.5, a0: 0.35, tint: DUST[Math.floor(r.next() * DUST.length)], wobble: 0.1 });
      if (p) made++;
    }
    return made;
  }

  update(dt: number): void {
    if (dt <= 0) return;
    const G = this.cfg.gravity;
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.free.push(i);
        continue;
      }
      const d = Math.pow(1 - p.drag, dt);
      p.vx *= d;
      p.vy *= d;
      p.vz -= p.g * G * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.vr * dt;
      if (p.z < 0) {
        p.z = 0;
        if (p.bounce && p.vz < -1.5) {
          p.vz = -p.vz * 0.3;
          p.vx *= 0.5;
          p.vy *= 0.5;
          p.vr *= 0.5;
        } else {
          p.vz = 0;
          p.vx *= 0.7;
          p.vy *= 0.7;
          p.vr = 0;
        }
      }
    }
  }

  /** Alle Partikel sofort freigeben (Match verlassen) */
  clear(): void {
    this.free.length = 0;
    for (let i = this.pool.length - 1; i >= 0; i--) {
      this.pool[i].active = false;
      this.free.push(i);
    }
  }
}

function blank(): Particle {
  return { active: false, kind: 'core', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: 0, max: 1, s0: 1, s1: 1, a0: 1, rot: 0, vr: 0, tint: 0xffffff, wobble: 0, seed: 0, bounce: false };
}

/** Darstellung eines Partikels: Größe (x, y getrennt für unregelmäßiges Skalieren) und Deckkraft. */
export function particleLook(p: Particle): { sx: number; sy: number; alpha: number } {
  const k = 1 - p.life / p.max;
  const s = p.s0 + (p.s1 - p.s0) * (p.kind === 'flame' || p.kind === 'smoke' ? Math.sqrt(k) : k);
  const t = p.max - p.life;
  const wx = 1 + p.wobble * Math.sin(t * 17 + p.seed);
  const wy = 1 + p.wobble * Math.cos(t * 13 + p.seed * 1.7);
  let alpha: number;
  switch (p.kind) {
    case 'scorch':
      // Brandfleck: kurz einblenden, dann langsam nachlassen
      alpha = p.a0 * Math.min(1, k * 12) * (1 - k);
      break;
    case 'smoke':
      alpha = p.a0 * Math.min(1, k * 5) * (1 - k);
      break;
    case 'ring':
    case 'core':
    case 'light':
      alpha = p.a0 * (1 - k);
      break;
    default:
      alpha = p.a0 * Math.min(1, (p.life / p.max) * 2.5);
  }
  return { sx: s * wx, sy: s * wy, alpha };
}
