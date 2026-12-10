// Das Match: Zustand und Simulation. Komplett unabhängig von der Darstellung.
import { Arena, dist } from './arena';
import {
  canTarget,
  dealDamage,
  defaultStructureTarget,
  edgeDistance,
  findNearestTarget,
  inAttackRange,
  isStructure,
  splashVictims,
  type Entity,
  type EntityKind,
  type Projectile,
  type TowerRole,
} from './combat';
import { getConfig } from './config';
import { DeckCycle, randomDeck } from './deck';
import { ManaPool, manaMultiplier, type MatchPhase } from './mana';
import { Rng } from './rng';
import { WaveDirector } from './survival';
import type { CardDef, GameConfig, ModeDef, ModeId, TargetType, Team, UnitDef, Vec } from './types';

export interface MatchOptions {
  mode: ModeId;
  playerDeck: string[];
  botDeck?: string[];
  seed?: number;
  config?: GameConfig;
}

export type MatchEvent =
  | { type: 'hit'; id: number; x: number; y: number; amount: number }
  | { type: 'death'; id: number; defId: string; team: Team; kind: EntityKind; x: number; y: number; flying: boolean }
  | { type: 'spawn'; id: number; defId: string; team: Team }
  | { type: 'attack'; id: number; targetId: number; melee: boolean }
  | { type: 'spellCast'; team: Team; cardId: string; x: number; y: number; radius: number; delay: number }
  | { type: 'spellHit'; team: Team; cardId: string; x: number; y: number; radius: number }
  | { type: 'towerDestroyed'; team: Team; role: TowerRole; x: number; y: number }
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
}

export interface PlayerState {
  mana: ManaPool;
  deck: DeckCycle;
  deckList: string[];
  crowns: number;
}

export type PlayResult = { ok: true } | { ok: false; reason: 'mana' | 'placement' | 'index' | 'ended' | 'limit' };

