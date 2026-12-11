// Kopflose Wirtschaftssimulation: Wie schnell kommt ein Spieler mit einer Siegquote an Münzen und
// Kartenlevel? Nutzt dieselben Regeln wie das Spiel (Belohnung, ELO, Upgrade-Kosten).
import { arenaOf, rateResult } from '../ladder/elo';
import { getArenaConfig } from '../ladder/arenaConfig';
import { Rng } from '../rng';
import { upgradeCost } from './levels';
import { getProgressionConfig, type ProgressionConfig } from './progressionConfig';
import { computeReward } from './rewards';

export interface EconomyRun {
  /** Matches bzw. Siege bis zum ersten möglichen Upgrade */
  matchesToFirstUpgrade: number;
  /** Siege, bis eine Karte Level n erreicht (Index = Level) */
  winsToLevel: number[];
  matches: number;
}

/** Ein Spieler spielt Arenakämpfe mit fester Siegquote und steckt alle Münzen in eine Karte. */
export function simulateEconomy(opts: { seed: number; winRate: number; maxArena?: number; maxMatches?: number; cardId?: string }, c: ProgressionConfig = getProgressionConfig()): EconomyRun {
  const rng = new Rng(opts.seed);
  const size = getArenaConfig().arenaSize;
  const maxArena = opts.maxArena ?? 10;
  const card = opts.cardId ?? 'ritter';
  let elo = 0;
  let coins = c.coins.start;
  let level = 1;
  let wins = 0;
  let matches = 0;
  let first = -1;
  const winsToLevel: number[] = Array(c.levels.max + 1).fill(-1);
  winsToLevel[1] = 0;
  const buy = () => {
    for (;;) {
      const cost = upgradeCost(card, level, c);
      if (cost === null || coins < cost) return;
      coins -= cost;
      level++;
      if (first < 0) first = matches;
      winsToLevel[level] = wins;
    }
  };
  buy();
  const limit = opts.maxMatches ?? 5000;
  while (level < c.levels.max && matches < limit) {
    matches++;
    const won = rng.chance(opts.winRate);
    const opp = Math.max(0, elo + rng.range(-80, 80));
    const arena = arenaOf(elo);
    const r = computeReward({ mode: 'duel', difficulty: 'medium', winner: won ? 0 : 1, surrendered: false, arena: { kind: 'ladder', arena } }, c);
    coins += r.total;
    if (won) wins++;
    elo = Math.min(maxArena * size - 1, rateResult(elo, opp, won).player.elo);
    buy();
  }
  return { matchesToFirstUpgrade: first, winsToLevel, matches };
}
