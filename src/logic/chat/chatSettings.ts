// Einstellungen "Emotes und Chat" – eigener Speicherbereich, der bisherige Spielstand bleibt unverändert.
import type { KeyValue } from '../ladder/arenaState';

export interface ChatSettings {
  /** Emotes und Nachrichten des Gegners anzeigen */
  showOpponent: boolean;
  /** Bot-Reaktionen */
  botReactions: boolean;
  /** Chat-Button im Match anzeigen */
  showButton: boolean;
}

export const CHAT_KEY = 'knochenkrone.chat.v1';

export function defaultChatSettings(): ChatSettings {
  return { showOpponent: true, botReactions: true, showButton: true };
}

export function loadChatSettings(kv: KeyValue): ChatSettings {
  const d = defaultChatSettings();
  try {
    const raw = kv.getItem(CHAT_KEY);
    if (!raw) return d;
    const o = JSON.parse(raw) as Partial<ChatSettings>;
    return {
      showOpponent: typeof o.showOpponent === 'boolean' ? o.showOpponent : d.showOpponent,
      botReactions: typeof o.botReactions === 'boolean' ? o.botReactions : d.botReactions,
      showButton: typeof o.showButton === 'boolean' ? o.showButton : d.showButton,
    };
  } catch {
    return d;
  }
}

export function saveChatSettings(kv: KeyValue, s: ChatSettings): void {
  try {
    kv.setItem(CHAT_KEY, JSON.stringify(s));
  } catch {
    // Speicher nicht verfügbar
  }
}
