// Münz-Belohnung eines Matches. Nur Siege bringen Münzen (Niederlage: Trostpreis, Standard 0).
// Aufgegebene oder abgebrochene Matches und der Übungsmodus bringen nichts.
import type { Difficulty, ModeId, Team } from '../types';
import { getProgressionConfig, type ProgressionConfig } from './progressionConfig';

export interface RewardInput {
  mode: ModeId;
  difficulty: Difficulty;
  /** Sieger des Matches (0 = Spieler) */
  winner: Team | null;
  /** Der Spieler hat aufgegeben bzw. beendet */
  surrendered: boolean;
  wavesSurvived?: number;
  /** Arenenmodus (Arena-Stufe des Spielers 1..10) */
  arena?: {
    kind: 'ladder' | 'tournament';
    arena: number;
    /** Turnier: diese Map hat die Serie entschieden und der Spieler hat sie gewonnen */
    seriesWon?: boolean;
    /** Turnier gewonnen */
    champion?: boolean;
    /** Prestige 1..4 */
    prestige?: number;
  };
}

export interface RewardLine {
  label: string;
  amount: number;
}

export interface Reward {
  total: number;
  lines: RewardLine[];
}

/** Belohnung für einen Arena-Sieg in einer Arena (ohne Arenenmodus: fester Wert). */
export function arenaWinReward(arena: number | null, c: ProgressionConfig = getProgressionConfig()): number {
  if (arena === null) return c.coins.noArenaWin;
  return c.coins.arenaBase + c.coins.arenaPerArena * (Math.max(1, arena) - 1);
}

export function computeReward(r: RewardInput, c: ProgressionConfig = getProgressionConfig()): Reward {
  const k = c.coins;
  const none: Reward = { total: 0, lines: [] };
  const lines: RewardLine[] = [];
  if (r.mode === 'practice' || r.surrendered) return none;
  if (r.mode === 'survival') {
    const n = Math.max(0, Math.floor(r.wavesSurvived ?? 0));
    const amount = Math.min(k.survivalMax, n * k.survivalPerWave);
    return amount > 0 ? { total: amount, lines: [{ label: `${n} Wellen`, amount }] } : none;
  }
  const won = r.winner === 0;
  if (!won) {
    // Trostpreis nur bei echter Niederlage (nicht bei Unentschieden)
    const amount = r.winner === 1 ? k.consolation : 0;
    return amount > 0 ? { total: amount, lines: [{ label: 'Trostpreis', amount }] } : none;
  }
  if (r.arena) {
    const base = arenaWinReward(r.arena.arena, c);
    if (r.arena.kind === 'ladder') lines.push({ label: 'Sieg', amount: base });
    else {
      if (r.arena.seriesWon) lines.push({ label: 'Serienbonus', amount: Math.round(base * k.tournamentSeriesFactor) });
      if (r.arena.champion) {
        const p = Math.min(4, Math.max(1, r.arena.prestige ?? 1));
        lines.push({ label: 'Turnierbonus', amount: k.tournamentBonus[p - 1] });
      }
    }
  } else {
    const amount = Math.round(k.casualShare * arenaWinReward(1, c) * k.difficultyFactor[r.difficulty]);
    lines.push({ label: 'Sieg', amount });
  }
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return { total, lines: lines.filter((l) => l.amount > 0) };
}
