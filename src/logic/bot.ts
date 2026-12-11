// Bot-Gegner. Sieht nur öffentliche Informationen: Einheiten und Türme auf dem Feld,
// eigene Hand und eigenes Mana sowie die Karten, die der Gegner sichtbar ausspielt.
// Er bekommt kein Extra-Mana und kennt weder Hand noch Mana des Spielers.
import { placementOf } from './arena';
import type { Entity } from './combat';
import { dps, isTargetable } from './combat';
import { abilityRadius, heroReady } from './heroAbility';
import { getProgressionConfig, heroDef } from './progress/progressionConfig';
import type { Match, MatchEvent } from './match';
import { Rng } from './rng';
import type { BotProfile, CardDef, Difficulty, Team, Vec } from './types';

interface LaneThreat {
  lane: 0 | 1;
  units: Entity[];
  value: number;
  airValue: number;
  swarm: number;
  tankHp: number;
  buildingTargeters: boolean;
  /** Schneller Turmjäger (zielt nur auf Türme, z. B. Sigma Rider) auf dieser Bahn */
  towerRush: boolean;
  front: Vec | null; // am weitesten vorgedrungene Einheit (lokale Koordinaten)
  centroid: Vec | null; // lokale Koordinaten
  avgSpeed: number;
}

/** Taktische Fähigkeiten. Die alten Stufen (Einfach/Mittel/Schwer) behalten ihr bisheriges Verhalten. */
export interface BotTactics {
  /** Bei der Abwehr die passende Konterkarte wählen (sonst einfach die erste bezahlbare) */
  counterPick: boolean;
  /** Zauber gezielt einsetzen */
  spells: boolean;
  /** Mindest-Mehrwert eines Zaubers über seinen Kosten (kleiner = mutiger) */
  spellExtra: number;
  /** Angriffsbahn nach Turm-Leben wählen */
  smartLanes: boolean;
  /** Angriffe gelegentlich ungezielt platzieren */
  sloppyAttack: boolean;
  /** Mana für eine lange gehaltene teure Karte sparen */
  holdForExpensive: boolean;
  /** Anteil der Angriffe mit Koboldfass/Gräber direkt an einen Turm */
  towerStrikeChance: number;
  /** Chance je Überlegung, Mana zu verschwenden (zufällige Karte, unnötiger Zauber) */
  wasteChance: number;
  /** Bahn wechseln, wenn der Gegner eine Seite stark verteidigt */
  laneSwitch: boolean;
  /** Mana sparen und Tank plus Unterstützung auf einmal spielen */
  doubleAttack: boolean;
  /** Gespielte Karten des Gegners und ihren Umlauf merken */
  cardMemory: boolean;
  /** In der Doppel-Mana-Phase aggressiver angreifen */
  doubleManaAggro: boolean;
}

export function tacticsForDifficulty(d: Difficulty): BotTactics {
  return {
    counterPick: true,
    spells: d !== 'easy',
    spellExtra: d === 'hard' ? 1 : 2,
    smartLanes: d !== 'easy',
    sloppyAttack: d === 'easy',
    holdForExpensive: d !== 'easy',
    towerStrikeChance: d === 'easy' ? 0.1 : d === 'medium' ? 0.3 : 0.4,
    wasteChance: 0,
    laneSwitch: false,
    doubleAttack: false,
    cardMemory: false,
    doubleManaAggro: false,
  };
}

export class Bot {
  readonly profile: BotProfile;
  readonly tactics: BotTactics;
  private rng: Rng;
  private thinkTimer = 0.5;
  private threatSeen: [number | null, number | null] = [null, null];
  private ignoring: [boolean, boolean] = [false, false];
  private push: { lane: 0 | 1; until: number } | null = null;
  /** Schätzung des gegnerischen Manas aus sichtbaren Ausspielungen (nur Schwer). */
  oppManaEstimate: number;
  private lastDefendLane: 0 | 1 | null = null;
  /** Seit wann eine Karte auf der Hand liegt (für den Kartenumlauf). */
  private heldSince = new Map<string, number>();
  /** Öffentlich gesehene Karten des Gegners und die letzten Ausspielungen (Kartengedächtnis). */
  private oppSeen = new Set<string>();
  private oppRecent: string[] = [];
  playsMade = 0;
  /** Geschick beim Einsatz von Heldenfähigkeiten 0..1 (Arena 6 bis 10) */
  heroSkill = 0;
  abilitiesUsed = 0;
  private heroReadySince = new Map<number, number>();
  private heroTimer = 0;

  constructor(
    private match: Match,
    readonly team: Team,
    readonly difficulty: Difficulty,
    seed?: number,
    custom?: { profile: BotProfile; tactics: BotTactics },
  ) {
    this.profile = custom?.profile ?? match.config.balance.bot[difficulty];
    this.tactics = custom?.tactics ?? tacticsForDifficulty(difficulty);
    this.rng = new Rng(seed ?? Math.floor(Math.random() * 1e9));
    this.oppManaEstimate = match.config.balance.mana.start;
  }

