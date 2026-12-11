// Kampfberechnung: Entitäten, Zielwahl und Schaden. Reine Funktionen ohne Darstellung.
import type { DeathDamageDef, PoisonDef, TargetType, Team, Vec } from './types';

export type EntityKind = 'unit' | 'building' | 'tower';
export type TowerRole = 'guard' | 'throne';

export interface Entity {
  id: number;
  team: Team;
  kind: EntityKind;
  defId: string; // Einheiten-id oder 'guard'/'throne'
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  attackSpeed: number;
  range: number;
  speed: number;
  targets: TargetType;
  flying: boolean;
  splashRadius: number;
  projectileSpeed: number;
  sightRange: number;
  mass: number;
  alive: boolean;
  cooldown: number;
  targetId: number | null;
  /** true, wenn das aktuelle Ziel nur das Standard-Gebäudeziel ist (nichts in Sicht). */
  defaultTarget: boolean;
  retargetTimer: number;
  deployTimer: number;
  attacking: boolean;
  lane: 0 | 1;
  towerRole?: TowerRole;
  active: boolean; // Thronturm schießt erst nach Aktivierung
  lifetime: number; // Gebäude: Restlaufzeit, sonst Infinity
  decayPerSecond: number;
  deathSpawn?: { unit: string; count: number } | null;
  /** Absturzschaden beim Tod (mit Kartenlevel skaliert) */
  deathDamage?: DeathDamageDef | null;
  waveId?: number;
  hpScale?: number;
  dmgScale?: number;
  facing: number; // -1 links, 1 rechts (nur Darstellung)
  lastHitAt: number;
  /** Kartenlevel (Türme: 1) */
  level: number;
  /** Karte, aus der die Einheit stammt (null bei Türmen und Wellen-Einheiten ohne Karte) */
  cardId: string | null;

  // ---- Spezialzustände ----
  /** Restzeit eingefroren (keine Bewegung, kein Angriff) */
  frozen: number;
  /** Unsichtbar: wird von Gegnern nicht als Ziel gewählt (Flächenschaden trifft trotzdem) */
  invisible: boolean;
  /** Restzeit unter der Erde: weder Ziel noch treffbar */
  burrowTimer: number;
  /** Startpunkt der Erdspur (Darstellung) */
  burrowFrom: Vec | null;
  /** Vergiftung */
  poisonTime: number;
  poisonDps: number;
  poisonSlow: number;
  poisonTeam: Team;
  poisonTick: number;
  /** Wut-Buff: Restzeit und Faktoren */
  rage: number;
  rageSpeed: number;
  rageRate: number;
  rageDamage: number;
  /** Kopie aus dem Klonzauber (lässt sich nicht erneut klonen) */
  clone: boolean;
  /** Rammbock: Laufzeit und Sturm-Werte */
  walkTime: number;
  charge: { after: number; speedMultiplier: number } | null;
  /** Gift, das die eigenen Treffer verursachen (Hexe) */
  poison: PoisonDef | null;
  /** Heldenfähigkeit dieser platzierten Einheit (null = kein Held, auch Klone und Beschwörungen) */
  hero: HeroState | null;
  /** Restzeit betäubt (wie eingefroren, aber durch Fähigkeiten) */
  stun: number;
  /** Schildwall: Restzeit und Anteil des Schadens, der noch ankommt */
  shield: number;
  shieldFactor: number;
  /** Feuerraserei: Restzeit, Schadensfaktor und Faktor für den Flammenbereich */
  frenzy: number;
  frenzyDamage: number;
  frenzySplash: number;
  /** Verlangsamung (Schleimflut): Restzeit und Faktor auf Lauf- und Angriffstempo */
  slowTime: number;
  slowFactor: number;
  /** Spott: bevorzugt diese Entität angreifen, solange die Zeit läuft */
  tauntId: number | null;
  tauntTime: number;
}

/** Zustand einer Heldenfähigkeit auf einer platzierten Einheit. */
export interface HeroState {
  cardId: string;
  ability: string;
  /** Restliche Aufladezeit in Sekunden (0 = bereit) */
  cooldown: number;
  /** Volle Aufladezeit (für den Ladering) */
  maxCooldown: number;
  /** Platzierungsreihenfolge (für die Reihenfolge der Knöpfe) */
  order: number;
}

export interface Projectile {
  id: number;
  team: Team;
  sourceId: number;
  targetId: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  speed: number;
  damage: number;
  splashRadius: number;
  targets: TargetType;
  alive: boolean;
  visual: string; // defId des Schützen, damit die Darstellung passende Geschosse zeichnet
  poison: PoisonDef | null;
}

/** Kann als Ziel gewählt werden (nicht unsichtbar, nicht unter der Erde). */
export function isTargetable(e: Entity): boolean {
  return e.alive && !e.invisible && e.burrowTimer <= 0;
}

/** Kann von Flächenschaden und Zaubern getroffen werden (nicht unter der Erde). */
export function isHittable(e: Entity): boolean {
  return e.alive && e.burrowTimer <= 0;
}

/** Standardwerte der Spezialzustände (für neue Entitäten). */
export function statusDefaults(team: Team): Pick<
  Entity,
  'frozen' | 'invisible' | 'burrowTimer' | 'burrowFrom' | 'poisonTime' | 'poisonDps' | 'poisonSlow' | 'poisonTeam' | 'poisonTick' | 'rage' | 'rageSpeed' | 'rageRate' | 'rageDamage' | 'clone' | 'walkTime' | 'charge' | 'poison'
  | 'hero' | 'stun' | 'shield' | 'shieldFactor' | 'frenzy' | 'frenzyDamage' | 'frenzySplash' | 'slowTime' | 'slowFactor' | 'tauntId' | 'tauntTime'
