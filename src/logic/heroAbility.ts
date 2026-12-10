// Heldenfähigkeiten: Bereitschaft prüfen und Wirkung ausführen. Reine Logik ohne Darstellung.
// Die Fähigkeit kostet kein Mana und keine Karte; Schaden folgt dem (schon skalierten) Angriffsschaden
// des Helden, Dauern wachsen mit dem Kartenlevel wie bei Zaubern.
import type { Entity } from './combat';
import { canTarget, isDisabled, isHittable } from './combat';
import type { Match } from './match';
import { levelFactors } from './progress/levels';
import { getProgressionConfig, type HeroDef } from './progress/progressionConfig';
import type { Team } from './types';

export type AbilityBlock = 'none' | 'noHero' | 'dead' | 'deploying' | 'cooldown' | 'disabled';

/** Warum die Fähigkeit gerade nicht geht ('none' = bereit). */
export function abilityBlock(e: Entity | undefined): AbilityBlock {
  if (!e || !e.hero) return 'noHero';
  if (!e.alive) return 'dead';
  if (e.deployTimer > 0) return 'deploying';
  if (isDisabled(e)) return 'disabled';
  if (e.hero.cooldown > 0) return 'cooldown';
  return 'none';
}

export function heroReady(e: Entity | undefined): boolean {
  return abilityBlock(e) === 'none';
}

/** Ladestand 0..1 (1 = bereit). */
export function heroCharge(e: Entity): number {
  if (!e.hero) return 0;
  return 1 - e.hero.cooldown / Math.max(0.01, e.hero.maxCooldown);
}

/** Wirkradius einer Fähigkeit (für Darstellung und Bot). */
export function abilityRadius(def: HeroDef): number {
  if (def.ability === 'schildwall') return def.tauntRadius ?? 4;
  return def.radius ?? 2.5;
}

function enemiesAround(m: Match, e: Entity, radius: number, pred: (v: Entity) => boolean = () => true): Entity[] {
  const out: Entity[] = [];
  for (const v of m.entities) {
    if (v.team === e.team || !isHittable(v) || !pred(v)) continue;
    if (Math.hypot(v.x - e.x, v.y - e.y) - v.radius <= radius) out.push(v);
  }
  return out;
}

function abilityDamage(e: Entity, factor: number, v: Entity): number {
  const d = e.damage * factor;
  return v.kind === 'tower' ? d * getProgressionConfig().heroes.towerDamageFactor : d;
}

/** Führt die Fähigkeit aus (ohne Prüfung). Gibt den Wirkradius zurück. */
export function executeAbility(m: Match, e: Entity, def: HeroDef): number {
  const lf = levelFactors(e.level);
  const team = e.team as Team;
  switch (def.ability) {
    case 'flammenring': {
      const r = def.radius ?? 2.5;
      for (const v of enemiesAround(m, e, r)) {
        m.damageEntity(v, abilityDamage(e, def.damageFactor ?? 1.5, v), team);
        if (v.alive && v.kind === 'unit') {
          // leichter Rückstoß nach außen
          const dx = v.x - e.x;
          const dy = v.y - e.y;
          const d = Math.hypot(dx, dy) || 1;
          const k = (def.knockback ?? 1) / Math.max(1, v.mass);
          v.x += (dx / d) * k;
          v.y += (dy / d) * k;
          m.arena.constrain(v, v.radius, v.flying);
        }
        if (m.result) break;
      }
      return r;
    }
    case 'schildwall': {
      const dur = (def.duration ?? 4) * lf.spellDuration;
      e.shield = dur;
      e.shieldFactor = 1 - (def.reduction ?? 0.6);
      const r = def.tauntRadius ?? 4.5;
      for (const v of enemiesAround(m, e, r, (v) => v.kind !== 'tower' && canTarget(v.targets, e))) {
        v.tauntId = e.id;
        v.tauntTime = dur;
        v.targetId = e.id;
        v.defaultTarget = false;
      }
      return r;
    }
    case 'erdbeben': {
      const r = def.radius ?? 3;
      const stun = (def.stun ?? 1.2) * lf.spellDuration;
      for (const v of enemiesAround(m, e, r, (v) => !v.flying)) {
        m.damageEntity(v, abilityDamage(e, def.damageFactor ?? 1.2, v), team);
        if (v.alive && v.kind !== 'tower') v.stun = Math.max(v.stun, stun);
        if (m.result) break;
      }
      return r;
    }
    case 'totenruf': {
      // Skelette rund um den Helden; das Einheitenlimit gilt (spawnUnit gibt dann null)
      m.spawnFormation(team, def.summon ?? 'skelett', def.count ?? 4, e.x, e.y + (team === 0 ? -0.8 : 0.8), { deployDelay: 0.4, level: e.level });
      return 2;
    }
    case 'feuerraserei': {
      e.frenzy = (def.duration ?? 5) * lf.spellDuration;
      e.frenzyDamage = 1 + (def.damageBonus ?? 0.8);
      e.frenzySplash = def.splashFactor ?? 1.5;
      return Math.max(1, e.splashRadius * e.frenzySplash);
    }
    case 'schleimflut': {
      const r = def.radius ?? 3;
      const dur = (def.duration ?? 3) * lf.spellDuration;
      for (const v of enemiesAround(m, e, r, (v) => v.kind === 'unit')) {
        v.slowTime = Math.max(v.slowTime, dur);
        v.slowFactor = 1 - (def.slow ?? 0.4);
      }
      m.spawnFormation(team, def.summon ?? 'schleim', def.count ?? 3, e.x, e.y + (team === 0 ? -1 : 1), { deployDelay: 0.3, level: e.level });
      return r;
    }
  }
  return 0;
}
