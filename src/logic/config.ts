// Lädt und prüft die Konfiguration (cards.json + balance.json).
import cardsJson from '../config/cards.json';
import balanceJson from '../config/balance.json';
import { TARGET_TYPES, type Balance, type CardDef, type GameConfig, type UnitDef } from './types';

interface RawCards {
  units: Record<string, Omit<UnitDef, 'id'>>;
  cards: CardDef[];
}

export function buildConfig(rawCards: unknown, rawBalance: unknown): GameConfig {
  const rc = rawCards as RawCards;
  const balance = rawBalance as Balance;
  const units: Record<string, UnitDef> = {};
  for (const [id, u] of Object.entries(rc.units)) {
    units[id] = {
      splashRadius: 0,
      projectileSpeed: 0,
      mass: 1,
      radius: 0.4,
      sightRange: 5.5,
      flying: false,
      deathSpawn: null,
      ...(u as Partial<UnitDef>),
      id,
    } as UnitDef;
  }
  const cardById: Record<string, CardDef> = {};
  for (const c of rc.cards) cardById[c.id] = { count: 1, ...c };
  const cfg: GameConfig = { balance, units, cards: rc.cards.map((c) => cardById[c.id]), cardById };
  const errors = validateConfig(cfg);
  if (errors.length) throw new Error('Konfiguration fehlerhaft:\n' + errors.join('\n'));
  return cfg;
}

export function validateConfig(cfg: GameConfig): string[] {
  const errs: string[] = [];
  const ids = new Set<string>();
  for (const c of cfg.cards) {
    if (!c.id) errs.push('Karte ohne id');
    if (ids.has(c.id)) errs.push(`Doppelte Karten-id: ${c.id}`);
    ids.add(c.id);
    if (!(c.cost >= 0 && c.cost <= cfg.balance.mana.max)) errs.push(`${c.id}: Kosten außerhalb 0..${cfg.balance.mana.max}`);
    if (c.type === 'troop' || c.type === 'building') {
      if (!c.unit || !cfg.units[c.unit]) errs.push(`${c.id}: unbekannte Einheit '${c.unit}'`);
      if (!(c.count && c.count >= 1)) errs.push(`${c.id}: count muss >= 1 sein`);
      if (c.placement && !['own', 'anywhere'].includes(c.placement)) errs.push(`${c.id}: placement ungültig`);
      if (c.type === 'building' && c.placement === 'anywhere') errs.push(`${c.id}: Gebäude nur auf der eigenen Hälfte`);
    } else if (c.type === 'spell') {
      if (!c.spell) errs.push(`${c.id}: Zauber ohne 'spell'-Werte`);
      else if (c.spell.effect && !['damage', 'rage', 'freeze', 'clone'].includes(c.spell.effect)) errs.push(`${c.id}: Zauber-Wirkung ungültig`);
    } else {
      errs.push(`${c.id}: unbekannter Typ '${c.type}'`);
    }
  }
  for (const u of Object.values(cfg.units)) {
    if (!(u.hp > 0)) errs.push(`${u.id}: hp muss > 0 sein`);
    if (!(u.attackSpeed > 0)) errs.push(`${u.id}: attackSpeed muss > 0 sein`);
    if (!TARGET_TYPES.includes(u.targets)) errs.push(`${u.id}: targets ungültig`);
    if (u.deathSpawn && !cfg.units[u.deathSpawn.unit]) errs.push(`${u.id}: deathSpawn-Einheit fehlt`);
    if (u.deathDamage && !(u.deathDamage.damage > 0 && u.deathDamage.radius > 0 && u.deathDamage.delay >= 0)) errs.push(`${u.id}: deathDamage ungültig`);
  }
  const b = cfg.balance;
  const deckCheck = (deck: string[], label: string) => {
    if (deck.length !== b.match.deckSize) errs.push(`${label}: braucht ${b.match.deckSize} Karten`);
    for (const id of deck) if (!cfg.cardById[id]) errs.push(`${label}: unbekannte Karte '${id}'`);
    if (new Set(deck).size !== deck.length) errs.push(`${label}: doppelte Karten`);
  };
  deckCheck(b.defaultDeck, 'defaultDeck');
  b.botDecks.forEach((d, i) => deckCheck(d, `botDecks[${i}]`));
  for (const id of [...b.survival.unitPool, ...(b.survival.lateUnitPool ?? [])]) if (!cfg.cardById[id]) errs.push(`survival: unbekannte Karte '${id}'`);
  if (!cfg.cardById[b.survival.bossCard]) errs.push('survival.bossCard unbekannt');
  if (cfg.cards.length < b.match.deckSize) errs.push('Zu wenige Karten für ein Deck');
  return errs;
}

let cached: GameConfig | null = null;
export function getConfig(): GameConfig {
  if (!cached) cached = buildConfig(cardsJson, balanceJson);
  return cached;
}
