// Das Match: Zustand und Simulation. Komplett unabhängig von der Darstellung.
import { Arena, dist, placementOf } from './arena';
import {
  attackRate,
  canTarget,
  dealDamage,
  defaultStructureTarget,
  edgeDistance,
  effectiveDamage,
  effectiveSpeed,
  findNearestTarget,
  inAttackRange,
  isHittable,
  isStructure,
  isTargetable,
  splashVictims,
  statusDefaults,
  type Entity,
  type EntityKind,
  type Projectile,
  type TowerRole,
} from './combat';
import { getConfig } from './config';
import { DeckCycle, randomDeckWithRules } from './deck';
import { ManaPool, manaMultiplier, type MatchPhase } from './mana';
import { Rng } from './rng';
import { WaveDirector } from './survival';
import { levelFactors, levelOf, scaledSpell, type CardLevels } from './progress/levels';
import { getProgressionConfig, heroDef, type AbilityId } from './progress/progressionConfig';
import { dropFlightTime, dropSpawnDelay } from './dropFlight';
import { abilityBlock, executeAbility, type AbilityBlock } from './heroAbility';
import type { CardDef, GameConfig, ModeDef, ModeId, PoisonDef, SpellDef, SpellEffect, TargetType, Team, UnitDef, Vec } from './types';

export interface MatchOptions {
  mode: ModeId;
  playerDeck: string[];
  botDeck?: string[];
  seed?: number;
  config?: GameConfig;
  /** Kartenlevel je Team (fehlend = Level 1 für alle Karten) */
  levels?: [CardLevels | null, CardLevels | null];
  /** Überlebens-Wellen mit steigendem Kartenlevel */
  waveLevels?: boolean;
  /** Heldenkarten je Team (Karten-ids, die als Held mit Fähigkeit kommen) */
  heroes?: [string[] | null, string[] | null];
}

export type MatchEvent =
  | { type: 'hit'; id: number; x: number; y: number; amount: number }
  | { type: 'death'; id: number; defId: string; team: Team; kind: EntityKind; x: number; y: number; flying: boolean }
  | { type: 'spawn'; id: number; defId: string; team: Team }
  | { type: 'attack'; id: number; targetId: number; melee: boolean }
  | { type: 'spellCast'; team: Team; cardId: string; x: number; y: number; radius: number; delay: number }
  | { type: 'spellHit'; team: Team; cardId: string; x: number; y: number; radius: number; effect: SpellEffect; duration: number }
  | { type: 'drop'; team: Team; cardId: string; x: number; y: number; fromX: number; fromY: number; delay: number; spawnDelay: number; at: number }
  /** Einheiten springen aus dem geplatzten Fass */
  | { type: 'dropSpawn'; team: Team; cardId: string; x: number; y: number; ids: number[] }
  | { type: 'dropLand'; team: Team; cardId: string; x: number; y: number }
  /** Geschoss mit Flächenschaden schlägt auf (nur für Klang und Anzeige) */
  | { type: 'impact'; team: Team; defId: string; x: number; y: number; radius: number }
  /** Absturz (Heißluftballon): Aufprall mit Flächenschaden am Boden */
  | { type: 'crash'; team: Team; defId: string; x: number; y: number; radius: number }
  | { type: 'reveal'; id: number }
  | { type: 'emerge'; id: number; x: number; y: number }
  | { type: 'clone'; id: number; sourceId: number }
  | { type: 'towerDestroyed'; team: Team; role: TowerRole; x: number; y: number }
  /** team darf ab jetzt auf der Bahnhälfte lane der Gegnerseite platzieren */
  | { type: 'zoneUnlocked'; team: Team; lane: 0 | 1 }
  | { type: 'ability'; team: Team; id: number; ability: AbilityId; x: number; y: number; radius: number }
  | { type: 'cardPlayed'; team: Team; cardId: string; cost: number; x: number; y: number }
  | { type: 'overtime' }
  | { type: 'waveStart'; wave: number }
  | { type: 'matchEnd' };

export type EndReason = 'throne' | 'crowns' | 'overtime' | 'towerHp' | 'draw' | 'surrender' | 'survival' | 'practice';

export interface MatchResult {
  winner: Team | null; // null = Unentschieden
  reason: EndReason;
  crowns: [number, number];
  duration: number;
  towerHp: [number, number];
  wavesSurvived?: number;
  /** Der Spieler hat aufgegeben bzw. beendet (keine Münzen) */
  surrendered?: boolean;
}

export interface PlayerState {
  mana: ManaPool;
  deck: DeckCycle;
  deckList: string[];
  crowns: number;
}

export interface SpawnOptions {
  deployDelay?: number;
  hpScale?: number;
  dmgScale?: number;
  waveId?: number;
  /** Ausgespielt: Einheiten mit burrowTime tauchen erst ab (Gräber). */
  burrow?: boolean;
  /** Kartenlevel (Leben und Schaden), Standard 1 */
  level?: number;
  /** Karte, aus der die Einheit stammt */
  cardId?: string | null;
}

export type PlayResult = { ok: true } | { ok: false; reason: 'mana' | 'placement' | 'index' | 'ended' | 'limit' };

interface PendingSpell {
  team: Team;
  card: CardDef;
  x: number;
  y: number;
  timer: number;
  /** Fass: bereits geplatzt, timer läuft bis zum Erscheinen der Einheiten */
  landed?: boolean;
  /** Kartenlevel beim Ausspielen */
  level: number;
}

/** Fallende Einheit (Heißluftballon), die beim Aufprall Flächenschaden macht. */
interface PendingCrash {
  team: Team;
  defId: string;
  x: number;
  y: number;
  timer: number;
  damage: number;
  radius: number;
  towerDamageFactor: number;
}

/** Wirkzone eines Zaubers mit Dauer (Wuttrank). */
export interface SpellZone {
  team: Team;
  cardId: string;
  x: number;
  y: number;
  radius: number;
  timer: number;
  spell: SpellDef;
}

/** Linger-Zeit des Wut-Buffs nach Verlassen der Zone. */
const RAGE_LINGER = 0.4;
/** Abstand zwischen Gift-Treffern (s). */
const POISON_TICK = 0.5;

