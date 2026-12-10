// Berechnet aus den Keyframes einer Animation die Lage aller Teile (ohne Grafik, testbar).
import type { AnimDef, FigureDef, Keyframe, PoseValues } from './types';

/** 2D-Affinmatrix [a, b, c, d, e, f] wie bei Canvas setTransform. */
export type Mat = [number, number, number, number, number, number];

export const IDENTITY: Mat = [1, 0, 0, 1, 0, 0];

export function mul(m: Mat, n: Mat): Mat {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

export function apply(m: Mat, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

const smooth = (t: number) => t * t * (3 - 2 * t);

const DEFAULTS: Required<PoseValues> = { r: 0, x: 0, y: 0, f: 0, sx: 1, sy: 1, a: 1 };
const KEYS = Object.keys(DEFAULTS) as (keyof PoseValues)[];

/** Werte zum Zeitpunkt t (0..1), weich interpoliert. Fehlende Werte im Keyframe gelten als Grundwert. */
export function sampleTrack(track: Keyframe[], t: number): Required<PoseValues> {
  if (track.length === 0) return { ...DEFAULTS };
  let i = 0;
  while (i < track.length - 1 && track[i + 1][0] <= t) i++;
  const a = track[i];
  const b = track[Math.min(i + 1, track.length - 1)];
  const out = { ...DEFAULTS };
  if (t <= track[0][0] || a === b) {
    for (const k of KEYS) out[k] = (t <= track[0][0] ? track[0][1][k] : a[1][k]) ?? DEFAULTS[k];
    return out;
  }
  const span = b[0] - a[0];
  const u = span > 0 ? smooth(Math.min(1, (t - a[0]) / span)) : 1;
  for (const k of KEYS) {
    const va = a[1][k] ?? DEFAULTS[k];
    const vb = b[1][k] ?? DEFAULTS[k];
    out[k] = va + (vb - va) * u;
  }
  return out;
}

export interface PartPose {
  name: string;
  m: Mat;
  alpha: number;
  z: number;
}

/**
 * Lage aller sichtbaren Teile für eine Animation zum Zeitpunkt t.
 * view 'front' = Vorderansicht (Blick nach unten), 'back' = Rückansicht (Blick nach oben).
 * Ergebnis ist nach Zeichenreihenfolge sortiert.
 */
export function poseAt(def: FigureDef, anim: AnimDef, t: number, view: 'front' | 'back'): PartPose[] {
  const dir = view === 'front' ? 1 : -1;
  const world = new Map<string, { m: Mat; alpha: number }>();
  const resolve = (name: string, depth = 0): { m: Mat; alpha: number } => {
    const done = world.get(name);
    if (done) return done;
    const part = def.parts[name];
    if (!part || depth > 20) return { m: IDENTITY, alpha: 1 };
    const v = sampleTrack(anim.tracks[name] ?? [], t);
    const [px, py] = part.pivot;
    const rad = (v.r * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    // T(pivot + Verschiebung) · R · S · T(-pivot)
    const tx = px + v.x;
    const ty = py + v.y + v.f * dir;
    const a = cos * v.sx;
    const b = sin * v.sx;
    const c = -sin * v.sy;
    const d = cos * v.sy;
    const local: Mat = [a, b, c, d, tx - (a * px + c * py), ty - (b * px + d * py)];
    const parent = part.parent ? resolve(part.parent, depth + 1) : { m: IDENTITY, alpha: 1 };
    const res = { m: mul(parent.m, local), alpha: parent.alpha * v.a };
    world.set(name, res);
    return res;
  };
  const out: PartPose[] = [];
  for (const [name, part] of Object.entries(def.parts)) {
    if (part.view && part.view !== view) continue;
    const r = resolve(name);
    if (r.alpha <= 0.01) continue;
    out.push({ name, m: r.m, alpha: Math.min(1, r.alpha), z: view === 'back' && part.zBack !== undefined ? part.zBack : part.z });
  }
  out.sort((p, q) => p.z - q.z);
  return out;
}

/** Hilfen zum Schreiben von Keyframes in den Figuren-Dateien. */
export function loop(...values: PoseValues[]): Keyframe[] {
  const n = values.length;
  return [...values.map((v, i) => [i / n, v] as Keyframe), [1, values[0]]];
}
