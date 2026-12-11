// Werte einer Karte als Textzeilen (für Deck-Ansicht und Kartensammlung),
// dazu Filter nach Kartenart und Sortierung nach Manakosten.
import { getConfig } from '../logic/config';
import type { CardDef } from '../logic/types';
import { levelFactors, scaledSpell } from '../logic/progress/levels';

const TARGET_TEXT: Record<string, string> = {
  ground: 'Boden & Gebäude',
  all: 'Boden, Luft & Gebäude',
  buildings: 'Nur Gebäude/Türme',
  towers: 'Nur Türme',
  air: 'Nur Luft',
};

export function cardTypeName(card: CardDef): string {
  return card.type === 'spell' ? 'Zauber' : card.type === 'building' ? 'Gebäude' : 'Einheit';
}

export type CardFilter = 'all' | 'troop' | 'spell' | 'building';
export const CARD_FILTERS: [CardFilter, string][] = [
  ['all', 'Alle'],
  ['troop', 'Einheiten'],
  ['spell', 'Zauber'],
  ['building', 'Gebäude'],
];

/** Level-Bereiche für den Filter (wie die Abzeichen-Farben). */
export type LevelFilter = 'all' | 'low' | 'mid' | 'high' | 'max';
export const LEVEL_FILTERS: [LevelFilter, string, number, number][] = [
  ['all', 'Alle Level', 1, 10],
  ['low', 'Lv 1–3', 1, 3],
  ['mid', 'Lv 4–6', 4, 6],
  ['high', 'Lv 7–9', 7, 9],
  ['max', 'Lv 10', 10, 10],
];

export interface CardListOptions {
  levelOf?: (id: string) => number;
  levelFilter?: LevelFilter;
  byLevel?: boolean;
}

/** Karten nach Art und Level filtern; auf Wunsch nach Manakosten oder Level sortieren (sonst Reihenfolge der Konfiguration). */
export function filterCards(cards: CardDef[], filter: CardFilter, byCost: boolean, opts: CardListOptions = {}): CardDef[] {
  const lv = opts.levelOf ?? (() => 1);
  const range = LEVEL_FILTERS.find((l) => l[0] === (opts.levelFilter ?? 'all'))!;
  const list = cards.filter((c) => (filter === 'all' || c.type === filter) && lv(c.id) >= range[2] && lv(c.id) <= range[3]);
  const order = new Map(cards.map((c, i) => [c.id, i]));
  if (opts.byLevel) list.sort((a, b) => lv(b.id) - lv(a.id) || a.cost - b.cost || order.get(a.id)! - order.get(b.id)!);
  else if (byCost) list.sort((a, b) => a.cost - b.cost || order.get(a.id)! - order.get(b.id)!);
  return list;
}

const pct = (f: number) => `${Math.round(f * 100)} %`;
const plus = (f: number) => `+${Math.round((f - 1) * 100)} %`;

const n0 = (v: number) => String(Math.round(v));
const s1 = (v: number) => `${(Math.round(v * 10) / 10).toLocaleString('de-DE')} s`;

/** Werte einer Karte auf einem Kartenlevel (Leben, Schaden, Zauber-Hauptwert und Dauer steigen mit dem Level). */
export function cardStatRows(card: CardDef, level = 1): [string, string][] {
  const cfg = getConfig();
  const f = levelFactors(level);
  const rows: [string, string][] = [];
  if (card.type === 'spell' && card.spell) {
    const sp = scaledSpell(card.spell, level);
    const effect = sp.effect ?? 'damage';
    if (effect === 'rage') {
      rows.push(['Dauer', s1(sp.duration ?? 0)]);
      rows.push(['Radius', `${sp.radius} Felder`]);
      rows.push(['Lauftempo', plus(sp.speedMultiplier ?? 1)]);
      rows.push(['Angriffstempo', plus(sp.attackRateMultiplier ?? 1)]);
      rows.push(['Schaden', plus(sp.damageMultiplier ?? 1)]);
    } else if (effect === 'clone') {
      rows.push(['Radius', `${sp.radius} Felder`]);
      rows.push(['Leben der Kopien', pct(sp.cloneHpFactor ?? 0.2)]);
      rows.push(['Schaden der Kopien', '100 %']);
      rows.push(['Verzögerung', `${sp.delay} s`]);
    } else {
      rows.push(['Schaden', n0(sp.damage)]);
      rows.push(['Radius', `${sp.radius} Felder`]);
      rows.push(['Turmschaden', pct(sp.towerDamageFactor)]);
      if (effect === 'freeze') rows.push(['Einfrieren', s1(sp.duration ?? 0)]);
      else rows.push(['Verzögerung', `${sp.delay} s`]);
    }
  } else if (card.unit) {
    const u = cfg.units[card.unit];
    rows.push(['Anzahl', String(card.count ?? 1)]);
    rows.push(['Leben', n0(u.hp * f.hp)]);
    rows.push(['Schaden', n0(u.damage * f.damage) + (u.splashRadius > 0 ? ' (Fläche)' : '')]);
    rows.push(['Angriffstempo', `${u.attackSpeed} s`]);
    rows.push(['Reichweite', u.range < 1 ? 'Nahkampf' : `${u.range} Felder`]);
    rows.push(['Lauftempo', u.building ? '–' : u.speed >= 1.2 ? 'Schnell' : u.speed >= 0.85 ? 'Mittel' : 'Langsam']);
    rows.push(['Ziele', TARGET_TEXT[u.targets]]);
    rows.push(['Bewegung', u.building ? `Gebäude (${u.lifetime ?? '∞'} s)` : u.flying ? 'Fliegend' : 'Boden']);
  }
  return rows;
}