export class Match {
  readonly config: GameConfig;
  readonly arena: Arena;
  readonly mode: ModeId;
  readonly modeDef: ModeDef;
  readonly rng: Rng;
  time = 0;
  phase: MatchPhase = 'regular';
  entities: Entity[] = [];
  projectiles: Projectile[] = [];
  pendingSpells: PendingSpell[] = [];
  pendingDrops: PendingSpell[] = [];
  pendingCrashes: PendingCrash[] = [];
  zones: SpellZone[] = [];
  events: MatchEvent[] = [];
  players: [PlayerState, PlayerState];
  result: MatchResult | null = null;
  waves: WaveDirector | null = null;
  /** Kartenlevel je Team */
  readonly levels: [CardLevels, CardLevels];
  readonly waveLevels: boolean;
  /** Freigeschaltete Bahnhälften der Gegnerseite je Team (erweiterte Platzierungszone) */
  readonly zoneLanes: [[boolean, boolean], [boolean, boolean]] = [
    [false, false],
    [false, false],
  ];
  /** Heldenkarten je Team */
  readonly heroCards: [Set<string>, Set<string>];
  private heroOrder = 0;
  private nextId = 1;

  constructor(opts: MatchOptions) {
    this.config = opts.config ?? getConfig();
    const b = this.config.balance;
    this.arena = new Arena(b);
    this.mode = opts.mode;
    this.modeDef = b.modes[opts.mode];
    this.rng = new Rng(opts.seed ?? (Date.now() & 0xffffffff));
    this.levels = [{ ...(opts.levels?.[0] ?? {}) }, { ...(opts.levels?.[1] ?? {}) }];
    this.waveLevels = !!opts.waveLevels;
    this.heroCards = [new Set(opts.heroes?.[0] ?? []), new Set(opts.heroes?.[1] ?? [])];
    let pDeck = opts.playerDeck;
    let eDeck = opts.botDeck ?? this.rng.pick(b.botDecks);
    if (this.modeDef.randomDecks) {
      const r = (): string[] => randomDeckWithRules(this.config.cards, b.match.deckSize, this.rng, b.match.randomDeckMinTroops, b.match.randomDeckMaxSpells);
      pDeck = r();
      eDeck = r();
    }
    const mk = (deck: string[]): PlayerState => ({
      mana: new ManaPool(b.mana.max, b.mana.start),
      deck: new DeckCycle(deck, b.match.handSize, this.rng),
      deckList: [...deck],
      crowns: 0,
    });
    this.players = [mk(pDeck), mk(eDeck)];
    this.createTowers(0);
    if (this.mode !== 'survival') this.createTowers(1);
    if (this.mode === 'survival') this.waves = new WaveDirector(this, b.survival);
  }

  // ---------- Aufbau ----------

  private createTowers(team: Team): void {
    const t = this.config.balance.towers;
    for (const pos of t.guard.positions) {
      const p = this.arena.toLocal(pos, team);
      this.addTower(team, 'guard', p, t.guard);
    }
    const tp = this.arena.toLocal(t.throne.position, team);
    this.addTower(team, 'throne', tp, t.throne);
  }

  private addTower(team: Team, role: TowerRole, p: Vec, d: { hp: number; damage: number; attackSpeed: number; range: number; radius: number; projectileSpeed: number }): void {
    const throneNeedsActivation = role === 'throne' && this.config.balance.towers.throne.activatesWhenDamaged;
    this.entities.push({
      id: this.nextId++,
      team,
      kind: 'tower',
      defId: role,
      x: p.x,
      y: p.y,
      radius: d.radius,
      hp: d.hp,
      maxHp: d.hp,
      damage: d.damage,
      attackSpeed: d.attackSpeed,
      range: d.range,
      speed: 0,
      targets: 'all',
      flying: false,
      splashRadius: 0,
      projectileSpeed: d.projectileSpeed,
      sightRange: d.range,
      mass: 1e6,
      alive: true,
      cooldown: 0,
      targetId: null,
      defaultTarget: false,
      retargetTimer: 0,
      deployTimer: 0,
      attacking: false,
      lane: this.arena.laneOf(p.x),
      towerRole: role,
      active: !throneNeedsActivation,
      lifetime: Infinity,
      decayPerSecond: 0,
      facing: 1,
      lastHitAt: -10,
      level: 1,
      cardId: null,
      ...statusDefaults(team),
    });
  }

  /** Erzeugt eine Einheit oder ein Gebäude. Gibt null zurück, wenn das Einheitenlimit erreicht ist. */
  spawnUnit(team: Team, unitId: string, x: number, y: number, opts: SpawnOptions = {}): Entity | null {
    if (this.unitCount() >= this.config.balance.match.maxUnits) return null;
    const def: UnitDef = this.config.units[unitId];
    if (!def) throw new Error(`Unbekannte Einheit ${unitId}`);
    const hpScale = opts.hpScale ?? 1;
    const dmgScale = opts.dmgScale ?? 1;
    const level = opts.level ?? 1;
    // Kartenlevel: linear auf den Basiswert, intern ohne Runden (Level 1 = unverändert)
    const lf = levelFactors(level);
    const hp = Math.round(def.hp * hpScale) * lf.hp;
    const isBuilding = !!def.building;
    const p = { x: x, y: y };
    this.arena.constrain(p, def.radius, def.flying);
    const e: Entity = {
      id: this.nextId++,
      team,
      kind: isBuilding ? 'building' : 'unit',
      defId: unitId,
      x: p.x,
      y: p.y,
      radius: def.radius,
      hp,
      maxHp: hp,
      damage: Math.round(def.damage * dmgScale) * lf.damage,
      attackSpeed: def.attackSpeed,
      range: def.range,
      speed: def.speed,
      targets: def.targets,
      flying: def.flying,
      splashRadius: def.splashRadius,
      projectileSpeed: def.projectileSpeed,
      sightRange: isBuilding ? def.range : def.sightRange,
      mass: def.mass,
      alive: true,
      cooldown: 0,
      targetId: null,
      defaultTarget: false,
      retargetTimer: 0,
      deployTimer: opts.deployDelay ?? this.config.balance.match.deployDelay,
      attacking: false,
      lane: this.arena.laneOf(p.x),
      active: true,
      lifetime: isBuilding && def.lifetime ? def.lifetime : Infinity,
      decayPerSecond: isBuilding && def.lifetime ? hp / def.lifetime : 0,
      deathSpawn: def.deathSpawn ?? null,
      deathDamage: def.deathDamage ? { ...def.deathDamage, damage: Math.round(def.deathDamage.damage * dmgScale) * lf.damage } : null,
      waveId: opts.waveId,
      hpScale,
      dmgScale,
      facing: team === 0 ? 1 : -1,
      lastHitAt: -10,
      level,
      cardId: opts.cardId ?? null,
      ...statusDefaults(team),
    };
    e.invisible = !!def.invisibleUntilTowerAttack;
    e.poison = def.poison ? (level > 1 ? { ...def.poison, dps: def.poison.dps * lf.damage } : def.poison) : null;
    e.charge = def.charge ?? null;
    if (opts.burrow && def.burrowTime && def.burrowTime > 0) {
      // Gräber: taucht beim eigenen Thronturm ab und kommt an der Zielstelle heraus
      e.burrowTimer = def.burrowTime;
      e.deployTimer = Math.max(e.deployTimer, def.burrowTime);
      const throne = this.entities.find((t) => t.kind === 'tower' && t.team === team && t.towerRole === 'throne');
      e.burrowFrom = throne ? { x: throne.x, y: throne.y } : this.arena.toLocal({ x: this.arena.width / 2, y: this.arena.height - 2 }, team);
    }
    this.entities.push(e);
    this.events.push({ type: 'spawn', id: e.id, defId: unitId, team });
    return e;
  }

