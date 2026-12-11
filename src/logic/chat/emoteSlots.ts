// Ausgerüstete Emotes (Slots): eigener Speicherbereich, der bisherige Spielstand bleibt unverändert.
// Standard sind die ersten Emotes der Konfiguration; alle Emotes sind von Anfang an verfügbar.
import type { KeyValue } from '../ladder/arenaState';
import type { ChatConfig, ChatEmoteDef } from './chatConfig';

export const EMOTE_SLOTS_KEY = 'knochenkrone.emoteslots.v1';

export function defaultEmoteSlots(c: Pick<ChatConfig, 'emotes' | 'emoteSlots'>): string[] {
  return c.emotes.slice(0, c.emoteSlots).map((e) => e.id);
}

/** Bereinigt eine gespeicherte Belegung: unbekannte oder doppelte Einträge werden durch freie Standard-Emotes ersetzt. */
export function normalizeEmoteSlots(raw: unknown, c: Pick<ChatConfig, 'emotes' | 'emoteSlots'>): string[] {
  const known = new Set(c.emotes.map((e) => e.id));
  const list = Array.isArray(raw) ? raw : [];
  const out: (string | null)[] = [];
  for (let i = 0; i < c.emoteSlots; i++) {
    const id = list[i];
    out.push(typeof id === 'string' && known.has(id) && !out.includes(id) ? id : null);
  }
  const free = c.emotes.map((e) => e.id).filter((id) => !out.includes(id));
  return out.map((id) => id ?? free.shift()!);
}

export function loadEmoteSlots(kv: KeyValue, c: Pick<ChatConfig, 'emotes' | 'emoteSlots'>): string[] {
  try {
    const raw = kv.getItem(EMOTE_SLOTS_KEY);
    if (!raw) return defaultEmoteSlots(c);
    return normalizeEmoteSlots(JSON.parse(raw), c);
  } catch {
    return defaultEmoteSlots(c);
  }
}

export function saveEmoteSlots(kv: KeyValue, slots: string[]): void {
  try {
    kv.setItem(EMOTE_SLOTS_KEY, JSON.stringify(slots));
  } catch {
    // Speicher nicht verfügbar
  }
}

/**
 * Rüstet ein Emote in einem Slot aus. Ist es schon in einem anderen Slot, tauschen die beiden Slots ihre Emotes.
 * Liefert eine neue Liste.
 */
export function equipEmote(slots: string[], slot: number, id: string): string[] {
  const out = slots.slice();
  if (slot < 0 || slot >= out.length) return out;
  const other = out.indexOf(id);
  if (other >= 0) out[other] = out[slot];
  out[slot] = id;
  return out;
}

/** Die Emotes, die im Match-Panel erscheinen (in Slot-Reihenfolge). */
export function equippedEmotes(c: Pick<ChatConfig, 'emotes'>, slots: string[]): ChatEmoteDef[] {
  return slots.map((id) => c.emotes.find((e) => e.id === id)).filter((e): e is ChatEmoteDef => !!e);
}
