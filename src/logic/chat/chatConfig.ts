// Konfiguration von Emotes und Schnellchat (src/config/chat.json): Typen, Laden und Prüfen.
// Rein kosmetisch – nichts hiervon wirkt auf das Spiel.
import chatJson from '../../config/chat.json';

export interface ChatMessageDef {
  id: string;
  /** Angezeigter Text (genau so, wie er in der Konfiguration steht) */
  text: string;
  category: string;
  /** Textfarbe '#rrggbb' */
  color: string;
}

export interface ChatEmoteDef {
  id: string;
  /** Name im Panel */
  label: string;
}

export type BotTrigger = 'start' | 'towerTaken' | 'towerLost' | 'manaLead' | 'defenseLost' | 'reply' | 'end';
export type PersonalityId = string;

export interface PersonalityDef {
  /** Gesprächigkeit (Faktor auf alle Wahrscheinlichkeiten) */
  talk: number;
  start: string[];
  towerTaken: string[];
  towerLost: string[];
  manaLead: string[];
  defenseLost: string[];
  reply: string[];
  endWin: string[];
  endLoss: string[];
}

export interface BubbleAnchor {
  x: number;
  y: number;
  tip: [number, number];
}

export interface ChatConfig {
  /** Abklingzeit zwischen zwei Sendungen (s) */
  cooldown: number;
  /** höchstens max Sendungen in window Sekunden */
  burst: { max: number; window: number };
  bubble: {
    duration: number;
    popIn: number;
    fadeOut: number;
    alpha: number;
    w: number;
    h: number;
    emotePx: number;
    textSize: number;
    /** Mitte der Blase und Spitze des Zeigers (Spieler unten links, Gegner oben rechts, im Arenenmodus am Namensschild) */
    player: BubbleAnchor;
    opponent: BubbleAnchor;
    opponentArena: BubbleAnchor;
  };
  button: { size: number; x: number; y: number };
  emoteFrames: number;
  /** Anzahl der Emote-Slots im Match-Panel */
  emoteSlots: number;
  emoteCellPx: number;
  messages: ChatMessageDef[];
  emotes: ChatEmoteDef[];
  bot: {
    reactionDelay: [number, number];
    maxPerMatch: number;
    /** Mana-Vorsprung, ab dem der Bot "großen Vorteil" hat */
    manaLead: number;
    /** Schaden an einem Bot-Turm in defenseWindow Sekunden = verlorene Verteidigung */
    defenseDamage: number;
    defenseWindow: number;
    minGap: { manaLead: number; defenseLost: number; reply: number };
    chance: Record<BotTrigger, number>;
    personalities: Record<PersonalityId, PersonalityDef>;
  };
}

/** Eine Sendung: Emote oder Nachricht (über die id aus der Konfiguration). */
export interface ChatItem {
  kind: 'emote' | 'message';
  id: string;
}

const LISTS: (keyof PersonalityDef)[] = ['start', 'towerTaken', 'towerLost', 'manaLead', 'defenseLost', 'reply', 'endWin', 'endLoss'];

export function validateChatConfig(c: ChatConfig, emoteIds?: string[]): string[] {
  const errs: string[] = [];
  if (!(c.cooldown >= 0)) errs.push('cooldown fehlt');
  if (!(c.burst?.max >= 1 && c.burst?.window > 0)) errs.push('burst ungültig');
  if (!(c.bubble?.duration > 0)) errs.push('bubble.duration ungültig');
  if (!(Number.isInteger(c.emoteSlots) && c.emoteSlots >= 1 && c.emoteSlots <= (c.emotes?.length ?? 0))) errs.push('emoteSlots ungültig');
  const ids = new Set<string>();
  for (const m of c.messages ?? []) {
    if (!m.id || !m.text) errs.push('Nachricht ohne id oder Text');
    if (!/^#[0-9a-fA-F]{6}$/.test(m.color)) errs.push(`Nachricht ${m.id}: Farbe ungültig`);
    if (ids.has(m.id)) errs.push(`doppelte id ${m.id}`);
    ids.add(m.id);
  }
  for (const e of c.emotes ?? []) {
    if (!e.id || !e.label) errs.push('Emote ohne id oder Namen');
    if (ids.has(e.id)) errs.push(`doppelte id ${e.id}`);
    ids.add(e.id);
    if (emoteIds && !emoteIds.includes(e.id)) errs.push(`Emote ${e.id}: keine Figur`);
  }
  const ps = Object.entries(c.bot?.personalities ?? {});
  if (!ps.length) errs.push('keine Bot-Persönlichkeiten');
  for (const [name, p] of ps) {
    if (!(p.talk >= 0)) errs.push(`${name}: talk ungültig`);
    for (const l of LISTS) {
      if (!Array.isArray(p[l])) errs.push(`${name}.${l} fehlt`);
      else for (const id of p[l] as string[]) if (!ids.has(id)) errs.push(`${name}.${l}: unbekannte id ${id}`);
    }
  }
  return errs;
}

let cached: ChatConfig | null = null;

export function getChatConfig(): ChatConfig {
  if (!cached) {
    const c = chatJson as unknown as ChatConfig;
    const errs = validateChatConfig(c);
    if (errs.length) throw new Error('Chat-Konfiguration fehlerhaft:\n' + errs.join('\n'));
    cached = c;
  }
  return cached;
}

/** Emote oder Nachricht zu einer id (null, wenn unbekannt). */
export function chatItem(id: string, c: ChatConfig = getChatConfig()): ChatItem | null {
  if (c.emotes.some((e) => e.id === id)) return { kind: 'emote', id };
  if (c.messages.some((m) => m.id === id)) return { kind: 'message', id };
  return null;
}

export function messageDef(id: string, c: ChatConfig = getChatConfig()): ChatMessageDef | undefined {
  return c.messages.find((m) => m.id === id);
}

export function personalityIds(c: ChatConfig = getChatConfig()): string[] {
  return Object.keys(c.bot.personalities);
}