  // ---------- Abfragen ----------

  unitCount(): number {
    let n = 0;
    for (const e of this.entities) if (e.alive && e.kind !== 'tower') n++;
    return n;
  }

  get(id: number | null): Entity | undefined {
    if (id === null) return undefined;
    for (const e of this.entities) if (e.id === id) return e;
    return undefined;
  }

  towers(team: Team): Entity[] {
    return this.entities.filter((e) => e.kind === 'tower' && e.team === team);
  }

  towerHp(team: Team): number {
    let s = 0;
    for (const e of this.entities) if (e.kind === 'tower' && e.team === team && e.alive) s += e.hp;
    return s;
  }

  get duration(): number {
    return this.config.balance.match.durationSeconds;
  }

  /** Verbleibende Zeit der aktuellen Phase (Infinity ohne Zeitlimit). */
  get timeRemaining(): number {
    if (!this.modeDef.timed) return Infinity;
    const m = this.config.balance.match;
    if (this.phase === 'overtime') return Math.max(0, m.durationSeconds + m.overtimeSeconds - this.time);
    return Math.max(0, m.durationSeconds - this.time);
  }

  get currentManaMultiplier(): number {
    return manaMultiplier(this.config.balance, this.phase, this.timeRemaining, this.modeDef.manaMultiplier, this.modeDef.timed);
  }

  card(id: string): CardDef {
    return this.config.cardById[id];
  }

  /** Kartenlevel einer Karte für ein Team. */
  cardLevel(team: Team, cardId: string): number {
    return levelOf(this.levels[team], cardId);
  }

  canPlay(team: Team, handIndex: number, x: number, y: number): PlayResult {
    if (this.result) return { ok: false, reason: 'ended' };
    const p = this.players[team];
    if (handIndex < 0 || handIndex >= p.deck.hand.length) return { ok: false, reason: 'index' };
    const card = this.card(p.deck.hand[handIndex]);
    if (!p.mana.canAfford(card.cost)) return { ok: false, reason: 'mana' };
    if (!this.isValidPlacement(team, card, x, y)) return { ok: false, reason: 'placement' };
    if (card.type !== 'spell' && this.unitCount() >= this.config.balance.match.maxUnits) return { ok: false, reason: 'limit' };
    return { ok: true };
  }

  /** Platzierungsregel der Karte inklusive Türmen (Koboldfass/Gräber nicht auf Türmen) und erweiterter Zone. */
  isValidPlacement(team: Team, card: CardDef, x: number, y: number): boolean {
    if (!this.arena.isValidPlacement(team, card, x, y)) return this.inPlacementZone(team, card, x, y);
    if (placementOf(card) === 'anywhere') {
      for (const t of this.entities) {
        if (t.kind !== 'tower' || !t.alive) continue;
        if (Math.hypot(t.x - x, t.y - y) < t.radius + 0.35) return false;
      }
    }
    return true;
  }

  /** Gilt die erweiterte Platzierungszone in diesem Match (beide Seiten haben Türme)? */
  get zonesEnabled(): boolean {
    const z = this.config.balance.placementZone;
    return !!z?.enabled && this.mode !== 'survival' && this.towers(0).length > 0 && this.towers(1).length > 0;
  }

  /** Darf diese Karte (Einheit/Gebäude mit Regel 'own') in eine freigeschaltete Zone? */
  zoneAllowsCard(card: CardDef): boolean {
    if (placementOf(card) !== 'own') return false;
    return card.type !== 'building' || this.config.balance.placementZone.buildingsAllowed;
  }

  /** Rechtecke der freigeschalteten Zonen von team (globale Koordinaten). */
  zoneRects(team: Team): { lane: 0 | 1; x0: number; x1: number; y0: number; y1: number }[] {
    if (!this.zonesEnabled) return [];
    const out: { lane: 0 | 1; x0: number; x1: number; y0: number; y1: number }[] = [];
    for (const lane of [0, 1] as const) if (this.zoneLanes[team][lane]) out.push({ lane, ...this.zoneRect(team, lane) });
    return out;
  }

  /** Geometrie einer Zone: Bahnhälfte der Gegnerseite vom Fluss bis depthFromRiver tief. */
  zoneRect(team: Team, lane: 0 | 1): { x0: number; x1: number; y0: number; y1: number } {
    const a = this.arena;
    const m = a.margin;
    const depth = this.config.balance.placementZone.depthFromRiver;
    const x0 = lane === 0 ? m : a.width / 2;
    const x1 = lane === 0 ? a.width / 2 : a.width - m;
    // lokal (eigene Seite unten): Zone liegt oberhalb des Flusses
    const ly0 = a.riverTop - depth;
    const ly1 = a.riverTop - m;
    if (team === 0) return { x0, x1, y0: ly0, y1: ly1 };
    return { x0, x1, y0: a.mirrorY(ly1), y1: a.mirrorY(ly0) };
  }

