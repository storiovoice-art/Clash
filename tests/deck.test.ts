import { DeckCycle, randomDeck } from '../src/logic/deck';
import { Rng } from '../src/logic/rng';
import { cfg } from './helpers';

describe('Deck-Zyklus', () => {
  const deck = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  it('zeigt 4 Handkarten und eine Vorschau', () => {
    const d = new DeckCycle(deck, 4);
    expect(d.hand).toEqual(['a', 'b', 'c', 'd']);
    expect(d.next).toBe('e');
  });

  it('zieht im Kreis nach', () => {
    const d = new DeckCycle(deck, 4);
    expect(d.play(1)).toBe('b');
    expect(d.hand).toEqual(['a', 'e', 'c', 'd']);
    expect(d.next).toBe('f');
    expect(d.queue[d.queue.length - 1]).toBe('b');
    // Nach 8 Ausspielungen kommt jede Karte wieder
    for (let i = 0; i < 20; i++) d.play(i % 4);
    const all = [...d.hand, ...d.queue].sort();
    expect(all).toEqual([...deck].sort());
  });

  it('Zufallsdeck hat 8 verschiedene gültige Karten', () => {
    const ids = cfg.cards.map((c) => c.id);
    const r = randomDeck(ids, 8, new Rng(5));
    expect(r).toHaveLength(8);
    expect(new Set(r).size).toBe(8);
    for (const id of r) expect(ids).toContain(id);
  });
});
