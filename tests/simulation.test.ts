import { Bot } from '../src/logic/bot';
import { Match } from '../src/logic/match';
import type { Difficulty, ModeId } from '../src/logic/types';
import { cfg } from './helpers';

function simulate(mode: ModeId, d0: Difficulty | null, d1: Difficulty | null, seed: number, maxSeconds = 400) {
  const m = new Match({ mode, playerDeck: cfg.balance.botDecks[seed % 3], seed });
  const bots: Bot[] = [];
  if (d0) bots.push(new Bot(m, 0, d0, seed + 1));
  if (d1) bots.push(new Bot(m, 1, d1, seed + 2));
  const dt = 1 / 30;
  let maxUnits = 0;
  for (let i = 0; i < maxSeconds * 30 && !m.result; i++) {
    for (const b of bots) b.update(dt);
    m.step(dt);
    const ev = m.drainEvents();
    for (const b of bots) b.onEvents(ev);
    maxUnits = Math.max(maxUnits, m.unitCount());
    for (const e of m.entities) {
      if (!Number.isFinite(e.x) || !Number.isFinite(e.y)) throw new Error('Ungültige Position');
    }
  }
  return { m, maxUnits, bots };
}

describe('Simulation', () => {
  it('Bot gegen Bot spielt komplette Matches ohne Fehler', () => {
    const results: string[] = [];
    for (let seed = 1; seed <= 6; seed++) {
      const { m, maxUnits, bots } = simulate('duel', 'medium', 'hard', seed);
      expect(m.result).not.toBeNull();
      expect(maxUnits).toBeLessThanOrEqual(cfg.balance.match.maxUnits);
      expect(bots[0].playsMade + bots[1].playsMade).toBeGreaterThan(10);
      results.push(`${m.result!.winner}:${m.result!.reason}:${m.result!.crowns.join('-')}:${Math.round(m.result!.duration)}`);
    }
    console.log('Medium(0) vs Hard(1):', results.join(' | '));
  });

  it('Schwer schlägt Einfach meistens', () => {
    let hardWins = 0;
    const out: string[] = [];
    for (let seed = 10; seed < 18; seed++) {
      const { m } = simulate('duel', 'easy', 'hard', seed);
      if (m.result!.winner === 1) hardWins++;
      out.push(`${m.result!.winner}:${m.result!.reason}:${m.result!.crowns.join('-')}`);
    }
    console.log('Easy(0) vs Hard(1):', out.join(' | '));
    expect(hardWins).toBeGreaterThanOrEqual(5);
  });

  it('alle Modi laufen', () => {
    for (const mode of ['doubleMana', 'randomDeck'] as ModeId[]) {
      const { m } = simulate(mode, 'medium', 'medium', 21);
      expect(m.result).not.toBeNull();
    }
    const s = simulate('survival', 'medium', null, 5, 600);
    expect(s.m.result?.reason).toBe('survival');
    console.log('Überleben (Bot Mittel):', s.m.result?.wavesSurvived, 'Wellen');
    const p = simulate('practice', 'medium', null, 5, 120);
    expect(p.m.result === null || p.m.result.reason === 'practice').toBe(true);
  });
});
