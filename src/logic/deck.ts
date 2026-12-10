// Kartenzyklus: 4 Handkarten + Vorschau der nächsten Karte, gespielte Karten wandern ans Ende.
import type { Rng } from './rng';

export class DeckCycle {
  hand: string[];
  queue: string[];

  constructor(deck: string[], handSize: number, rng?: Rng) {
    if (deck.length <= handSize) throw new Error('Deck muss mehr Karten als die Hand haben');
    const order = [...deck];
    if (rng) rng.shuffle(order);
    this.hand = order.slice(0, handSize);
    this.queue = order.slice(handSize);
  }

  get next(): string {
    return this.queue[0];
  }

  /** Spielt die Karte an Position index aus und zieht nach. Gibt die gespielte Karten-id zurück. */
  play(index: number): string {
    if (index < 0 || index >= this.hand.length) throw new Error('Ungültiger Hand-Index');
    const played = this.hand[index];
    const drawn = this.queue.shift()!;
    this.hand[index] = drawn;
    this.queue.push(played);
    return played;
  }
}

/** Zieht ein zufälliges Deck mit size verschiedenen Karten. */
export function randomDeck(cardIds: string[], size: number, rng: Rng): string[] {
  return rng.shuffle([...cardIds]).slice(0, size);
}

/**
 * Zufalls-Deck mit Regeln: mindestens minTroops Einheiten-Karten und höchstens maxSpells Zauber.
 * Sind zu wenige Einheiten vorhanden, wird mit anderen Karten aufgefüllt.
 */
export function randomDeckWithRules(
  cards: { id: string; type: string }[],
  size: number,
  rng: Rng,
  minTroops: number,
  maxSpells: number,
): string[] {
  const order = rng.shuffle([...cards]);
  const deck: string[] = [];
  let spells = 0;
  for (const c of order) {
    if (deck.length >= Math.min(minTroops, size)) break;
    if (c.type === 'troop') deck.push(c.id);
  }
  for (const c of order) {
    if (deck.length >= size) break;
    if (deck.includes(c.id)) continue;
    if (c.type === 'spell') {
      if (spells >= maxSpells) continue;
      spells++;
    }
    deck.push(c.id);
  }
  return rng.shuffle(deck);
}