  /** Mittelpunkt des gegnerischen Thronturms (für den Sperrbereich). */
  private enemyThronePos(team: Team): Vec {
    const p = this.config.balance.towers.throne.position;
    // Thron von Team 1 liegt gespiegelt oben
    return team === 0 ? { x: p.x, y: this.arena.mirrorY(p.y) } : { x: p.x, y: p.y };
  }

  /** Liegt der Punkt in einer freigeschalteten Zone von team (inklusive Sperrbereichen)? */
  inPlacementZone(team: Team, card: CardDef, x: number, y: number): boolean {
    if (!this.zoneAllowsCard(card)) return false;
    const rects = this.zoneRects(team);
    if (!rects.some((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1)) return false;
    if (this.arena.inRiver(x, y)) return false;
    const th = this.enemyThronePos(team);
    if (Math.hypot(th.x - x, th.y - y) < this.config.balance.placementZone.throneKeepOut) return false;
    for (const t of this.entities) {
      if (t.kind !== 'tower' || !t.alive) continue;
      if (Math.hypot(t.x - x, t.y - y) < t.radius + 0.35) return false;
    }
    return true;
  }

  /** Klemmt eine Wunschposition auf eine gültige Stelle (für Bot und Wellen). */
  clampPlacement(team: Team, card: CardDef, p: Vec): Vec {
    const q = this.arena.clampPlacement(team, card, p);
    const rule = placementOf(card);
    if (rule === 'own') {
      // Freigeschaltete Zone: die nächstgelegene gültige Stelle in eigener Hälfte oder Zone wählen
      let best = q;
      let bestD = Math.hypot(q.x - p.x, q.y - p.y);
      if (bestD > 1e-6 && this.zoneAllowsCard(card)) {
        for (const r of this.zoneRects(team)) {
          const z = this.clampIntoZone(team, r, p);
          if (!z || !this.inPlacementZone(team, card, z.x, z.y)) continue;
          const d = Math.hypot(z.x - p.x, z.y - p.y);
          if (d < bestD) {
            best = z;
            bestD = d;
          }
        }
      }
      return best;
    }
    if (rule !== 'anywhere') return q;
    for (const t of this.entities) {
      if (t.kind !== 'tower' || !t.alive) continue;
      const dx = q.x - t.x;
      const dy = q.y - t.y;
      const d = Math.hypot(dx, dy);
      const minD = t.radius + 0.45;
      if (d < minD) {
        const nx = d > 1e-3 ? dx / d : 0;
        const ny = d > 1e-3 ? dy / d : team === 0 ? 1 : -1;
        q.x = t.x + nx * minD;
        q.y = t.y + ny * minD;
      }
    }
    return this.arena.clampPlacement(team, card, q);
  }

  /** Punkt ins Zonen-Rechteck klemmen und aus Thron- und Turmbereich schieben. */
  private clampIntoZone(team: Team, r: { x0: number; x1: number; y0: number; y1: number }, p: Vec): Vec | null {
    const cl = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    const q = { x: cl(p.x, r.x0, r.x1), y: cl(p.y, r.y0, r.y1) };
    const keep = this.config.balance.placementZone.throneKeepOut + 0.05;
    const blockers: { x: number; y: number; r: number }[] = [{ ...this.enemyThronePos(team), r: keep }];
    for (const t of this.entities) if (t.kind === 'tower' && t.alive) blockers.push({ x: t.x, y: t.y, r: t.radius + 0.45 });
    for (let pass = 0; pass < 3; pass++) {
      for (const b of blockers) {
        const dx = q.x - b.x;
        const dy = q.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d >= b.r) continue;
        // Richtung Fluss bzw. weg vom Hindernis schieben
        const towardRiver = team === 0 ? 1 : -1;
        const nx = d > 1e-3 ? dx / d : 0;
        const ny = d > 1e-3 ? dy / d : towardRiver;
        q.x = cl(b.x + nx * b.r, r.x0, r.x1);
        q.y = cl(b.y + ny * b.r, r.y0, r.y1);
      }
    }
    return q;
  }

  playCard(team: Team, handIndex: number, x: number, y: number): PlayResult {
    const check = this.canPlay(team, handIndex, x, y);
    if (!check.ok) return check;
    const p = this.players[team];
    const card = this.card(p.deck.hand[handIndex]);
    p.mana.spend(card.cost);
    p.deck.play(handIndex);
    const level = this.cardLevel(team, card.id);
    this.events.push({ type: 'cardPlayed', team, cardId: card.id, cost: card.cost, x, y });
    if (card.type === 'spell' && card.spell) {
      this.pendingSpells.push({ team, card, x, y, timer: card.spell.delay, level });
      this.events.push({ type: 'spellCast', team, cardId: card.id, x, y, radius: card.spell.radius, delay: card.spell.delay });
    } else if (card.drop && card.drop > 0) {
      // Fass fliegt vom eigenen Thronturm im Bogen zur Zielstelle
      const throne = this.entities.find((t) => t.kind === 'tower' && t.team === team && t.towerRole === 'throne');
      const from = throne ? { x: throne.x, y: throne.y } : this.arena.toLocal({ x: this.arena.width / 2, y: this.arena.height - 2 }, team);
      const flight = dropFlightTime(card, from, { x, y });
      this.pendingDrops.push({ team, card, x, y, timer: flight, level });
      this.events.push({ type: 'drop', team, cardId: card.id, x, y, fromX: from.x, fromY: from.y, delay: flight, spawnDelay: dropSpawnDelay(card), at: this.time });
    } else {
      const spawned = this.spawnFormation(team, card.unit!, card.count ?? 1, x, y, { burrow: true, level, cardId: card.id });
      const hd = this.heroCards[team].has(card.id) ? heroDef(card.id) : null;
      if (hd && spawned[0]) {
        // Jede platzierte Heldenkarte bringt ihre eigene Fähigkeit mit (erst nach der Aufwärmzeit bereit)
        const warm = getProgressionConfig().heroes.warmup;
        spawned[0].hero = { cardId: card.id, ability: hd.ability, cooldown: warm, maxCooldown: warm, order: this.heroOrder++ };
      }
    }
    return { ok: true };
  }

