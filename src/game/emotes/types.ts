// Datenformat der Emotes: wie bei den Einheiten-Figuren (figures/types.ts) nur DATEN.
// Ein Emote nimmt eine vorhandene Figur (oder eigene Teile wie beim König), blendet Teile aus,
// ergänzt Teile (Tränen, Dampf, Mund …) und beschreibt eine kurze Schleifen-Animation per Keyframes.
// Beim Laden zeichnet emoteBake.ts daraus einmal alle Bilder; im Match werden nur diese angezeigt.
//
// Neues Emote: Eintrag in src/config/chat.json ("emotes") und Datei/Eintrag in emotes/index.ts.
import type { Keyframe, PartDef, PoseValues } from '../figures/types';

export interface EmoteDef {
  id: string;
  /** id einer Figur aus figures/index.ts oder eigene Teile */
  base: string | Record<string, PartDef>;
  /** zusätzliche Teile; gleicher Name ersetzt ein Teil der Grundfigur */
  parts?: Record<string, PartDef>;
  /** Teile der Grundfigur ausblenden (z. B. Waffe, normales Gesicht) */
  hide?: string[];
  /** Teile, die nur bei Effekte-Qualität "Hoch" erscheinen (Tränen, Dampf, Funken, Flamme …) */
  particles?: string[];
  /** Dauer einer Schleife in Sekunden (ca. 1,5–2,5) */
  dur: number;
  tracks: Record<string, Keyframe[]>;
}

/** Hin und her (Zittern, Wackeln): n Wechsel zwischen +amp und −amp. */
export function wobble(key: keyof PoseValues, amp: number, n: number, extra: PoseValues = {}): Keyframe[] {
  const out: Keyframe[] = [[0, { ...extra, [key]: 0 }]];
  for (let i = 1; i < n * 2; i++) out.push([i / (n * 2), { ...extra, [key]: i % 2 ? amp : -amp }]);
  out.push([1, { ...extra, [key]: 0 }]);
  return out;
}

/**
 * Partikel-Spur: erscheint bei t0, bewegt sich um (dx, dy), wird dabei größer (grow) und verblasst bis t1.
 * Außerhalb davon unsichtbar.
 */
export function burst(t0: number, t1: number, dx: number, dy: number, grow = 1): Keyframe[] {
  const k: Keyframe[] = [];
  if (t0 > 0) k.push([0, { a: 0 }]);
  k.push([t0, { a: 0, sx: 0.6, sy: 0.6 }]);
  k.push([t0 + (t1 - t0) * 0.15, { a: 1, x: dx * 0.15, y: dy * 0.15 }]);
  k.push([t0 + (t1 - t0) * 0.7, { a: 0.9, x: dx * 0.7, y: dy * 0.7, sx: grow, sy: grow }]);
  k.push([t1, { a: 0, x: dx, y: dy, sx: grow, sy: grow }]);
  if (t1 < 1) k.push([1, { a: 0 }]);
  return k;
}

/** Sichtbar nur zwischen t0 und t1 (z. B. Augen zu, "BUH!"). */
export function between(t0: number, t1: number, v: PoseValues = {}): Keyframe[] {
  const e = 0.03;
  return [
    [0, { a: 0 }],
    [Math.max(0, t0 - e), { a: 0, ...v }],
    [t0, { a: 1, ...v }],
    [t1, { a: 1, ...v }],
    [Math.min(1, t1 + e), { a: 0, ...v }],
    [1, { a: 0 }],
  ];
}
