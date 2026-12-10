// Einstellungen "Emotes und Chat" im Gerät (localStorage, eigener Schlüssel).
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