  /** Heldenfähigkeit einer eigenen Einheit auslösen. Kostet kein Mana und keine Karte. */
  useAbility(team: Team, entityId: number): { ok: true } | { ok: false; reason: AbilityBlock | 'team' | 'ended' } {
    if (this.result) return { ok: false, reason: 'ended' };
    const e = this.get(entityId);
    if (e && e.team !== team) return { ok: false, reason: 'team' };
    const block = abilityBlock(e);
    if (block !== 'none') return { ok: false, reason: block };
    const hero = e!.hero!;
    const def = heroDef(hero.cardId)!;
    hero.cooldown = def.cooldown;
    hero.maxCooldown = def.cooldown;
    const radius = executeAbility(this, e!, def);
    this.events.push({ type: 'ability', team, id: e!.id, ability: def.ability, x: e!.x, y: e!.y, radius });
    return { ok: true };
  }

  /** Lebende Helden eines Teams in Platzierungsreihenfolge. */
  heroes(team: Team): Entity[] {
    return this.entities.filter((e) => e.alive && e.team === team && e.hero).sort((a, b) => a.hero!.order - b.hero!.order);
  }

  spawnFormation(team: Team, unitId: string, count: number, x: number, y: number, opts: SpawnOptions = {}): Entity[] {
    const def = this.config.units[unitId];
    const out: Entity[] = [];
    const spacing = def.radius * 2.3;
    if (count === 1) {
      const e = this.spawnUnit(team, unitId, x, y, opts);
      if (e) out.push(e);
      return out;
    }
    const cols = Math.ceil(Math.sqrt(count));
    const rows = Math.ceil(count / cols);
    for (let i = 0; i < count; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const ox = (c - (cols - 1) / 2) * spacing;
      const oy = (r - (rows - 1) / 2) * spacing;
      const e = this.spawnUnit(team, unitId, x + ox, y + oy, opts);
      if (e) out.push(e);
    }
    return out;
  }

  // ---------- Simulation ----------

  step(dt: number): void {
    if (this.result || dt <= 0) return;
    this.time += dt;
    const b = this.config.balance;
    const mult = this.currentManaMultiplier;
    for (const p of this.players) p.mana.regen(dt, b.mana.regenPerSecond, mult);

    if (this.waves) this.waves.update(dt);
    this.updateZones(dt);

    // Kopie, weil während des Updates Einheiten entstehen können (Todes-Spawns).
    const list = this.entities.slice();
    for (const e of list) {
      if (!e.alive) continue;
      this.updateEntity(e, dt);
      if (this.result) break;
    }
    if (!this.result) this.updateProjectiles(dt);
    if (!this.result) this.updateSpells(dt);
    if (!this.result) this.updateDrops(dt);
    if (!this.result) this.updateCrashes(dt);
    this.separate();
    this.entities = this.entities.filter((e) => e.alive || e.kind === 'tower');
    this.projectiles = this.projectiles.filter((p) => p.alive);
    if (!this.result) this.checkTime();
  }

  private updateEntity(e: Entity, dt: number): void {
    // Heldenfähigkeit lädt ab der Platzierung (auch während Einfrieren oder Betäubung)
    if (e.hero && e.hero.cooldown > 0) e.hero.cooldown = Math.max(0, e.hero.cooldown - dt);
    if (e.burrowTimer > 0) {
      e.burrowTimer -= dt;
      if (e.burrowTimer <= 0) {
        e.burrowTimer = 0;
        this.events.push({ type: 'emerge', id: e.id, x: e.x, y: e.y });
      }
    }
    if (e.deployTimer > 0) {
      e.deployTimer -= dt;
      return;
    }
    // Zustände ablaufen lassen
    if (e.rage > 0) e.rage = Math.max(0, e.rage - dt);
    if (e.shield > 0) e.shield = Math.max(0, e.shield - dt);
    if (e.frenzy > 0) e.frenzy = Math.max(0, e.frenzy - dt);
    if (e.slowTime > 0) e.slowTime = Math.max(0, e.slowTime - dt);
    if (e.tauntTime > 0) {
      e.tauntTime = Math.max(0, e.tauntTime - dt);
      if (e.tauntTime <= 0) e.tauntId = null;
    }
    if (e.poisonTime > 0) {
      e.poisonTime -= dt;
      e.poisonTick -= dt;
      if (e.poisonTick <= 0) {
        e.poisonTick += POISON_TICK;
        this.damageEntity(e, Math.round(e.poisonDps * POISON_TICK), e.poisonTeam);
        if (!e.alive || this.result) return;
      }
      if (e.poisonTime <= 0) e.poisonTime = 0;
    }

    if (e.kind === 'building' && e.decayPerSecond > 0) {
      e.lifetime -= dt;
      if (dealDamage(e, e.decayPerSecond * dt)) {
        this.kill(e, (1 - e.team) as Team);
        return;
      }
    }

    if (e.frozen > 0) {
      // Eingefroren: keine Bewegung, kein Angriff, Abklingzeit steht
      e.frozen = Math.max(0, e.frozen - dt);
      return;
    }
    if (e.stun > 0) {
      // Betäubt (Erdbeben): wie eingefroren
      e.stun = Math.max(0, e.stun - dt);
      return;
    }
    if (e.cooldown > 0) e.cooldown = Math.max(0, e.cooldown - dt * attackRate(e));

    if (e.kind === 'tower' || e.kind === 'building') {
      if (!e.active) return;
      const taunter = this.tauntTarget(e);
      let t = taunter && inAttackRange(e, taunter) ? taunter : this.get(e.targetId);
      if (!t || !isTargetable(t) || !canTarget(e.targets, t) || !inAttackRange(e, t)) {
        t = findNearestTarget(e, this.entities, e.range) ?? undefined;
        e.targetId = t ? t.id : null;
      }
      if (t) this.tryAttack(e, t);
      else e.attacking = false;
      return;
    }

    // Einheit
    const m = this.config.balance.match;
    e.retargetTimer -= dt;
    let target = this.get(e.targetId);
    if (target && (!isTargetable(target) || !canTarget(e.targets, target))) target = undefined;
    // Spott (Schildwall): solange er wirkt, ist der Held das Ziel
    const taunter = this.tauntTarget(e);
    if (taunter) {
      target = taunter;
      e.targetId = taunter.id;
      e.defaultTarget = false;
    }
    const locked = target && e.attacking && inAttackRange(e, target);
    if (!taunter && !locked && (!target || e.retargetTimer <= 0)) {
      e.retargetTimer = m.retargetInterval;
      e.lane = this.arena.laneOf(e.x);
      const seen = e.invisible ? this.nearestEnemyTower(e) : findNearestTarget(e, this.entities, e.sightRange);
      if (seen) {
        target = seen;
        e.defaultTarget = false;
      } else {
        target = defaultStructureTarget(e, this.entities, e.lane) ?? undefined;
        e.defaultTarget = true;
      }
      e.targetId = target ? target.id : null;
    }

    if (target) {
      if (inAttackRange(e, target)) {
        this.tryAttack(e, target);
        return;
      }
      e.attacking = false;
      this.moveToward(e, target, dt);
    } else {
      e.attacking = false;
      this.moveToRally(e, dt);
    }
  }

