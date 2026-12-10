// Spielerprofil: Name und Avatar. Reine Logik (Prüfung, Standardwerte, Laden).
import type { Rng } from '../rng';
import { normalizeAvatar, randomAvatar, type AvatarData } from './identity';

export interface PlayerProfile {
  version: 1;
  name: string;
  avatar: AvatarData;
}

export const NAME_MIN = 3;
export const NAME_MAX = 14;
/** Buchstaben (auch Umlaute), Ziffern, Leerzeichen und einfache Sonderzeichen. */
const NAME_RE = /^[\p{L}\p{N} \-_.'!?&+]+$/u;

/** Prüft einen Spielernamen. Liefert eine Fehlermeldung oder null, wenn alles passt. */
export function validateName(raw: string): string | null {
  const name = raw.trim();
  if (!name) return 'Bitte gib einen Namen ein.';
  if ([...name].length < NAME_MIN) return `Mindestens ${NAME_MIN} Zeichen.`;
  if ([...name].length > NAME_MAX) return `Höchstens ${NAME_MAX} Zeichen.`;
  if (!NAME_RE.test(name)) return 'Nur Buchstaben, Ziffern, Leerzeichen und - _ . \' ! ? & +';
  if (/\s{2,}/.test(name)) return 'Keine doppelten Leerzeichen.';
  return null;
}

/** Standard: zufälliger Avatar und "Spieler" plus Zahl. */
export function defaultProfile(rng: Rng): PlayerProfile {
  return { version: 1, name: `Spieler${1000 + rng.int(9000)}`, avatar: randomAvatar(rng) };
}

/** Liest ein gespeichertes Profil (null = noch keins eingerichtet). */
export function normalizeProfile(raw: unknown, rng: Rng): PlayerProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<PlayerProfile>;
  if (typeof r.name !== 'string' || validateName(r.name) !== null) return null;
  return { version: 1, name: r.name.trim(), avatar: normalizeAvatar(r.avatar, randomAvatar(rng)) };
}