> {
  return {
    frozen: 0,
    invisible: false,
    burrowTimer: 0,
    burrowFrom: null,
    poisonTime: 0,
    poisonDps: 0,
    poisonSlow: 1,
    poisonTeam: (1 - team) as Team,
    poisonTick: 0,
    rage: 0,
    rageSpeed: 1,
    rageRate: 1,
    rageDamage: 1,
    clone: false,
    walkTime: 0,
    charge: null,
    poison: null,
    hero: null,
    stun: 0,
    shield: 0,
    shieldFactor: 1,
    frenzy: 0,
    frenzyDamage: 1,
    frenzySplash: 1,
    slowTime: 0,
    slowFactor: 1,
    tauntId: null,
    tauntTime: 0,
  };
}

/** Aktuelles Lauftempo mit Wut, Gift und Sturm. */
export function effectiveSpeed(e: Entity): number {
  let s = e.speed;
  if (e.rage > 0) s *= e.rageSpeed;
  if (e.poisonTime > 0) s *= e.poisonSlow;
  if (e.charge && e.walkTime >= e.charge.after) s *= e.charge.speedMultiplier;
  if (e.slowTime > 0) s *= e.slowFactor;
  return s;
}

/** Faktor, mit dem die Angriffs-Abklingzeit abläuft (Wut schneller, Gift langsamer). */
export function attackRate(e: Entity): number {
  let r = 1;
  if (e.rage > 0) r *= e.rageRate;
  if (e.poisonTime > 0) r *= e.poisonSlow;
  if (e.slowTime > 0) r *= e.slowFactor;
  return r;
}

/** Schaden eines Angriffs mit Wut-Buff und Feuerraserei. */
export function effectiveDamage(e: Entity): number {
  const d = e.rage > 0 ? Math.round(e.damage * e.rageDamage) : e.damage;
  return e.frenzy > 0 ? d * e.frenzyDamage : d;
}

/** Ist die Einheit handlungsunfähig (eingefroren oder betäubt)? */
export function isDisabled(e: Entity): boolean {
  return e.frozen > 0 || e.stun > 0;
}

export function isStructure(e: Entity): boolean {
  return e.kind === 'tower' || e.kind === 'building';
}

/** Darf ein Angreifer mit diesem Zieltyp das Ziel angreifen? */
export function canTarget(targets: TargetType, target: Entity): boolean {
  if (!target.alive) return false;
  switch (targets) {
    case 'buildings':
      return isStructure(target);
    case 'towers':
      return target.kind === 'tower';
    case 'air':
      return target.flying;
    case 'ground':
      return !target.flying;
    case 'all':
      return true;
  }
}

/** Abstand Rand zu Rand. */
export function edgeDistance(a: Entity, b: Entity): number {
  return Math.hypot(a.x - b.x, a.y - b.y) - a.radius - b.radius;
}

export function inAttackRange(attacker: Entity, target: Entity): boolean {
  return edgeDistance(attacker, target) <= attacker.range + 1e-6;
}

/**
 * Wählt das nächste angreifbare Ziel innerhalb der Sichtweite.
 * Gibt null zurück, wenn nichts in Sicht ist.
 */
export function findNearestTarget(attacker: Entity, candidates: Entity[], maxDistance: number): Entity | null {
  let best: Entity | null = null;
  let bestD = Infinity;
  for (const c of candidates) {
    if (c.team === attacker.team || !isTargetable(c)) continue;
    if (!canTarget(attacker.targets, c)) continue;
    const d = edgeDistance(attacker, c);
    if (d > maxDistance) continue;
    if (d < bestD - 1e-9 || (Math.abs(d - bestD) < 1e-9 && best && c.id < best.id)) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

/**
 * Standard-Ziel wenn nichts in Sicht: der gegnerische Wachturm der eigenen Bahn,
 * sonst der nächste noch stehende Turm (am Ende der Thronturm).
 */
export function defaultStructureTarget(attacker: Entity, all: Entity[], lane: 0 | 1): Entity | null {
  let laneGuard: Entity | null = null;
  let nearest: Entity | null = null;
  let nearestD = Infinity;
  for (const e of all) {
    if (e.team === attacker.team || !e.alive || e.kind !== 'tower') continue;
    if (e.towerRole === 'guard' && e.lane === lane) laneGuard = e;
    const d = Math.hypot(attacker.x - e.x, attacker.y - e.y);
    if (d < nearestD) {
      nearestD = d;
      nearest = e;
    }
  }
  if (laneGuard) return laneGuard;
  // Wachturm der Bahn ist gefallen: Thronturm bevorzugen, wenn er steht.
  const throne = all.find((e) => e.team !== attacker.team && e.alive && e.towerRole === 'throne');
  return throne ?? nearest;
}

/** Schaden für ein Ziel innerhalb eines Flächenschadens. */
export function splashVictims(center: Vec, radius: number, attackerTeam: Team, targets: TargetType, all: Entity[]): Entity[] {
  const out: Entity[] = [];
  for (const e of all) {
    if (!isHittable(e) || e.team === attackerTeam) continue;
    if (!canTarget(targets, e)) continue;
    if (Math.hypot(e.x - center.x, e.y - center.y) - e.radius <= radius) out.push(e);
  }
  return out;
}

/** Wirkt Schaden. Gibt true zurück, wenn das Ziel dadurch stirbt. */
export function dealDamage(target: Entity, amount: number): boolean {
  if (!target.alive || amount <= 0) return false;
  target.hp -= amount;
  if (target.hp <= 0) {
    target.hp = 0;
    return true;
  }
  return false;
}

/** Schaden pro Sekunde (für Bot-Bewertungen). */
export function dps(damage: number, attackSpeed: number): number {
  return damage / Math.max(0.05, attackSpeed);
}