  private tauntTarget(e: Entity): Entity | null {
    if (e.tauntTime <= 0) return null;
    const t = this.get(e.tauntId);
    return t && isTargetable(t) && canTarget(e.targets, t) ? t : null;
  }

  /** Unsichtbarer Geist: geht direkt auf den nächsten gegnerischen Turm zu. */
  private nearestEnemyTower(e: Entity): Entity | null {
    let best: Entity | null = null;
    let bestD = Infinity;
    for (const t of this.entities) {
      if (t.kind !== 'tower' || t.team === e.team || !t.alive) continue;
      const d = Math.hypot(t.x - e.x, t.y - e.y);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  }

  private tryAttack(e: Entity, t: Entity): void {
    if (!e.attacking) {
      e.attacking = true;
      e.cooldown = Math.max(e.cooldown, e.attackSpeed * this.config.balance.match.firstHitDelayFactor);
    }
    if (t.x !== e.x) e.facing = t.x > e.x ? 1 : -1;
    if (e.cooldown > 0) return;
    e.cooldown = e.attackSpeed;
    if (e.invisible && t.kind === 'tower') {
      // Erster Angriff auf einen Turm: Geist wird dauerhaft sichtbar
      e.invisible = false;
      this.events.push({ type: 'reveal', id: e.id });
    }
    const melee = e.projectileSpeed <= 0;
    const damage = effectiveDamage(e);
    // Feuerraserei vergrößert den Flammenbereich
    const splash = e.frenzy > 0 ? e.splashRadius * e.frenzySplash : e.splashRadius;
    this.events.push({ type: 'attack', id: e.id, targetId: t.id, melee });
    if (melee) {
      this.applyHit(e.team, t, damage, splash, e.targets, t.x, t.y, e.poison);
    } else {
      this.projectiles.push({
        id: this.nextId++,
        team: e.team,
        sourceId: e.id,
        targetId: t.id,
        x: e.x,
        y: e.y,
        tx: t.x,
        ty: t.y,
        speed: e.projectileSpeed,
        damage,
        splashRadius: splash,
        targets: e.targets,
        alive: true,
        visual: e.defId,
        poison: e.poison,
      });
    }
  }

  private moveToward(e: Entity, t: Entity, dt: number): void {
    const wp = this.arena.waypoint(e, t, e.flying, e.radius);
    this.moveTo(e, wp, dt);
  }

  private moveToRally(e: Entity, dt: number): void {
    if (e.speed <= 0) return;
    const b = this.arena.bridges[e.lane] ?? this.arena.bridges[0];
    const local = { x: b.x, y: this.arena.riverBottom + 1.5 };
    const rally = this.arena.toLocal(local, e.team);
    if (dist(e, rally) > 0.3) this.moveTo(e, rally, dt);
  }

  private moveTo(e: Entity, wp: Vec, dt: number): void {
    const dx = wp.x - e.x;
    const dy = wp.y - e.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-6) return;
    if (e.charge) e.walkTime += dt;
    const step = Math.min(d, effectiveSpeed(e) * dt);
    e.x += (dx / d) * step;
    e.y += (dy / d) * step;
    if (Math.abs(dx) > 0.05) e.facing = dx > 0 ? 1 : -1;
  }

  private applyHit(team: Team, target: Entity, damage: number, splash: number, targets: TargetType, cx: number, cy: number, poison: PoisonDef | null = null): void {
    if (splash > 0) {
      const victims = splashVictims({ x: cx, y: cy }, splash, team, targets, this.entities);
      if (isHittable(target) && target.team !== team && !victims.includes(target)) victims.push(target);
      for (const v of victims) {
        this.damageEntity(v, damage, team);
        if (poison) this.applyPoison(v, poison, team);
      }
    } else if (isHittable(target)) {
      this.damageEntity(target, damage, team);
      if (poison) this.applyPoison(target, poison, team);
    }
  }

  private applyPoison(v: Entity, p: PoisonDef, byTeam: Team): void {
    if (!v.alive) return;
    if (v.poisonTime <= 0) {
      v.poisonTick = POISON_TICK;
      v.poisonDps = p.dps;
      v.poisonSlow = p.slow;
    } else {
      v.poisonDps = Math.max(v.poisonDps, p.dps);
      v.poisonSlow = Math.min(v.poisonSlow, p.slow);
    }
    v.poisonTime = Math.max(v.poisonTime, p.duration);
    v.poisonTeam = byTeam;
  }

  damageEntity(v: Entity, amount: number, byTeam: Team): void {
    if (!v.alive || this.result) return;
    // Schildwall: nur ein Teil des Schadens kommt an
    if (v.shield > 0) amount *= v.shieldFactor;
    v.lastHitAt = this.time;
    this.events.push({ type: 'hit', id: v.id, x: v.x, y: v.y, amount });
    if (v.towerRole === 'throne') v.active = true;
    if (dealDamage(v, amount)) this.kill(v, byTeam);
  }

  private kill(v: Entity, byTeam: Team): void {
    if (!v.alive) return;
    v.alive = false;
    this.events.push({ type: 'death', id: v.id, defId: v.defId, team: v.team, kind: v.kind, x: v.x, y: v.y, flying: v.flying });
    if (v.kind === 'tower') {
      this.onTowerDestroyed(v, byTeam);
      return;
    }
    if (v.deathDamage) {
      const dd = v.deathDamage;
      this.pendingCrashes.push({ team: v.team, defId: v.defId, x: v.x, y: v.y, timer: dd.delay, damage: dd.damage, radius: dd.radius, towerDamageFactor: dd.towerDamageFactor ?? 1 });
    }
    if (v.deathSpawn) {
      this.spawnFormation(v.team, v.deathSpawn.unit, v.deathSpawn.count, v.x, v.y, {
        deployDelay: 0.3,
        hpScale: v.hpScale,
        dmgScale: v.dmgScale,
        waveId: v.waveId,
        level: v.level,
      });
    }
  }