  private get opp(): Team {
    return (1 - this.team) as Team;
  }

  private get mana(): number {
    return this.match.players[this.team].mana.value;
  }

  /** Öffentliche Ereignisse auswerten (gesehene Ausspielungen des Gegners). */
  onEvents(events: MatchEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'cardPlayed' && ev.team === this.opp) {
        this.oppManaEstimate = Math.max(0, this.oppManaEstimate - ev.cost);
        this.oppSeen.add(ev.cardId);
        this.oppRecent.push(ev.cardId);
        // Eine gerade gespielte Karte kommt erst nach vier weiteren Ausspielungen zurück auf die Hand
        if (this.oppRecent.length > this.match.config.balance.match.handSize) this.oppRecent.shift();
      }
    }
  }

  update(dt: number): void {
    const m = this.match;
    if (m.result) return;
    const b = m.config.balance;
    this.oppManaEstimate = Math.min(b.mana.max, this.oppManaEstimate + dt * b.mana.regenPerSecond * m.currentManaMultiplier);
    this.heroTimer -= dt;
    if (this.heroTimer <= 0) {
      this.heroTimer = 0.25;
      this.useHeroAbilities();
    }
    this.thinkTimer -= dt;
    if (this.thinkTimer > 0) return;
    this.thinkTimer = this.profile.thinkInterval * this.rng.range(0.8, 1.2);
    if (m.time < this.profile.startDelay && this.mana < b.mana.max - 0.5) return;
    this.think();
  }

  // ---------- Heldenfähigkeiten ----------

  /**
   * Einfache Regeln: Gegnergruppe in Reichweite oder eigener Turm unter Beschuss.
   * Höhere Arenen reagieren schneller und warten auf weniger Ziele. Kein Mana, kein Mogeln.
   */
  private useHeroAbilities(): void {
    const m = this.match;
    const heroes = m.heroes(this.team);
    if (!heroes.length) return;
    const cfg = getProgressionConfig().heroes.bot;
    const s = Math.max(0, Math.min(1, this.heroSkill));
    const reaction = cfg.reaction[0] + (cfg.reaction[1] - cfg.reaction[0]) * s;
    const minTargets = Math.round(cfg.minTargets[0] + (cfg.minTargets[1] - cfg.minTargets[0]) * s);
    const ownTowers = m.entities.filter((t) => t.kind === 'tower' && t.team === this.team && t.alive);
    for (const e of heroes) {
      if (!heroReady(e)) {
        this.heroReadySince.delete(e.id);
        continue;
      }
      if (!this.heroReadySince.has(e.id)) this.heroReadySince.set(e.id, m.time);
      if (m.time - this.heroReadySince.get(e.id)! < reaction) continue;
      const def = heroDef(e.hero!.cardId);
      if (!def) continue;
      const r = abilityRadius(def);
      let n = 0;
      let hp = 0;
      let near5 = 0;
      for (const v of m.entities) {
        if (!v.alive || v.team === this.team || v.kind === 'tower' || !isTargetable(v)) continue;
        const d = Math.hypot(v.x - e.x, v.y - e.y) - v.radius;
        if (d <= 5) near5++;
        if (d > r) continue;
        if (def.ability === 'erdbeben' && v.flying) continue;
        n++;
        hp += v.hp;
      }
      const nearOwnTower = ownTowers.some((t) => Math.hypot(t.x - e.x, t.y - e.y) <= 7);
      const towerThreat = nearOwnTower && hp >= cfg.towerThreat;
      let use = false;
      switch (def.ability) {
        case 'flammenring':
        case 'erdbeben':
        case 'schleimflut':
          use = n >= minTargets || (n >= 1 && towerThreat);
          break;
        case 'schildwall':
          use = n >= Math.max(1, minTargets - 1) && m.time - e.lastHitAt < 1.5;
          break;
        case 'totenruf':
          use = near5 >= 1;
          break;
        case 'feuerraserei':
          use = e.attacking && e.targetId !== null;
          break;
      }
      if (use && m.useAbility(this.team, e.id).ok) {
        this.abilitiesUsed++;
        this.heroReadySince.delete(e.id);
      }
    }
  }

  // ---------- Koordinaten ----------

  private local(p: Vec): Vec {
    return this.match.arena.toLocal(p, this.team);
  }

  private global(p: Vec): Vec {
    return this.match.arena.fromLocal(p, this.team);
  }

  private laneX(lane: 0 | 1): number {
    return this.match.arena.bridges[lane]?.x ?? (lane === 0 ? 3.5 : 14.5);
  }

  // ---------- Bewertung ----------

  private unitValue(e: Entity): number {
    const card = this.match.config.cards.find((c) => c.unit === e.defId);
    const base = card ? card.cost / (card.count ?? 1) : 1;
    return base * (0.4 + 0.6 * (e.hp / e.maxHp));
  }

  analyzeThreats(): [LaneThreat, LaneThreat] {
    const arena = this.match.arena;
    const mk = (lane: 0 | 1): LaneThreat => ({ lane, units: [], value: 0, airValue: 0, swarm: 0, tankHp: 0, buildingTargeters: false, towerRush: false, front: null, centroid: null, avgSpeed: 0 });
    const out: [LaneThreat, LaneThreat] = [mk(0), mk(1)];
    for (const e of this.match.entities) {
      if (!e.alive || e.team === this.team || e.kind === 'tower') continue;
      // Unsichtbare oder unterirdische Gegner sieht der Bot nicht
      if (!isTargetable(e)) continue;
      const lp = this.local(e);
      // Bedrohung: Gegner kurz vor dem Fluss oder bereits auf unserer Seite
      if (lp.y < arena.riverTop - 3.5) continue;
      const t = out[arena.laneOf(e.x)];
      t.units.push(e);
      const v = this.unitValue(e);
      t.value += v;
      if (e.flying) t.airValue += v;
      if (e.maxHp < 400 && e.kind === 'unit') t.swarm++;
      if (e.maxHp > t.tankHp) t.tankHp = e.maxHp;
      if (e.targets === 'buildings' || e.targets === 'towers') t.buildingTargeters = true;
      if (e.targets === 'towers') t.towerRush = true;
      if (!t.front || lp.y > t.front.y) t.front = lp;
    }
    for (const t of out) {
      if (!t.units.length) continue;
      let sx = 0;
      let sy = 0;
      let ss = 0;
      for (const u of t.units) {
        const lp = this.local(u);
        sx += lp.x;
        sy += lp.y;
        ss += u.speed;
      }
      t.centroid = { x: sx / t.units.length, y: sy / t.units.length };
      t.avgSpeed = ss / t.units.length;
    }
    return out;
  }

  private affordable(): { card: CardDef; index: number }[] {
    const p = this.match.players[this.team];
    return p.deck.hand
      .map((id, index) => ({ card: this.match.card(id), index }))
      .filter((x) => p.mana.canAfford(x.card.cost));
  }

  /** Wie gut kontert eine Karte die Bedrohung? */
  scoreDefense(card: CardDef, t: LaneThreat): number {
    const cfg = this.match.config;
    if (card.type === 'spell') {
      const sp = card.spell!;
      if (!t.centroid) return -99;
      const effect = sp.effect ?? 'damage';
      // Wut und Klon helfen nicht bei der Abwehr; dafür gibt es trySpell
      if (effect === 'rage' || effect === 'clone') return -99;
      let val = 0;
      let all = 0;
      for (const u of t.units) {
        const lp = this.local(u);
        if (Math.hypot(lp.x - t.centroid.x, lp.y - t.centroid.y) > sp.radius + 0.3) continue;
        all += this.unitValue(u);
        if (u.hp <= sp.damage * 1.3) val += this.unitValue(u);
      }
      // Eistrank: gegen große Angriffe (viel Wert auf einmal)
      if (effect === 'freeze') return all >= Math.max(6, card.cost * 1.5) ? all * 0.6 - card.cost * 0.5 + 1 : -99;
      if (val < card.cost * 0.9) return -99;
      return val - card.cost * 0.5 + 1;
    }
    const u = cfg.units[card.unit!];
    const count = card.count ?? 1;
    let s = 0;
    const hitsAir = u.targets === 'all' || u.targets === 'air';
    if (u.targets === 'buildings' || u.targets === 'towers') s -= 6;
    // Luftabwehr: nur gegen Flieger sinnvoll
    if (u.targets === 'air' && t.airValue <= 0) return -99;
    if (t.airValue > 0 && !hitsAir) s -= t.airValue >= t.value * 0.6 ? 8 : 2;
    s += (dps(u.damage, u.attackSpeed) * count) / 60 + (u.hp * count) / 900;
    if (t.swarm >= 4) {
      if (u.splashRadius > 0) s += 4;
      if (count >= 3 && u.hp < 400) s -= 3;
    }
    if (t.tankHp >= 1500) {
      if (count >= 3 && t.airValue === 0) s += 4;
      if (u.damage >= 150) s += 2;
    }
    if (card.type === 'building' && t.buildingTargeters) s += 4;
    // Luftabwehr: stark gegen Flieger (Ballon, Greif, Drachen)
    if (u.targets === 'air') s += 3 + Math.min(4, t.airValue);
    // Gegen Turmjäger (Sigma Rider): Gebäude und billige Schützen, die ihn auf dem Weg treffen
    if (t.towerRush && u.targets !== 'towers' && u.targets !== 'buildings') {
      if (card.type === 'building' && u.targets !== 'air') s += 2;
      if (u.range >= 2 && card.cost <= 3) s += 2;
      if (u.hp * count >= 1200 && card.cost <= 3) s += 1;
    }
    const over = card.cost - (t.value + 2);
    if (over > 0) s -= over * 1.2;
    return s;
  }

  // ---------- Entscheidungen ----------

  /** Wie lange eine Karte schon auf der Hand liegt (s). */
  private heldFor(id: string): number {
    const t = this.heldSince.get(id);
    return t === undefined ? 0 : this.match.time - t;
  }

  private think(): void {
    const m = this.match;
    const max = m.config.balance.mana.max;
    const hand = m.players[this.team].deck.hand;
    for (const id of hand) if (!this.heldSince.has(id)) this.heldSince.set(id, m.time);
    for (const id of [...this.heldSince.keys()]) if (!hand.includes(id)) this.heldSince.delete(id);
    const threats = this.analyzeThreats();
    for (const t of threats) {
      if (t.value <= 0.2) {
        if (this.threatSeen[t.lane] !== null && this.lastDefendLane === t.lane && this.profile.supportPushes) this.considerCounterPush(t.lane);
        this.threatSeen[t.lane] = null;
        this.ignoring[t.lane] = false;
      } else if (this.threatSeen[t.lane] === null) {
        this.threatSeen[t.lane] = m.time;
        this.ignoring[t.lane] = this.rng.chance(this.profile.ignoreThreatChance);
      }
    }

    // 1. Verteidigen
    const sorted = [...threats].sort((a, b) => b.value - a.value);
    for (const t of sorted) {
      const seen = this.threatSeen[t.lane];
      if (t.value <= 0.2 || seen === null) continue;
      if (this.ignoring[t.lane] && (t.front?.y ?? 0) < 22) continue;
      if (m.time - seen < this.profile.reactionTime) continue;
      if (this.defend(t)) return;
    }

    // 2. Zauber-Gelegenheiten
    if (this.tactics.spells && this.trySpell()) return;

    // Schwache Bots verschwenden ab und zu Mana (zufällige Karte, unnötiger Zauber)
    if (this.tactics.wasteChance > 0 && this.mana >= 4 && this.rng.chance(this.tactics.wasteChance) && this.wasteMana()) return;

    // 3. Angreifen / Mana nicht verschwenden (ohne gegnerische Türme, z. B. Überleben: nur verteidigen)
    if (!m.entities.some((e) => e.kind === 'tower' && e.team === this.opp && e.alive)) return;
    const threatTotal = threats[0].value + threats[1].value;
    let threshold = this.profile.attackManaThreshold;
    if (this.profile.trackOpponentMana && this.oppManaEstimate <= 3) threshold = Math.min(threshold, 6);
    const doubleMana = this.tactics.doubleManaAggro && m.currentManaMultiplier > 1.01;
    if (doubleMana) threshold = Math.min(threshold, 7);
    if (threatTotal < 1 && (this.mana >= threshold || this.mana >= max - 0.3)) {
      if (this.attack()) {
        // Doppelangriff: direkt Unterstützung hinterher, solange das Mana reicht
        if ((this.tactics.doubleAttack || doubleMana) && this.push) this.support(true);
        return;
      }
    }
    if (threatTotal < 1 && this.mana >= max - 0.3 && this.playFiller()) return;
    // Spezialkarten nicht ewig auf der Hand behalten (volle Leiste oder lange gehalten)
    if (this.unclog(this.mana >= max - 0.3)) return;

    // 4. Angriff unterstützen
    if (this.push && this.profile.supportPushes && m.time < this.push.until) this.support();
  }

  /** Darf der Bot auf dieser Bahn in die erweiterte Zone und entscheidet er sich diesmal dafür? */
  private useZone(lane: 0 | 1): boolean {
    const m = this.match;
    if (!m.zoneLanes[this.team][lane] || !m.zonesEnabled) return false;
    const chance = m.config.balance.placementZone?.botUseChance?.[this.difficulty] ?? 0;
    return this.rng.chance(chance);
  }

  /** Lokale Wunschposition in der Zone: knapp hinter dem Fluss auf der Gegnerseite. */
  private zoneSpot(lane: 0 | 1, depth = 2.5): Vec {
    return { x: this.laneX(lane), y: this.match.arena.riverTop - depth };
  }

  private noisy(p: Vec): Vec {
    const n = this.profile.placementNoise;
    return { x: p.x + this.rng.range(-n, n), y: p.y + this.rng.range(-n * 0.6, n * 0.6) };
  }

  private playLocal(index: number, card: CardDef, lp: Vec): boolean {
    const m = this.match;
    const g = m.clampPlacement(this.team, card, this.global(this.noisy(lp)));
    const res = m.playCard(this.team, index, g.x, g.y);
    if (res.ok) this.playsMade++;
    return res.ok;
  }

  private defend(t: LaneThreat): boolean {
    const options = this.affordable();
    if (!options.length) return false;
    const urgent = (t.front?.y ?? 0) >= 20;
    // Auf eine lange gehaltene teure Karte sparen, solange es nicht brennt
    if (!urgent && this.tactics.holdForExpensive) {
      const hand = this.match.players[this.team].deck.hand.map((id) => this.match.card(id));
      const waiting = hand.some((c) => c.type !== 'spell' && this.heldFor(c.id) > 20 && c.cost > this.mana && !options.some((o) => o.card.id === c.id));
      if (waiting && !options.some((o) => this.heldFor(o.card.id) > 20 && this.scoreDefense(o.card, t) > -50)) return false;
    }
    let choice: { card: CardDef; index: number } | null = null;
    if (!this.tactics.counterPick) {
      // Ohne Konterwahl: einfach die erste bezahlbare Karte (außer Wut/Klon)
      choice = options.find((o) => o.card.type !== 'spell' || (o.card.spell!.effect ?? 'damage') === 'damage') ?? null;
    } else if (this.rng.chance(this.profile.mistakeChance)) {
      choice = this.rng.pick(options);
    } else {
      let best = -Infinity;
      for (const o of options) {
        let s = this.scoreDefense(o.card, t);
        // Karten, die schon lange auf der Hand liegen, bevorzugen (sonst verstopft die Hand)
        if (s > -50 && this.heldFor(o.card.id) > 20) s += 3;
        if (s > best) {
          best = s;
          choice = o;
        }
      }
      // Lieber auf eine gute Karte sparen, außer es brennt.
      if (best < 1 && !urgent) return false;
      if (best < -50) return false;
    }
    if (!choice) return false;
    const lp = this.defensePosition(choice.card, t);
    const ok = this.playLocal(choice.index, choice.card, lp);
    if (ok) this.lastDefendLane = t.lane;
    return ok;
  }

  defensePosition(card: CardDef, t: LaneThreat): Vec {
    const a = this.match.arena;
    const laneX = this.laneX(t.lane);
    const toCenter = t.lane === 0 ? 1 : -1;
    const front = t.front ?? { x: laneX, y: a.riverBottom + 2 };
    if (card.type === 'spell') {
      const c = t.centroid ?? front;
      const lead = this.profile.useLeadPrediction ? t.avgSpeed * (card.spell!.delay + 0.1) * 0.8 : 0;
      return { x: c.x, y: c.y + lead };
    }
    if (card.type === 'building') {
      return { x: a.width / 2 - toCenter * 2.5, y: a.riverBottom + 5 };
    }
    const u = this.match.config.units[card.unit!];
    if (u.range >= 2.5) {
      // Fernkämpfer hinter den Turm
      return { x: laneX + toCenter * 1.8, y: a.height - 4 };
    }
    if (this.profile.useLeadPrediction) {
      // Gegner zur Mitte ziehen, damit beide Türme helfen
      const y = Math.min(a.height - 6, Math.max(a.riverBottom + 2, front.y + 2.5));
      return { x: laneX + toCenter * 3.5, y };
    }
    return { x: front.x, y: Math.min(a.height - 5, Math.max(a.riverBottom + 1, front.y + 2)) };
  }

  private trySpell(): boolean {
    const m = this.match;
    const options = this.affordable().filter((o) => o.card.type === 'spell');
    if (!options.length) return false;
    const extra = this.tactics.spellExtra;
    for (const o of options) {
      const sp = o.card.spell!;
      const effect = sp.effect ?? 'damage';
      if (effect === 'rage' || effect === 'clone') {
        if (this.trySupportSpell(o.index, o.card, extra)) return true;
        continue;
      }
      // Turm erledigen, wenn der Zauber reicht
      if (effect === 'damage') {
        for (const tw of m.entities) {
          if (tw.team === this.team || tw.kind !== 'tower' || !tw.alive) continue;
          if (tw.hp <= sp.damage * sp.towerDamageFactor) {
            return this.playLocal(o.index, o.card, this.local(tw));
          }
        }
      }
      // Lohnende Gruppe treffen (Blitz: Schwärme; Eis: große Angriffe auf unserer Seite)
      let bestVal = 0;
      let bestPos: Vec | null = null;
      const enemies = m.entities.filter((e) => isTargetable(e) && e.team !== this.team && e.kind === 'unit');
      for (const c of enemies) {
        if (effect === 'freeze' && this.local(c).y < m.arena.riverTop) continue;
        let val = 0;
        for (const e of enemies) {
          if (Math.hypot(e.x - c.x, e.y - c.y) > sp.radius) continue;
          if (effect === 'freeze' || e.hp <= sp.damage * 1.3) val += this.unitValue(e);
        }
        if (val > bestVal) {
          bestVal = val;
          bestPos = this.local(c);
        }
      }
      const need = effect === 'freeze' ? Math.max(6, o.card.cost * 1.5) + extra - 1 : o.card.cost + extra;
      if (bestPos && bestVal >= need) return this.playLocal(o.index, o.card, bestPos);
    }
    return false;
  }

  /** Volle Mana-Leiste: Spezialkarten (Wut, Klon, Gräber, Koboldfass) nicht ewig auf der Hand behalten. */
  private unclog(full: boolean): boolean {
    const options = this.affordable().filter((o) => full || this.heldFor(o.card.id) > 25);
    for (const o of options) {
      const sp = o.card.spell;
      if (sp && (sp.effect === 'rage' || sp.effect === 'clone') && this.trySupportSpell(o.index, o.card, -o.card.cost, true)) return true;
    }
    if (options.some((o) => o.card.type === 'troop' && placementOf(o.card) === 'anywhere')) return this.towerStrike();
    // Reine Turmangreifer (Sigma Rider, Heißluftballon) helfen nicht bei der Abwehr: lange gehalten als Angriff spielen
    const raider = options.find((o) => this.isRaider(o.card));
    if (raider && this.match.entities.some((e) => e.kind === 'tower' && e.team === this.opp && e.alive)) {
      const lane = this.chooseAttackLane();
      const ok = this.playLocal(raider.index, raider.card, { x: this.laneX(lane), y: this.match.arena.riverBottom + 1.5 });
      if (ok) this.push = { lane, until: this.match.time + 12 };
      return ok;
    }
    return false;
  }

  /** Fliegender Gebäudejäger oder reiner Turmjäger (greift nichts anderes an). */
  private isRaider(card: CardDef): boolean {
    if (card.type !== 'troop' || !card.unit) return false;
    const u = this.match.config.units[card.unit];
    return u.targets === 'towers' || (u.targets === 'buildings' && u.flying);
  }

  /** Wuttrank bei eigenem Vorstoß, Klonzauber auf eigene Einheitengruppen. */
  private trySupportSpell(index: number, card: CardDef, extra: number, relaxed = false): boolean {
    const m = this.match;
    const sp = card.spell!;
    const rage = sp.effect === 'rage';
    const own = m.entities.filter((e) => e.alive && e.team === this.team && e.kind === 'unit' && e.deployTimer <= 0 && (!rage || e.rage <= 0) && (rage || !e.clone));
    // nur mitten im Kampf: Gegner (Einheiten, Gebäude oder Türme) in der Nähe der Gruppe
    const foes = m.entities.filter((e) => e.alive && e.team !== this.team && isTargetable(e));
    const nearFoe = (c: Entity) => foes.some((f) => Math.hypot(f.x - c.x, f.y - c.y) <= 6);
    let bestVal = 0;
    let bestPos: Vec | null = null;
    for (const c of own) {
      const lc = this.local(c);
      // Wut nur beim Vorstoß: Gruppe ist am Fluss oder schon drüben
      if (rage && lc.y > m.arena.riverBottom + 1.5 && !relaxed) continue;
      if (!nearFoe(c) && !relaxed) continue;
      let val = 0;
      let n = 0;
      for (const e of own) {
        if (Math.hypot(e.x - c.x, e.y - c.y) > sp.radius * 0.9) continue;
        val += this.unitValue(e);
        n++;
      }
      if (!rage && n < (relaxed ? 2 : 3)) continue;
      if (val > bestVal) {
        bestVal = val;
        bestPos = lc;
      }
    }
    if (!bestPos || bestVal < card.cost + extra + 1) return false;
    // Wut ein Stück voraus, damit die Gruppe hineinläuft
    const lp = rage ? { x: bestPos.x, y: bestPos.y - 1 } : bestPos;
    return this.playLocal(index, card, lp);
  }

  /** Koboldfass und Gräber direkt neben einen gegnerischen Turm. */
  private towerStrike(): boolean {
    const m = this.match;
    const options = this.affordable().filter((o) => o.card.type === 'troop' && placementOf(o.card) === 'anywhere');
    if (!options.length) return false;
    const towers = m.entities.filter((e) => e.kind === 'tower' && e.team === this.opp && e.alive);
    if (!towers.length) return false;
    // bevorzugt der schwächste Wachturm, sonst der Thron
    const guards = towers.filter((t) => t.towerRole === 'guard').sort((a, b) => a.hp - b.hp);
    const target = guards[0] ?? towers[0];
    const tl = this.local(target);
    const toCenter = tl.x < m.arena.width / 2 ? 1 : -1;
    const o = this.rng.pick(options);
    // neben den Turm, auf der Seite zur Feldmitte (dort hilft der Thron weniger)
    const lp = target.towerRole === 'throne' ? { x: tl.x + toCenter * 2.2, y: tl.y + 2.2 } : { x: tl.x + toCenter * 2.0, y: tl.y + 0.6 };
    const ok = this.playLocal(o.index, o.card, lp);
    if (ok) this.push = { lane: m.arena.laneOf(target.x), until: m.time + 10 };
    return ok;
  }

  private chooseAttackLane(): 0 | 1 {
    if (!this.tactics.smartLanes) return this.rng.int(2) as 0 | 1;
    const towers = this.match.entities.filter((e) => e.kind === 'tower' && e.team === this.opp && e.towerRole === 'guard');
    const hpOf = (lane: 0 | 1) => {
      const t = towers.find((x) => x.lane === lane);
      return t && t.alive ? t.hp : -1; // gefallener Turm: Weg zum Thron ist frei
    };
    let h0 = hpOf(0);
    let h1 = hpOf(1);
    if (this.tactics.laneSwitch) {
      // Bahn wechseln, wo der Gegner gerade stark verteidigt (sichtbare Einheiten und Gebäude auf seiner Seite)
      const def: [number, number] = [0, 0];
      for (const e of this.match.entities) {
        if (!e.alive || e.team !== this.opp || e.kind === 'tower' || !isTargetable(e)) continue;
        if (this.local(e).y > this.match.arena.riverTop) continue;
        def[this.match.arena.laneOf(e.x)] += this.unitValue(e);
      }
      if (h0 >= 0) h0 += def[0] * 250;
      if (h1 >= 0) h1 += def[1] * 250;
    }
    if (Math.abs(h0 - h1) < 200) return this.rng.int(2) as 0 | 1;
    return h0 < h1 ? 0 : 1;
  }

  private attack(): boolean {
    const a = this.match.arena;
    // Koboldfass/Gräber ab und zu gezielt an einen Turm, sonst normale Angriffe mit großen Karten
    if (this.rng.chance(this.tactics.towerStrikeChance) && this.towerStrike()) return true;
    let options = this.affordable().filter((o) => o.card.type === 'troop' && placementOf(o.card) !== 'anywhere');
    if (this.tactics.cardMemory && options.length > 1) {
      // Kartengedächtnis: Schwärme zurückhalten, solange ein gesehener Flächenzauber auf der Hand sein könnte
      const spellReady = [...this.oppSeen].some((id) => {
        const c = this.match.config.cardById[id];
        return c?.type === 'spell' && (c.spell!.effect ?? 'damage') === 'damage' && !this.oppRecent.includes(id);
      });
      if (spellReady) {
        const noSwarm = options.filter((o) => !this.isSwarm(o.card));
        if (noSwarm.length) options = noSwarm;
      }
    }
    if (!options.length) return this.towerStrike();
    if (!options.length) return false;
    const lane = this.chooseAttackLane();
    const laneX = this.laneX(lane);
    const units = this.match.config.units;
    // Turmjäger (Sigma Rider): direkt an der Brücke losschicken, wenn die Bahn frei ist
    const rusher = options.find((o) => units[o.card.unit!].targets === 'towers');
    if (rusher && !this.laneDefended(lane) && this.rng.chance(0.6)) {
      const lp = this.useZone(lane) ? this.zoneSpot(lane, 2) : { x: laneX, y: a.riverBottom + 1 };
      const ok = this.playLocal(rusher.index, rusher.card, lp);
      if (ok) this.push = { lane, until: this.match.time + 10 };
      return ok;
    }
    // Tank zuerst, hinten platziert, damit Mana für Unterstützung nachlädt
    const tanks = options.filter((o) => units[o.card.unit!].hp * (o.card.count ?? 1) >= 1400 && !units[o.card.unit!].flying);
    let pick = tanks.sort((x, y) => units[y.card.unit!].hp - units[x.card.unit!].hp)[0];
    let lp: Vec;
    if (pick) {
      lp = { x: laneX, y: a.height - 3 };
    } else {
      pick = options.sort((x, y) => y.card.cost - x.card.cost)[0];
      const u = units[pick.card.unit!];
      lp = u.range >= 6 ? { x: laneX + (lane === 0 ? 1 : -1), y: a.height - 4 } : { x: laneX, y: a.riverBottom + 1 };
    }
    if (this.tactics.sloppyAttack && this.rng.chance(this.profile.mistakeChance)) {
      pick = this.rng.pick(options);
      lp = { x: this.rng.range(1, a.width - 1), y: this.rng.range(a.riverBottom + 1, a.height - 1) };
    } else if (this.useZone(lane)) {
      // Wachturm dieser Bahn ist gefallen: direkt auf der Gegnerseite ansetzen
      lp = this.zoneSpot(lane, units[pick.card.unit!].range >= 6 ? 1.5 : 3);
    }
    const ok = this.playLocal(pick.index, pick.card, lp);
    if (ok) this.push = { lane, until: this.match.time + 14 };
    return ok;
  }

  /** Sichtbare Verteidiger des Gegners auf seiner Hälfte dieser Bahn (Einheiten und Gebäude). */
  private laneDefended(lane: 0 | 1): boolean {
    let v = 0;
    for (const e of this.match.entities) {
      if (!e.alive || e.team !== this.opp || e.kind === 'tower' || !isTargetable(e)) continue;
      if (this.match.arena.laneOf(e.x) !== lane || this.local(e).y > this.match.arena.riverTop) continue;
      v += this.unitValue(e);
    }
    return v >= 2.5;
  }

  private considerCounterPush(lane: 0 | 1): void {
    const value = this.match.entities
      .filter((e) => e.alive && e.team === this.team && e.kind === 'unit' && this.match.arena.laneOf(e.x) === lane)
      .reduce((s, e) => s + this.unitValue(e), 0);
    if (value >= 2.5) this.push = { lane, until: this.match.time + 10 };
  }

  private isSwarm(card: CardDef): boolean {
    const u = card.unit ? this.match.config.units[card.unit] : null;
    return !!u && (card.count ?? 1) >= 3 && u.hp < 400;
  }

  /** Schwache Bots: Mana verschwenden (zufällige Karte an zufälliger Stelle oder ein Zauber ins Leere). */
  private wasteMana(): boolean {
    const options = this.affordable();
    if (!options.length) return false;
    const o = this.rng.pick(options);
    const a = this.match.arena;
    const lp = o.card.type === 'spell' ? { x: this.rng.range(2, a.width - 2), y: this.rng.range(3, a.riverTop) } : { x: this.rng.range(1, a.width - 1), y: this.rng.range(a.riverBottom + 1, a.height - 1) };
    return this.playLocal(o.index, o.card, lp);
  }

  private support(immediate = false): boolean {
    const m = this.match;
    const a = m.arena;
    const push = this.push!;
    const reserve = !immediate && this.profile.trackOpponentMana && this.oppManaEstimate >= 7 ? 3 : 0;
    const own = m.entities.filter((e) => e.alive && e.team === this.team && e.kind === 'unit' && a.laneOf(e.x) === push.lane);
    if (!own.length) return false;
    let leader = own[0];
    for (const e of own) if (this.local(e).y < this.local(leader).y) leader = e;
    const lead = this.local(leader);
    const options = this.affordable().filter((o) => o.card.type === 'troop' && o.card.cost <= this.mana - reserve);
    if (!options.length) return false;
    const units = m.config.units;
    // Unterstützer: Fernkampf, Flieger, Flächenschaden, Schwärme
    const scored = options
      .map((o) => {
        const u = units[o.card.unit!];
        let s = 0;
        if (u.range >= 2) s += 3;
        if (u.flying) s += 2;
        if (u.splashRadius > 0) s += 2;
        if ((o.card.count ?? 1) >= 3) s += 1;
        if (u.targets === 'buildings' || u.targets === 'towers') s -= 4;
        return { o, s };
      })
      .sort((x, y) => y.s - x.s);
    const best = scored[0];
    if (best.s < 2) return false;
    let y = lead.y < a.riverBottom ? a.riverBottom + 1 : Math.min(a.height - 2, lead.y + 2.5);
    // Vorstoß auf der Gegnerseite: Unterstützung direkt hinter den Anführer in die freigeschaltete Zone
    if (lead.y < a.riverTop && this.useZone(push.lane)) y = Math.min(a.riverTop - 1, lead.y + 2.5);
    const ok = this.playLocal(best.o.index, best.o.card, { x: this.laneX(push.lane), y });
    return ok;
  }

  /** Mana ist voll: irgendetwas Sinnvolles hinten ausspielen. */
  private playFiller(): boolean {
    const a = this.match.arena;
    // Luftabwehr nur bei Bedarf (sie trifft keine Bodenziele)
    const options = this.affordable().filter((o) => o.card.type !== 'spell' && this.match.config.units[o.card.unit!].targets !== 'air');
    if (!options.length) return false;
    const pick = options.sort((x, y) => x.card.cost - y.card.cost)[0];
    const lane = this.rng.int(2) as 0 | 1;
    const lp = pick.card.type === 'building' ? { x: a.width / 2, y: a.riverBottom + 5 } : { x: this.laneX(lane), y: a.height - 3 };
    return this.playLocal(pick.index, pick.card, lp);
  }
}
