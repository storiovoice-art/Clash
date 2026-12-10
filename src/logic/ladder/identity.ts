// Avatare, Team-Embleme und zufällige Fantasy-Namen (nur Daten; gezeichnet wird in src/game/avatarArt.ts).
import type { Rng } from '../rng';
import { getArenaConfig } from './arenaConfig';

/** Bausteine eines Avatars (Indizes in die Listen der Konfiguration). */
export interface AvatarData {
  head: number;
  headwear: number;
  accessory: number;
  bg: number;
  frame: number;
}

/** Team-Emblem: Form, Farbpaar, Symbol. */
export interface EmblemData {
  shape: number;
  color: number;
  symbol: number;
}

export function avatarPartCounts(): Record<keyof AvatarData, number> {
  const a = getArenaConfig().avatar;
  return { head: a.heads.length, headwear: a.headwear.length, accessory: a.accessories.length, bg: a.backgrounds.length, frame: a.frames.length };
}

export function randomAvatar(rng: Rng): AvatarData {
  const n = avatarPartCounts();
  return { head: rng.int(n.head), headwear: rng.int(n.headwear), accessory: rng.int(n.accessory), bg: rng.int(n.bg), frame: rng.int(n.frame) };
}

/** Prüft Avatar-Daten und ersetzt ungültige Teile. */
export function normalizeAvatar(raw: unknown, fallback: AvatarData): AvatarData {
  const n = avatarPartCounts();
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pick = (k: keyof AvatarData) => {
    const v = r[k];
    return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n[k] ? v : fallback[k];
  };
  return { head: pick('head'), headwear: pick('headwear'), accessory: pick('accessory'), bg: pick('bg'), frame: pick('frame') };
}

/** Eindeutiger Schlüssel (z. B. für die vorgerenderte Textur). */
export function avatarKey(a: AvatarData): string {
  return `${a.head}_${a.headwear}_${a.accessory}_${a.bg}_${a.frame}`;
}

export function randomEmblem(rng: Rng): EmblemData {
  const e = getArenaConfig().emblem;
  return { shape: rng.int(e.shapes.length), color: rng.int(e.colors.length), symbol: rng.int(e.symbols.length) };
}

export function emblemKey(e: EmblemData): string {
  return `${e.shape}_${e.color}_${e.symbol}`;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Ein zufälliger Name im Fantasy-Stil (Silben oder zusammengesetztes Wort). */
export function randomName(rng: Rng): string {
  const n = getArenaConfig().names;
  let s: string;
  if (rng.chance(n.compoundChance)) {
    s = rng.pick(n.wordFirst) + rng.pick(n.wordSecond);
  } else {
    s = cap(rng.pick(n.syllableStart) + rng.pick(n.syllableMid) + rng.pick(n.syllableEnd));
  }
  return s.slice(0, n.maxLength);
}

/** Name, der noch nicht vergeben ist (taken wird ergänzt). */
export function uniqueName(rng: Rng, taken: Set<string>): string {
  for (let i = 0; i < 200; i++) {
    const s = randomName(rng);
    if (!taken.has(s)) {
      taken.add(s);
      return s;
    }
  }
  // Notfall: Zahl anhängen
  let k = 2;
  const base = randomName(rng).slice(0, getArenaConfig().names.maxLength - 3);
  while (taken.has(`${base} ${k}`)) k++;
  const s = `${base} ${k}`;
  taken.add(s);
  return s;
}
