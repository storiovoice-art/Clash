// Werte einer Karte als Textzeilen (für Deck-Ansicht und Kartensammlung).
import { getConfig } from '../logic/config';
import type { CardDef } from '../logic/types';

const TARGET_TEXT: Record<string, string> = {
  ground: 'Boden & Gebäude',
  all: 'Boden, Luft & Gebäude',
  buildings: 'Nur Gebäude/Türme',
};

export function cardTypeName(card: CardDef): string {
  return card.type === 'spell' ? 'Zauber' : card.type === 'building' ? 'Gebäude' : 'Truppe';
}

export function cardStatRows(card: CardDef): [string, string][] {
  const cfg = getConfig();
  const rows: [string, string][] = [];
  if (card.type === 'spell' && card.spell) {
    rows.push(['Schaden', String(card.spell.damage)]);
    rows.push(['Radius', `${card.spell.radius} Felder`]);
    rows.push(['Turmschaden', `${Math.round(card.spell.towerDamageFactor * 100)} %`]);
    rows.push(['Verzögerung', `${card.spell.delay} s`]);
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
