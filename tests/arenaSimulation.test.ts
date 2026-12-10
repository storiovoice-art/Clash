// Headless-Simulation: Ein Bot mit höherer ELO gewinnt klar mehr als die Hälfte seiner Matches.
import { Bot } from '../src/logic/bot';
import { archetypeForElo, botSetupForElo } from '../src/logic/ladder/botStrength';
import { Match } from '../src/logic/match';
import { Rng } from '../src/logic/rng';
import type { Team } from '../src/logic/types';

/** Ein Match zwischen zwei ELO-Bots (Deck und Verhalten wie im Arenenmodus). Liefert den Sieger-Team oder null. */
function duel(eloA: number, eloB: number, aTeam: Team, seed: number): Team | null {
  const rng = new Rng(seed);
  const deckA = archetypeForElo(eloA, rng).deck;
  const deckB = archetypeForElo(eloB, rng).deck;
  const [d0, d1] = aTeam === 0 ? [deckA, deckB] : [deckB, deckA];
  const m = new Match({ mode: 'duel', playerDeck: [...d0], botDeck: [...d1], seed });
  const setup = (team: Team) => botSetupForElo(team === aTeam ? eloA : eloB);
  const bots = ([0, 1] as Team[]).map((t) => {
    const s = setup(t);
    return new Bot(m, t, s.difficulty, seed * 7 + t, { profile: s.profile, tactics: s.tactics });
  });
  const dt = 1 / 20;
  for (let i = 0; i < 400 * 20 && !m.result; i++) {
    for (const b of bots) b.update(dt);
    m.step(dt);
    const ev = m.drainEvents();
    for (const b of bots) b.onEvents(ev);
  }
  return m.result ? m.result.winner : null;
}

function winsOfHigher(low: number, high: number, n: number): number {
  let wins = 0;
  for (let i = 0; i < n; i++) {
    // Seiten abwechseln, damit kein Vorteil durch die Seite entsteht
    const highTeam: Team = i % 2 === 0 ? 0 : 1;
    if (duel(high, low, highTeam, 1000 + i) === highTeam) wins++;
  }
  return wins;
}

describe('Bot-Stärke nach ELO (Headless-Simulation)', () => {
  it('Arena 5 schlägt Arena 2 in klar mehr als der Hälfte von 200 Matches', () => {
    const wins = winsOfHigher(750, 2250, 200);
    console.log(`Arena 2 (750) gegen Arena 5 (2250): ${wins} von 200 für Arena 5`);
    expect(wins).toBeGreaterThan(120);
  }, 120000);

  it('Arena 9 schlägt Arena 5 in klar mehr als der Hälfte von 200 Matches', () => {
    const wins = winsOfHigher(2250, 4250, 200);
    console.log(`Arena 5 (2250) gegen Arena 9 (4250): ${wins} von 200 für Arena 9`);
    expect(wins).toBeGreaterThan(115);
  }, 120000);
});
