import { getConfig } from '../src/logic/config';
import { Match } from '../src/logic/match';
import type { ModeId, Team } from '../src/logic/types';
import type { Entity } from '../src/logic/combat';

export const cfg = getConfig();

export function newMatch(mode: ModeId = 'duel', seed = 42): Match {
  return new Match({ mode, playerDeck: cfg.balance.defaultDeck, botDeck: cfg.balance.botDecks[0], seed });
}

export function run(m: Match, seconds: number, dt = 1 / 30): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps && !m.result; i++) m.step(dt);
}

export function tower(m: Match, team: Team, role: 'guard' | 'throne', lane?: 0 | 1): Entity {
  const t = m.entities.find((e) => e.kind === 'tower' && e.team === team && e.towerRole === role && (lane === undefined || e.lane === lane));
  if (!t) throw new Error('Turm nicht gefunden');
  return t;
}

/** Entfernt alle Türme (für isolierte Kampftests). */
export function clearTowers(m: Match): void {
  m.entities = m.entities.filter((e) => e.kind !== 'tower');
}

/** Setzt die Hand eines Spielers auf bestimmte Karten. */
export function setHand(m: Match, team: Team, hand: string[]): void {
  m.players[team].deck.hand = [...hand];
}