interface PendingSpell {
  team: Team;
  card: CardDef;
  x: number;
  y: number;
  timer: number;
}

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
  events: MatchEvent[] = [];
  players: [PlayerState, PlayerState];
  result: MatchResult | null = null;
  waves: WaveDirector | null = null;
  private nextId = 1;

  constructor(opts: MatchOptions) {
    this.config = opts.config ?? getConfig();
    const b = this.config.balance;
    this.arena = new Arena(b);
    this.mode = opts.mode;
    this.modeDef = b.modes[opts.mode];
    this.rng = new Rng(opts.seed ?? (Date.now() & 0xffffffff));
    const allIds = this.config.cards.map((c) => c.id);
    let pDeck = opts.playerDeck;
    let eDeck = opts.botDeck ?? this.rng.pick(b.botDecks);
    if (this.modeDef.randomDecks) {
      pDeck = randomDeck(allIds, b.match.deckSize, this.rng);
      eDeck = randomDeck(allIds, b.match.deckSize, this.rng);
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
    });
  }

  /** Erzeugt eine Einheit oder ein Gebäude. Gibt null zurück, wenn das Einheitenlimit erreicht ist. */
  spawnUnit(team: Team, unitId: string, x: number, y: number, opts: { deployDelay?: number; hpScale?: number; dmgScale?: number; waveId?: number } = {}): Entity | null {
    if (this.unitCount() >= this.config.balance.match.maxUnits) return null;
    const def: UnitDef = this.config.units[unitId];
    if (!def) throw new Error(`Unbekannte Einheit ${unitId}`);
    const hpScale = opts.hpScale ?? 1;
    const dmgScale = opts.dmgScale ?? 1;
    const hp = Math.round(def.hp * hpScale);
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
      damage: Math.round(def.damage * dmgScale),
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
      waveId: opts.waveId,
      hpScale,
      dmgScale,
      facing: team === 0 ? 1 : -1,
      lastHitAt: -10,
    };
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

  canPlay(team: Team, handIndex: number, x: number, y: number): PlayResult {
    if (this.result) return { ok: false, reason: 'ended' };
    const p = this.players[team];
    if (handIndex < 0 || handIndex >= p.deck.hand.length) return { ok: false, reason: 'index' };
    const card = this.card(p.deck.hand[handIndex]);
    if (!p.mana.canAfford(card.cost)) return { ok: false, reason: 'mana' };
    if (!this.arena.isValidPlacement(team, card, x, y)) return { ok: false, reason: 'placement' };
    if (card.type !== 'spell' && this.unitCount() >= this.config.balance.match.maxUnits) return { ok: false, reason: 'limit' };
    return { ok: true };
  }

  playCard(team: Team, handIndex: number, x: number, y: number): PlayResult {
    const check = this.canPlay(team, handIndex, x, y);
    if (!check.ok) return check;
    const p = this.players[team];
    const card = this.card(p.deck.hand[handIndex]);
    p.mana.spend(card.cost);
    p.deck.play(handIndex);
    this.events.push({ type: 'cardPlayed', team, cardId: card.id, cost: card.cost, x, y });
    if (card.type === 'spell' && card.spell) {
      this.pendingSpells.push({ team, card, x, y, timer: card.spell.delay });
      this.events.push({ type: 'spellCast', team, cardId: card.id, x, y, radius: card.spell.radius, delay: card.spell.delay });
    } else {
      this.spawnFormation(team, card.unit!, card.count ?? 1, x, y);
    }
    return { ok: true };
  }

  spawnFormation(team: Team, unitId: string, count: number, x: number, y: number, opts: { hpScale?: number; dmgScale?: number; waveId?: number; deployDelay?: number } = {}): Entity[] {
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

    // Kopie, weil während des Updates Einheiten entstehen können (Todes-Spawns).
    const list = this.entities.slice();
    for (const e of list) {
      if (!e.alive) continue;
      this.updateEntity(e, dt);
      if (this.result) break;
    }
    if (!this.result) this.updateProjectiles(dt);
    if (!this.result) this.updateSpells(dt);
    this.separate();
    this.entities = this.entities.filter((e) => e.alive || e.kind === 'tower');
    this.projectiles = this.projectiles.filter((p) => p.alive);
    if (!this.result) this.checkTime();
  }

  private updateEntity(e: Entity, dt: number): void {
    if (e.deployTimer > 0) {
      e.deployTimer -= dt;
      return;
    }
    if (e.cooldown > 0) e.cooldown = Math.max(0, e.cooldown - dt);

    if (e.kind === 'building' && e.decayPerSecond > 0) {
      e.lifetime -= dt;
      if (dealDamage(e, e.decayPerSecond * dt)) {
        this.kill(e, (1 - e.team) as Team);
        return;
      }
    }

    if (e.kind === 'tower' || e.kind === 'building') {
      if (!e.active) return;
      let t = this.get(e.targetId);
      if (!t || !t.alive || !canTarget(e.targets, t) || !inAttackRange(e, t)) {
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
    if (target && (!target.alive || !canTarget(e.targets, target))) target = undefined;
    const locked = target && e.attacking && inAttackRange(e, target);
    if (!locked && (!target || e.retargetTimer <= 0)) {
      e.retargetTimer = m.retargetInterval;
      e.lane = this.arena.laneOf(e.x);
      const seen = findNearestTarget(e, this.entities, e.sightRange);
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

  private tryAttack(e: Entity, t: Entity): void {
    if (!e.attacking) {
      e.attacking = true;
      e.cooldown = Math.max(e.cooldown, e.attackSpeed * this.config.balance.match.firstHitDelayFactor);
    }
    if (t.x !== e.x) e.facing = t.x > e.x ? 1 : -1;
    if (e.cooldown > 0) return;
    e.cooldown = e.attackSpeed;
    const melee = e.projectileSpeed <= 0;
    this.events.push({ type: 'attack', id: e.id, targetId: t.id, melee });
    if (melee) {
      this.applyHit(e.team, t, e.damage, e.splashRadius, e.targets, t.x, t.y);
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
        damage: e.damage,
        splashRadius: e.splashRadius,
        targets: e.targets,
        alive: true,
        visual: e.defId,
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
    const step = Math.min(d, e.speed * dt);
    e.x += (dx / d) * step;
    e.y += (dy / d) * step;
    if (Math.abs(dx) > 0.05) e.facing = dx > 0 ? 1 : -1;
  }

  private applyHit(team: Team, target: Entity, damage: number, splash: number, targets: TargetType, cx: number, cy: number): void {
    if (splash > 0) {
      const victims = splashVictims({ x: cx, y: cy }, splash, team, targets, this.entities);
      if (target.alive && target.team !== team && !victims.includes(target)) victims.push(target);
      for (const v of victims) this.damageEntity(v, damage, team);
    } else if (target.alive) {
      this.damageEntity(target, damage, team);
    }
  }

  damageEntity(v: Entity, amount: number, byTeam: Team): void {
    if (!v.alive || this.result) return;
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
    if (v.deathSpawn) {
      this.spawnFormation(v.team, v.deathSpawn.unit, v.deathSpawn.count, v.x, v.y, {
        deployDelay: 0.3,
        hpScale: v.hpScale,
        dmgScale: v.dmgScale,
        waveId: v.waveId,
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
        if (t && t.alive) this.applyHit(p.team, t, p.damage, p.splashRadius, p.targets, p.tx, p.ty);
        else if (p.splashRadius > 0) {
          for (const v of splashVictims({ x: p.tx, y: p.ty }, p.splashRadius, p.team, p.targets, this.entities)) this.damageEntity(v, p.damage, p.team);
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
      const sp = s.card.spell!;
      this.events.push({ type: 'spellHit', team: s.team, cardId: s.card.id, x: s.x, y: s.y, radius: sp.radius });
      for (const v of splashVictims({ x: s.x, y: s.y }, sp.radius, s.team, 'all', this.entities)) {
        const amount = v.kind === 'tower' ? Math.round(sp.damage * sp.towerDamageFactor) : sp.damage;
        this.damageEntity(v, amount, s.team);
        if (this.result) break;
      }
      if (this.result) break;
    }
    this.pendingSpells = this.pendingSpells.filter((s) => s.timer > 0);
  }

  /** Einfache Kollisionsauflösung: Einheiten schieben sich auseinander und nicht durch Gebäude. */
  private separate(): void {
    const units: Entity[] = [];
    const statics: Entity[] = [];
    for (const e of this.entities) {
      if (!e.alive) continue;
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
    if (this.mode === 'survival') return this.end(null, 'survival');
    this.end((1 - team) as Team, 'surrender');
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
