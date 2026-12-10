// Werte einer Karte als Textzeilen (für Deck-Ansicht und Kartensammlung),
// dazu Filter nach Kartenart und Sortierung nach Manakosten.
import { getConfig } from '../logic/config';
import type { CardDef } from '../logic/types';

const TARGET_TEXT: Record<string, string> = {
  ground: 'Boden & Gebäude',
  all: 'Boden, Luft & Gebäude',
  buildings: 'Nur Gebäude/Türme',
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

/** Karten nach Art filtern; auf Wunsch nach Manakosten sortieren (sonst Reihenfolge der Konfiguration). */
export function filterCards(cards: CardDef[], filter: CardFilter, byCost: boolean): CardDef[] {
  const list = cards.filter((c) => filter === 'all' || c.type === filter);
  if (byCost) {
    const order = new Map(cards.map((c, i) => [c.id, i]));
    list.sort((a, b) => a.cost - b.cost || order.get(a.id)! - order.get(b.id)!);
  }
  return list;
}

const pct = (f: number) => `${Math.round(f * 100)} %`;
const plus = (f: number) => `+${Math.round((f - 1) * 100)} %`;

export function cardStatRows(card: CardDef): [string, string][] {
  const cfg = getConfig();
  const rows: [string, string][] = [];
  if (card.type === 'spell' && card.spell) {
    const sp = card.spell;
    const effect = sp.effect ?? 'damage';
    if (effect === 'rage') {
      rows.push(['Dauer', `${sp.duration} s`]);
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
      rows.push(['Schaden', String(sp.damage)]);
      rows.push(['Radius', `${sp.radius} Felder`]);
      rows.push(['Turmschaden', pct(sp.towerDamageFactor)]);
      if (effect === 'freeze') rows.push(['Einfrieren', `${sp.duration} s`]);
      else rows.push(['Verzögerung', `${sp.delay} s`]);
    }
  } else if (card.unit) {
    const u = cfg.units[card.unit];
    rows.push(['Anzahl', String(card.count ?? 1)]);
    rows.push(['Leben', String(u.hp)]);
    rows.push(['Schaden', String(u.damage) + (u.splashRadius > 0 ? ' (Fläche)' : '')]);
    rows.push(['Angriffstempo', `${u.attackSpeed} s`]);
    rows.push(['Reichweite', u.range < 1 ? 'Nahkampf' : `${u.range} Felder`]);
    rows.push(['Lauftempo', u.building ? '–' : u.speed >= 1.2 ? 'Schnell' : u.speed >= 0.85 ? 'Mittel' : 'Langsam']);
    rows.push(['Ziele', TARGET_TEXT[u.targets]]);
    rows.push(['Bewegung', u.building ? `Gebäude (${u.lifetime ?? '∞'} s)` : u.flying ? 'Fliegend' : 'Boden']);
  }
  return rows;
}
