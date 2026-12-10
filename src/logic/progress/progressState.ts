// Fortschritt mit Münzen: Guthaben, Kartenlevel, Helden-Status, Musik-Kit und Münz-Statistik.
// Eigener Speicherbereich; der bisherige Spielstand (Deck, Statistik, Einstellungen) und der Arenenmodus bleiben unberührt.
import type { KeyValue } from '../ladder/arenaState';
import { clampLevel, levelOf, upgradeCost, type CardLevels } from './levels';
import { getProgressionConfig, heroDef, type ProgressionConfig } from './progressionConfig';

export const PROGRESS_KEY = 'knochenkrone.progress.v1';
export const DEFAULT_MUSIC_KIT = 'burghalle';
/** So viele belohnte Matches merken wir uns gegen doppelte Vergabe. */
const REWARD_MEMORY = 30;

export interface ProgressData {
  version: 1;
  coins: number;
  levels: CardLevels;
  /** Karten-ids, die zum Helden verbessert wurden */
  heroes: string[];
  musicKit: string;
  stats: { coinsEarned: number };
  /** Kennungen der zuletzt belohnten Matches */
  rewarded: string[];
}

export function defaultProgressData(c: ProgressionConfig = getProgressionConfig()): ProgressData {
  return { version: 1, coins: c.coins.start, levels: {}, heroes: [], musicKit: DEFAULT_MUSIC_KIT, stats: { coinsEarned: 0 }, rewarded: [] };
}

const nonNeg = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : d);

/** Liest gespeicherte Daten robust ein; Unbekanntes wird verworfen, Fehlendes mit Standardwerten gefüllt. */
export function normalizeProgressData(raw: unknown, cardIds: string[] | null = null, c: ProgressionConfig = getProgressionConfig()): ProgressData {
  const d = defaultProgressData(c);
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Partial<ProgressData>;
  const levels: CardLevels = {};
  if (r.levels && typeof r.levels === 'object') {
    for (const [id, l] of Object.entries(r.levels)) {
      if (cardIds && !cardIds.includes(id)) continue;
      if (typeof l === 'number' && Number.isFinite(l) && clampLevel(l, c) > 1) levels[id] = clampLevel(l, c);
    }
  }
  const heroes = Array.isArray(r.heroes) ? [...new Set(r.heroes.filter((h) => typeof h === 'string' && !!heroDef(h, c)))] : [];
  return {
    version: 1,
    coins: nonNeg(r.coins, d.coins),
    levels,
    heroes,
    musicKit: typeof r.musicKit === 'string' && r.musicKit ? r.musicKit : d.musicKit,
    stats: { coinsEarned: nonNeg(r.stats?.coinsEarned, 0) },
    rewarded: Array.isArray(r.rewarded) ? r.rewarded.filter((x) => typeof x === 'string').slice(-REWARD_MEMORY) : [],
  };
}

export type UpgradeCheck = { ok: true; cost: number } | { ok: false; reason: 'max' | 'coins'; cost: number | null; missing: number };
export type HeroCheck = { ok: true; cost: number } | { ok: false; reason: 'noHero' | 'already' | 'level' | 'coins'; cost: number; missing: number };

export class Progression {
  data: ProgressData;

  constructor(
    private kv: KeyValue,
    readonly cardIds: string[] | null = null,
    readonly cfg: ProgressionConfig = getProgressionConfig(),
  ) {
    let raw: unknown = null;
    try {
      const s = kv.getItem(PROGRESS_KEY);
      raw = s ? JSON.parse(s) : null;
    } catch {
      raw = null;
    }
    this.data = normalizeProgressData(raw, cardIds, cfg);
  }

  save(): void {
    try {
      this.kv.setItem(PROGRESS_KEY, JSON.stringify(this.data));
    } catch {
      // Speicher nicht verfügbar
    }
  }

  get coins(): number {
    return this.data.coins;
  }

  level(cardId: string): number {
    return levelOf(this.data.levels, cardId);
  }

  /** Kopie aller Level (für das Match). */
  levels(): CardLevels {
    return { ...this.data.levels };
  }

  isHero(cardId: string): boolean {
    return this.data.heroes.includes(cardId);
  }

  checkUpgrade(cardId: string): UpgradeCheck {
    const cost = upgradeCost(cardId, this.level(cardId), this.cfg);
    if (cost === null) return { ok: false, reason: 'max', cost: null, missing: 0 };
    if (this.data.coins < cost) return { ok: false, reason: 'coins', cost, missing: cost - this.data.coins };
    return { ok: true, cost };
  }

  /** Karte um ein Level verbessern (zieht die Kosten ab). Keine Rückerstattung. */
  upgrade(cardId: string): boolean {
    const chk = this.checkUpgrade(cardId);
    if (!chk.ok) return false;
    this.data.coins -= chk.cost;
    this.data.levels[cardId] = this.level(cardId) + 1;
    this.save();
    return true;
  }

  checkHero(cardId: string): HeroCheck {
    const h = this.cfg.heroes;
    if (!heroDef(cardId, this.cfg)) return { ok: false, reason: 'noHero', cost: h.cost, missing: 0 };
    if (this.isHero(cardId)) return { ok: false, reason: 'already', cost: h.cost, missing: 0 };
    if (this.level(cardId) < h.minLevel) return { ok: false, reason: 'level', cost: h.cost, missing: 0 };
    if (this.data.coins < h.cost) return { ok: false, reason: 'coins', cost: h.cost, missing: h.cost - this.data.coins };
    return { ok: true, cost: h.cost };
  }

  /** Einmalige, dauerhafte Verbesserung zum Helden. */
  unlockHero(cardId: string): boolean {
    const chk = this.checkHero(cardId);
    if (!chk.ok) return false;
    this.data.coins -= chk.cost;
    this.data.heroes.push(cardId);
    this.save();
    return true;
  }

  /**
   * Münzen für ein Match gutschreiben – genau einmal pro Match-Kennung.
   * Gibt den gutgeschriebenen Betrag zurück (0, wenn dieses Match schon belohnt wurde).
   */
  award(matchToken: string, amount: number): number {
    if (this.data.rewarded.includes(matchToken)) return 0;
    this.data.rewarded.push(matchToken);
    if (this.data.rewarded.length > REWARD_MEMORY) this.data.rewarded.splice(0, this.data.rewarded.length - REWARD_MEMORY);
    const a = Math.max(0, Math.floor(amount));
    this.data.coins += a;
    this.data.stats.coinsEarned += a;
    this.save();
    return a;
  }

  setMusicKit(id: string): void {
    this.data.musicKit = id;
    this.save();
  }

  /** "Münzen und Kartenlevel zurücksetzen": nur Münzen, Level und Helden-Status. */
  resetEconomy(): void {
    const d = defaultProgressData(this.cfg);
    this.data.coins = d.coins;
    this.data.levels = {};
    this.data.heroes = [];
    this.save();
  }

  maxLevelCount(): number {
    return Object.values(this.data.levels).filter((l) => l >= this.cfg.levels.max).length;
  }

  heroCount(): number {
    return this.data.heroes.length;
  }
}