  private onTowerDestroyed(tower: Entity, byTeam: Team): void {
    const attacker = (1 - tower.team) as Team;
    void byTeam;
    this.players[attacker].crowns++;
    this.events.push({ type: 'towerDestroyed', team: tower.team, role: tower.towerRole!, x: tower.x, y: tower.y });
    if (tower.towerRole === 'guard') {
      for (const t of this.entities) if (t.team === tower.team && t.towerRole === 'throne') t.active = true;
      if (this.zonesEnabled && !this.zoneLanes[attacker][tower.lane]) {
        this.zoneLanes[attacker][tower.lane] = true;
        this.events.push({ type: 'zoneUnlocked', team: attacker, lane: tower.lane });
      }
    }
    if (tower.towerRole === 'throne') {
      // Thronturm gefallen: sofortiger Sieg, alle Türme zählen als zerstört.
      this.players[attacker].crowns = this.towers(tower.team).length;
      if (this.mode === 'survival') return this.end(null, 'survival');
      if (this.mode === 'practice') return this.end(attacker, 'practice');
      return this.end(attacker, 'throne');
    }
    if (this.phase === 'overtime') this.end(attacker, 'overtime');
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      const t = this.get(p.targetId);
      if (t && t.alive) {
        p.tx = t.x;
        p.ty = t.y;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (d <= step + 0.05) {
        p.alive = false;
        p.x = p.tx;
        p.y = p.ty;
        if (p.splashRadius > 0) this.events.push({ type: 'impact', team: p.team, defId: p.visual, x: p.tx, y: p.ty, radius: p.splashRadius });
        if (t && t.alive) this.applyHit(p.team, t, p.damage, p.splashRadius, p.targets, p.tx, p.ty, p.poison);
        else if (p.splashRadius > 0) {
          for (const v of splashVictims({ x: p.tx, y: p.ty }, p.splashRadius, p.team, p.targets, this.entities)) {
            this.damageEntity(v, p.damage, p.team);
            if (p.poison) this.applyPoison(v, p.poison, p.team);
          }
        }
        if (this.result) return;
      } else {
        p.x += (dx / d) * step;
        p.y += (dy / d) * step;
      }
    }
  }

  private updateSpells(dt: number): void {
    for (const s of this.pendingSpells) {
      s.timer -= dt;
      if (s.timer > 0) continue;
      this.castSpell(s.team, s.card, s.x, s.y, s.level);
      if (this.result) break;
    }
    this.pendingSpells = this.pendingSpells.filter((s) => s.timer > 0);
  }

  /** Wirkung eines Zaubers am Zielort. */
  private castSpell(team: Team, card: CardDef, x: number, y: number, level = 1): void {
    const sp = scaledSpell(card.spell!, level);
    const effect = sp.effect ?? 'damage';
    this.events.push({ type: 'spellHit', team, cardId: card.id, x, y, radius: sp.radius, effect, duration: sp.duration ?? 0 });
    if (effect === 'rage') {
      this.zones.push({ team, cardId: card.id, x, y, radius: sp.radius, timer: sp.duration ?? 6, spell: sp });
      this.applyZones(0);
      return;
    }
    if (effect === 'clone') {
      this.cloneUnits(team, x, y, sp);
      return;
    }
    // Schaden (und beim Eistrank Einfrieren) für alle Gegner im Kreis
    for (const v of splashVictims({ x, y }, sp.radius, team, 'all', this.entities)) {
      const amount = v.kind === 'tower' ? Math.round(sp.damage * sp.towerDamageFactor) : sp.damage;
      if (amount > 0) this.damageEntity(v, amount, team);
      if (effect === 'freeze' && v.alive) v.frozen = Math.max(v.frozen, sp.duration ?? 3.5);
      if (this.result) break;
    }
  }

  /** Klonzauber: verdoppelt eigene Einheiten im Kreis (keine Türme, Gebäude oder Kopien). */
  private cloneUnits(team: Team, x: number, y: number, sp: SpellDef): void {
    const factor = sp.cloneHpFactor ?? 0.2;
    const sources = this.entities.filter(
      (e) => e.team === team && e.kind === 'unit' && isHittable(e) && !e.clone && Math.hypot(e.x - x, e.y - y) - e.radius <= sp.radius,
    );
    for (const src of sources) {
      // Kopie daneben, zur Feldmitte hin
      const side = src.x < this.arena.width / 2 ? 1 : -1;
      const c = this.spawnUnit(team, src.defId, src.x + side * src.radius * 2.1, src.y, {
        deployDelay: 0,
        hpScale: src.hpScale,
        dmgScale: src.dmgScale,
        waveId: src.waveId,
        level: src.level,
        cardId: src.cardId,
      });
      if (!c) break; // Einheitenlimit erreicht
      const hp = Math.max(1, Math.round(src.maxHp * factor));
      c.hp = hp;
      c.maxHp = hp;
      c.damage = src.damage;
      c.clone = true;
      c.invisible = src.invisible;
      c.facing = src.facing;
      c.deathSpawn = null;
      this.events.push({ type: 'clone', id: c.id, sourceId: src.id });
    }
  }

  /** Wirkzonen (Wut): eigene Einheiten im Kreis erhalten den Buff. */
  private updateZones(dt: number): void {
    if (!this.zones.length) return;
    for (const z of this.zones) z.timer -= dt;
    this.zones = this.zones.filter((z) => z.timer > 0);
    this.applyZones(dt);
  }

  private applyZones(_dt: number): void {
    for (const z of this.zones) {
      const sp = z.spell;
      for (const e of this.entities) {
        if (e.team !== z.team || e.kind !== 'unit' || !isHittable(e)) continue;
        if (Math.hypot(e.x - z.x, e.y - z.y) - e.radius > z.radius) continue;
        e.rage = Math.max(e.rage, RAGE_LINGER);
        e.rageSpeed = sp.speedMultiplier ?? 1.35;
        e.rageRate = sp.attackRateMultiplier ?? 1.35;
        e.rageDamage = sp.damageMultiplier ?? 1.25;
      }
    }
  }

