// Aufteilung des Chat-Panels (ohne Grafik, testbar): Raster der Emotes und Liste der Nachrichten.
// Neue Einträge in der Konfiguration erscheinen automatisch; das Panel wächst nach oben mit.
import type { ChatConfig } from './chatConfig';

export interface PanelCell {
  id: string;
  /** Mitte relativ zur linken oberen Ecke des Panels */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PanelLayout {
  w: number;
  h: number;
  /** Höhe der Kopfzeile mit Reitern und Stumm-Symbol */
  head: number;
  emotes: PanelCell[];
  messages: PanelCell[];
}

export const PANEL_W = 500;
const HEAD = 76;
const PAD = 16;
const EMOTE_COLS = 5;
const EMOTE_CELL = 92;
const MSG_COLS = 2;
const MSG_H = 52;
const MSG_GAP = 10;

export function panelLayout(c: Pick<ChatConfig, 'emotes' | 'messages'>): PanelLayout {
  const gridW = EMOTE_COLS * EMOTE_CELL;
  const gx = (PANEL_W - gridW) / 2;
  const emotes = c.emotes.map((e, i) => ({
    id: e.id,
    x: gx + (i % EMOTE_COLS) * EMOTE_CELL + EMOTE_CELL / 2,
    y: HEAD + Math.floor(i / EMOTE_COLS) * EMOTE_CELL + EMOTE_CELL / 2,
    w: EMOTE_CELL - 8,
    h: EMOTE_CELL - 8,
  }));
  const mw = (PANEL_W - PAD * 2 - MSG_GAP * (MSG_COLS - 1)) / MSG_COLS;
  const messages = c.messages.map((m, i) => ({
    id: m.id,
    x: PAD + (i % MSG_COLS) * (mw + MSG_GAP) + mw / 2,
    y: HEAD + 6 + Math.floor(i / MSG_COLS) * (MSG_H + MSG_GAP) + MSG_H / 2,
    w: mw,
    h: MSG_H,
  }));
  const eh = Math.ceil(c.emotes.length / EMOTE_COLS) * EMOTE_CELL;
  const mh = Math.ceil(c.messages.length / MSG_COLS) * (MSG_H + MSG_GAP) + 6;
  return { w: PANEL_W, h: HEAD + Math.max(eh, mh) + PAD, head: HEAD, emotes, messages };
}
