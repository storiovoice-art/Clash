// ELO-Rechnung und Arenen. Reine Logik ohne Darstellung.
import { getArenaConfig, type EloConfig } from './arenaConfig';

/** Erwartungswert E = 1 / (1 + 10^((Gegner − eigene) / scale)). */
export function expectedScore(own: number, opp: number, scale = getArenaConfig().elo.scale): number {
  return 1 / (1 + Math.pow(10, (opp - own) / scale));
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Gewinn bei einem Sieg: round(winK × (1 − E)), begrenzt auf winMin..winMax. */
export function eloGain(own: number, opp: number, c: EloConfig = getArenaConfig().elo): number {
  return clamp(Math.round(c.winK * (1 - expectedScore(own, opp, c.scale))), c.winMin, c.winMax);
}

/** Verlust bei einer Niederlage: round(lossK × E), begrenzt auf lossMin..lossMax (positiv). */
export function eloLoss(own: number, opp: number, c: EloConfig = getArenaConfig().elo): number {
  return clamp(Math.round(c.lossK * expectedScore(own, opp, c.scale)), c.lossMin, c.lossMax);
}

/** Änderung für den Spieler (positiv bei Sieg, negativ bei Niederlage) – ohne Untergrenze. */
export function eloDelta(own: number, opp: number, won: boolean, c: EloConfig = getArenaConfig().elo): number {
  return won ? eloGain(own, opp, c) : -eloLoss(own, opp, c);
}

/** Wendet eine Änderung an und hält die Untergrenze ein. Liefert neue ELO und tatsächliche Änderung. */
export function applyElo(elo: number, delta: number, c: EloConfig = getArenaConfig().elo): { elo: number; delta: number } {
  const next = Math.max(c.floor, Math.round(elo + delta));
  return { elo: next, delta: next - elo };
}

/** Ergebnis eines Matches / einer Serie für beide Seiten (Gegner spiegelbildlich, ebenfalls nie unter 0). */
export function rateResult(playerElo: number, oppElo: number, playerWon: boolean, c: EloConfig = getArenaConfig().elo) {
  const d = eloDelta(playerElo, oppElo, playerWon, c);
  const p = applyElo(playerElo, d, c);
  const o = applyElo(oppElo, -d, c);
  return { player: p, opponent: o, raw: d };
}

// ---------------------------------------------------------------- Arenen

/** Arena-Nummer (1-basiert) zu einer ELO. Die letzte Arena hat kein Ende nach oben. */
export function arenaOf(elo: number): number {
  const c = getArenaConfig();
  return clamp(Math.floor(Math.max(0, elo) / c.arenaSize) + 1, 1, c.arenas.length);
}

export function arenaName(n: number): string {
  const c = getArenaConfig();
  return c.arenas[clamp(n, 1, c.arenas.length) - 1].name;
}

/** Untere ELO-Grenze einer Arena. */
export function arenaMinElo(n: number): number {
  return (n - 1) * getArenaConfig().arenaSize;
}

/** Fortschritt innerhalb der Arena: (ELO seit Arenabeginn, Spanne). Letzte Arena: Spanne = arenaSize, Wert gedeckelt. */
export function arenaProgress(elo: number): { value: number; span: number; ratio: number; last: boolean } {
  const c = getArenaConfig();
  const n = arenaOf(elo);
  const last = n === c.arenas.length;
  const value = Math.max(0, elo - arenaMinElo(n));
  const span = c.arenaSize;
  return { value, span, ratio: Math.min(1, value / span), last };
}

export type ArenaChange = { kind: 'up' | 'down'; arena: number; name: string } | null;

/** Auf- oder Abstieg zwischen zwei ELO-Werten. */
export function arenaChange(before: number, after: number): ArenaChange {
  const a = arenaOf(before);
  const b = arenaOf(after);
  if (a === b) return null;
  return { kind: b > a ? 'up' : 'down', arena: b, name: arenaName(b) };
}

/** Meldung für den Ergebnisbildschirm. */
export function arenaChangeText(ch: ArenaChange): string {
  if (!ch) return '';
  return ch.kind === 'up' ? `Aufstieg in Arena ${ch.arena}: ${ch.name}!` : `Abstieg in Arena ${ch.arena}`;
}
