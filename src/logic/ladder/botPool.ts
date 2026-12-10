// Bot-Pool der Arena-Ladder: ca. 50 wiedererkennbare Bots mit fester Start-ELO, Matchmaking.
import { Rng } from '../rng';
import { getArenaConfig } from './arenaConfig';
import { randomAvatar, randomEmblem, uniqueName, type AvatarData, type EmblemData } from './identity';

export interface PoolBot {
  id: string;
  name: string;
  avatar: AvatarData;
  emblem: EmblemData;
  elo: number;
  startElo: number;
  /** eigener Zufallswert (z. B. für die Deck-Wahl) */
  seed: number;
}

/** Erzeugt den Pool: Start-ELO gleichmäßig von minElo bis maxElo, Namen eindeutig. */
export function createBotPool(rng: Rng): PoolBot[] {
  const c = getArenaConfig().botPool;
  const taken = new Set<string>();
  const out: PoolBot[] = [];
  for (let i = 0; i < c.size; i++) {
    const base = c.minElo + ((c.maxElo - c.minElo) * i) / (c.size - 1);
    const elo = Math.max(0, Math.round(base + rng.range(-c.jitter, c.jitter)));
    out.push({
      id: `b${i + 1}`,
      name: uniqueName(rng, taken),
      avatar: randomAvatar(rng),
      emblem: randomEmblem(rng),
      elo,
      startElo: elo,
      seed: rng.int(1e9),
    });
  }
  return out;
}

/** Prüft einen gespeicherten Pool (null = neu erzeugen). */
export function normalizePool(raw: unknown): PoolBot[] | null {
  if (!Array.isArray(raw) || raw.length < 2) return null;
  const ok = raw.every(
    (b) => b && typeof b.id === 'string' && typeof b.name === 'string' && typeof b.elo === 'number' && b.avatar && b.emblem && typeof b.seed === 'number',
  );
  if (!ok) return null;
  return (raw as PoolBot[]).map((b) => ({ ...b, elo: Math.max(0, Math.round(b.elo)) }));
}

/**
 * Matchmaking: Zielwert = eigene ELO + Zufall in ±spread, es kommt der Bot mit dem kleinsten Abstand.
 * Nie derselbe Bot wie beim letzten Mal.
 */
export function findOpponent(pool: PoolBot[], playerElo: number, lastId: string | null, rng: Rng): PoolBot {
  const spread = getArenaConfig().matchmaking.spread;
  const target = playerElo + rng.range(-spread, spread);
  let best: PoolBot | null = null;
  let bestD = Infinity;
  for (const b of pool) {
    if (b.id === lastId && pool.length > 1) continue;
    const d = Math.abs(b.elo - target);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best!;
}

/** Spiegelbildliche Änderung nach einem Ladder-Match (nie unter 0). */
export function setBotElo(pool: PoolBot[], id: string, elo: number): void {
  const b = pool.find((x) => x.id === id);
  if (b) b.elo = Math.max(0, Math.round(elo));
}

export function newPoolSeed(): Rng {
  return new Rng(Math.floor(Math.random() * 1e9));
}
