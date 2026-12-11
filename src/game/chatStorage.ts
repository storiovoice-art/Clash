// Einstellungen "Emotes und Chat" im Gerät (localStorage, eigener Schlüssel).
import { getChatConfig } from '../logic/chat/chatConfig';
import { loadEmoteSlots, saveEmoteSlots } from '../logic/chat/emoteSlots';
import { loadChatSettings, saveChatSettings, type ChatSettings } from '../logic/chat/chatSettings';

let cached: ChatSettings | null = null;

export function chatSettings(): ChatSettings {
  if (!cached) cached = loadChatSettings(localStorage);
  return cached;
}

/** Ändert eine Einstellung; wirkt sofort und bleibt nach dem Neustart erhalten. */
export function updateChatSettings(change: (s: ChatSettings) => void): void {
  const s = chatSettings();
  change(s);
  saveChatSettings(localStorage, s);
}

let slots: string[] | null = null;

/** Ausgerüstete Emotes (8 Slots) im Gerät. */
export function emoteSlots(): string[] {
  if (!slots) slots = loadEmoteSlots(localStorage, getChatConfig());
  return slots.slice();
}

export function setEmoteSlots(next: string[]): void {
  slots = next.slice();
  saveEmoteSlots(localStorage, slots);
}