  /** Abgestürzte Einheiten schlagen auf: Flächenschaden an gegnerischen Bodenzielen (auch Türmen). */
  private updateCrashes(dt: number): void {
    if (!this.pendingCrashes.length) return;
    for (const c of this.pendingCrashes) {
      c.timer -= dt;
      if (c.timer > 0 || this.result) continue;
      this.events.push({ type: 'crash', team: c.team, defId: c.defId, x: c.x, y: c.y, radius: c.radius });
      for (const v of splashVictims({ x: c.x, y: c.y }, c.radius, c.team, 'ground', this.entities)) {
        this.damageEntity(v, v.kind === 'tower' ? Math.round(c.damage * c.towerDamageFactor) : c.damage, c.team);
        if (this.result) break;
      }
    }
    this.pendingCrashes = this.pendingCrashes.filter((c) => c.timer > 0);
  }

  /** Geworfene Fässer landen und setzen ihre Einheiten frei. */
  private updateDrops(dt: number): void {
    if (!this.pendingDrops.length) return;
    const done: PendingSpell[] = [];
    for (const d of this.pendingDrops) {
      d.timer -= dt;
      if (d.timer > 0) continue;
      if (!d.landed) {
        // Fass platzt; die Einheiten springen nach einer kurzen Verzögerung heraus
        this.events.push({ type: 'dropLand', team: d.team, cardId: d.card.id, x: d.x, y: d.y });
        d.landed = true;
        d.timer += dropSpawnDelay(d.card);
        if (d.timer > 0) continue;
      }
      done.push(d);
      const spawned = this.spawnFormation(d.team, d.card.unit!, d.card.count ?? 1, d.x, d.y, { deployDelay: 0.2, level: d.level, cardId: d.card.id });
      this.events.push({ type: 'dropSpawn', team: d.team, cardId: d.card.id, x: d.x, y: d.y, ids: spawned.map((e) => e.id) });
    }
    if (done.length) this.pendingDrops = this.pendingDrops.filter((d) => !done.includes(d));
  }

  /** Einfache Kollisionsauflösung: Einheiten schieben sich auseinander und nicht durch Gebäude. */
  private separate(): void {
    const units: Entity[] = [];
    const statics: Entity[] = [];
    for (const e of this.entities) {
      if (!e.alive || e.burrowTimer > 0) continue;
      if (e.kind === 'unit') units.push(e);
      else statics.push(e);
    }
    for (let i = 0; i < units.length; i++) {
      const a = units[i];
      for (let j = i + 1; j < units.length; j++) {
        const b = units[j];
        if (a.flying !== b.flying) continue;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const minD = (a.radius + b.radius) * 0.9;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD) continue;
        let d = Math.sqrt(d2);
        if (d < 1e-4) {
          dx = ((a.id * 7919) % 13) / 13 - 0.5 || 0.1;
          dy = ((b.id * 104729) % 11) / 11 - 0.5 || 0.1;
          d = Math.hypot(dx, dy);
        }
        const overlap = minD - d;
        const wa = b.mass / (a.mass + b.mass);
        const wb = a.mass / (a.mass + b.mass);
        const nx = dx / d;
        const ny = dy / d;
        // Einheiten im Angriff stehen fest, die anderen weichen aus.
        const fa = a.attacking && !b.attacking ? 0.2 : 1;
        const fb = b.attacking && !a.attacking ? 0.2 : 1;
        a.x -= nx * overlap * wa * fa * 0.5;
        a.y -= ny * overlap * wa * fa * 0.5;
        b.x += nx * overlap * wb * fb * 0.5;
        b.y += ny * overlap * wb * fb * 0.5;
      }
    }
    for (const u of units) {
      if (!u.flying) {
        for (const s of statics) {
          const dx = u.x - s.x;
          const dy = u.y - s.y;
          const minD = u.radius + s.radius;
          const d2 = dx * dx + dy * dy;
          if (d2 >= minD * minD) continue;
          const d = Math.sqrt(d2) || 1e-3;
          const push = minD - d;
          u.x += (dx / d) * push;
          u.y += (dy / d) * push;
        }
      }
      this.arena.constrain(u, u.radius, u.flying);
    }
  }

  private checkTime(): void {
    if (!this.modeDef.timed) return;
    const m = this.config.balance.match;
    const [c0, c1] = [this.players[0].crowns, this.players[1].crowns];
    if (this.phase === 'regular' && this.time >= m.durationSeconds) {
      if (c0 !== c1) this.end(c0 > c1 ? 0 : 1, 'crowns');
      else {
        this.phase = 'overtime';
        this.events.push({ type: 'overtime' });
      }
    } else if (this.phase === 'overtime' && this.time >= m.durationSeconds + m.overtimeSeconds) {
      this.decideByTowerHp();
    }
  }

  private decideByTowerHp(): void {
    const [c0, c1] = [this.players[0].crowns, this.players[1].crowns];
    if (c0 !== c1) return this.end(c0 > c1 ? 0 : 1, 'crowns');
    const h0 = this.towerHp(0);
    const h1 = this.towerHp(1);
    if (Math.abs(h0 - h1) < 0.5) this.end(null, 'draw');
    else this.end(h0 > h1 ? 0 : 1, 'towerHp');
  }

  surrender(team: Team): void {
    if (this.result) return;
    if (this.mode === 'survival') this.end(null, 'survival');
    else this.end((1 - team) as Team, 'surrender');
    const r = this.result as MatchResult | null;
    if (r) r.surrendered = true;
  }

  private end(winner: Team | null, reason: EndReason): void {
    if (this.result) return;
    this.phase = 'ended';
    this.result = {
      winner,
      reason,
      crowns: [this.players[0].crowns, this.players[1].crowns],
      duration: this.time,
      towerHp: [this.towerHp(0), this.towerHp(1)],
      wavesSurvived: this.waves ? this.waves.cleared : undefined,
    };
    this.events.push({ type: 'matchEnd' });
  }

  /** Holt die seit dem letzten Aufruf entstandenen Ereignisse (für Darstellung/Bot). */
  drainEvents(): MatchEvent[] {
    const ev = this.events;
    this.events = [];
    return ev;
  }

  /** Hilfsfunktion für Tests: Abstand Rand zu Rand. */
  edgeDistance(a: Entity, b: Entity): number {
    return edgeDistance(a, b);
  }

  isStructure(e: Entity): boolean {
    return isStructure(e);
  }
}
