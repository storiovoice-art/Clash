// Darstellung der Einheiten im Match als animierte Figuren.
//
// Rein visuell: liest nur den Zustand der Spiellogik (Entity, Projectile, Ereignisse) und
// verändert ihn nie. Alle Bilder wurden beim Laden vorgezeichnet (figures/bake.ts); hier werden
// nur Bilder ausgewählt, verschoben und wiederverwendet (Objekt-Pools). Kein Neuzeichnen pro Frame.

import Phaser from 'phaser';
import type { Entity, Projectile } from '../logic/combat';
import type { Match, MatchEvent } from '../logic/match';
import { FIGURES } from './figures';
import { figureFrameName, figureTextureKey } from './figures/bake';
import { attackProgress, frameAt, loopFrame, phaseOffset, reducedFrame } from './figures/timing';
import type { AnimName, DeathFx, FigureDef } from './figures/types';
import type { EffectsQuality } from './storage';

/** Verbindung zur BattleScene (Koordinaten, Lebensbalken). */
export interface FigureHost {
  T: number;
  sx(x: number): number;
  sy(y: number): number;
  bars: Phaser.GameObjects.Graphics;
}

class Pool {
  private free: Phaser.GameObjects.Image[] = [];
  constructor(private scene: Phaser.Scene) {}
  get(tex: string, frame?: string): Phaser.GameObjects.Image {
    const img = this.free.pop() ?? this.scene.add.image(0, 0, tex, frame);
    img.setTexture(tex, frame).setVisible(true).setActive(true).setAlpha(1).setScale(1).setRotation(0).setFlipX(false).clearTint();
    img.setBlendMode(Phaser.BlendModes.NORMAL).setOrigin(0.5, 0.5);
    return img;
  }
  release(img: Phaser.GameObjects.Image): void {
    img.setVisible(false).setActive(false);
    this.free.push(img);
  }
  destroy(): void {
    for (const img of this.free) img.destroy();
    this.free = [];
  }
}

interface FigView {
  def: FigureDef | null;
  key: string;
  body: Phaser.GameObjects.Image;
  base: Phaser.GameObjects.Image;
  /** bisherige Einheitengröße (px) */
  size: number;
  /** Basis-Skalierung des Bildes */
  scale: number;
  frame: string;
  born: number;
  lastX: number;
  lastY: number;
  moveHold: number;
  walkPhase: number;
  off: number;
  lean: number;
}

interface Corpse {
  v: FigView;
  age: number;
  x: number;
  y: number;
  lift: number;
  fxDone: boolean;
  landed: boolean;
}

interface Particle {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  g: number;
  life: number;
  max: number;
  vr: number;
  base: number;
  s0: number;
  s1: number;
  a0: number;
  bounce: boolean;
  ground: boolean;
}

interface ShotView {
  kind: 'fire' | 'stone';
  img: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image | null;
  d0: number;
  ox: number;
  oy: number;
  lastX: number;
  lastY: number;
  splash: number;
  big: boolean;
}

/** Wann der Partikel-Effekt des Todes einsetzt (Anteil der Tod-Animation). */
const DEATH_FX_AT: Record<DeathFx, number> = { bones: 0.3, slime: 0.6, debris: 0.35, dust: 0.65, crash: 1 };
const MAX_PARTICLES: Record<EffectsQuality, number> = { low: 0, medium: 80, high: 170 };
/** Ab hier gilt die Bildrate auf "Niedrig" als zu schwach (dann einfache Pose). */
const LOW_FPS = 40;
const LOW_FPS_SECONDS = 3.5;

const FLAME_TINTS = [0xffd040, 0xffa020, 0xff7018, 0xff5010];
function flameTint(): number {
  return FLAME_TINTS[(Math.random() * FLAME_TINTS.length) | 0];
}

export class FigureLayer {
  private views = new Map<number, FigView>();
  private corpses: Corpse[] = [];
  private particles: Particle[] = [];
  private shots = new Map<number, ShotView>();
  private bodyPool: Pool;
  private fxPool: Pool;
  private byId = new Map<number, Entity>();
  private lastTime = -1;
  private slowFor = 0;
  private warmup = 2;
  private fhd: number;
  /** Einfache Pose statt Animation (automatisch bei zu niedriger Bildrate auf "Niedrig"). */
  simple = false;

  constructor(
    private scene: Phaser.Scene,
    private host: FigureHost,
    private fx: EffectsQuality,
    private hpAlways: boolean,
    private match: Match,
  ) {
    this.bodyPool = new Pool(scene);
    this.fxPool = new Pool(scene);
    this.fhd = match.config.balance.match.firstHitDelayFactor;
  }

  /** Größe wie bisher (Trefferflächen bleiben unverändert). */
  unitSize(radius: number, building: boolean): number {
    const T = this.host.T;
    return building ? radius * 2 * T * 1.35 : Math.max(26, radius * 2 * T * 1.35);
  }

  /** Vorschau beim Platzieren: Figur in Grundhaltung. */
  applyGhost(img: Phaser.GameObjects.Image, unitId: string, size: number): boolean {
    const def = FIGURES[unitId];
    const key = figureTextureKey(unitId, 0);
    if (!def || !this.scene.textures.exists(key)) return false;
    img.setTexture(key, figureFrameName('idle', 0)).setDisplaySize(size * def.cell, size * def.cell);
    return true;
  }

  /** Geschosse, die hier gezeichnet werden (Feueratem, Katapultstein). */
  ownsProjectile(p: Projectile): boolean {
    return p.visual === 'babydrache' || p.visual === 'drache' || p.visual === 'steinkatapult';
  }

  handleEvent(ev: MatchEvent): void {
    if (ev.type === 'death' && ev.kind !== 'tower') this.onDeath(ev);
  }

  // ---------- Einheiten ----------

  private makeView(e: Entity, now: number, withFx = true): FigView {
    const def = FIGURES[e.defId] ?? null;
    const key = figureTextureKey(e.defId, e.team);
    const size = this.unitSize(e.radius, e.kind === 'building');
    let body: Phaser.GameObjects.Image;
    let scale: number;
    let frame = '';
    if (def && this.scene.textures.exists(key)) {
      frame = figureFrameName('idle', 0);
      body = this.bodyPool.get(key, frame);
      scale = (size * def.cell) / body.frame.width;
    } else {
      // Rückfall: bisheriges Symbol
      body = this.bodyPool.get(`unit_${e.defId}_${e.team}`);
      scale = size / body.frame.width;
    }
    body.setScale(scale);
    const base = this.bodyPool.get(`fig_base_${e.team}`);
    base.setDisplaySize(size * (e.flying ? 0.85 : 1.05), size * (e.flying ? 0.38 : 0.48)).setDepth(90);
    if (e.flying) base.setAlpha(0.75);
    const v: FigView = { def, key, body, base, size, scale, frame, born: now, lastX: e.x, lastY: e.y, moveHold: 0, walkPhase: phaseOffset(e.id), off: phaseOffset(e.id + 7919), lean: 0 };
    this.views.set(e.id, v);
    if (withFx) this.spawnFx(e, v);
    return v;
  }

  private setFrame(v: FigView, anim: AnimName, index: number): void {
    const name = figureFrameName(anim, index);
    if (name !== v.frame) {
      v.frame = name;
      v.body.setFrame(name, false, false);
    }
  }

  private pickFrame(e: Entity, v: FigView, now: number, dt: number): void {
    const def = v.def;
    if (!def || !v.frame) return;
    const low = this.fx === 'low';
    if (this.simple) return this.setFrame(v, 'idle', 0);

    const moved = Math.hypot(e.x - v.lastX, e.y - v.lastY);
    if (moved > 0.0005) v.moveHold = 0.15;
    else v.moveHold = Math.max(0, v.moveHold - dt);

    let anim: AnimName = 'idle';
    let idx = 0;
    const idle = def.anims.idle;
    const walk = def.anims.walk;
    const atk = def.anims.attack;
    const p = e.deployTimer <= 0 && e.attacking ? attackProgress(e.cooldown, e.attackSpeed, this.fhd, def) : null;
    if (p !== null) {
      anim = 'attack';
      idx = frameAt(p, atk.frames);
    } else if (walk && v.moveHold > 0 && e.deployTimer <= 0) {
      anim = 'walk';
      if (walk.mode === 'time') v.walkPhase += dt / (walk.dur ?? 0.5);
      else v.walkPhase += moved / def.stride;
      idx = loopFrame(v.walkPhase, walk.frames);
    } else {
      idx = loopFrame(now / (idle.dur ?? 1.2) + v.off, idle.frames);
    }
    const n = anim === 'attack' ? atk.frames : anim === 'walk' ? walk!.frames : idle.frames;
    this.setFrame(v, anim, reducedFrame(idx, n, low));
  }

  /** Neigung zum Ziel beim Angriff (Bogenmaß). */
  private targetLean(e: Entity, v: FigView): number {
    if (!e.attacking || e.kind === 'building' || e.targetId === null || this.simple) return 0;
    const t = this.byId.get(e.targetId);
    if (!t) return 0;
    const dx = t.x - e.x;
    const dy = t.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    // kippt seitlich in Richtung Ziel (Kopf zum Ziel)
    return Math.max(-0.3, Math.min(0.3, (dx / d) * 0.3)) * (v.def ? 1 : 0);
  }

  render(m: Match, realDt: number): void {
    const now = m.time;
    const dt = this.lastTime < 0 ? 0 : Math.max(0, Math.min(0.1, now - this.lastTime));
    this.lastTime = now;
    this.watchFps(realDt);
    const { T, bars } = this.host;

    this.byId.clear();
    for (const e of m.entities) this.byId.set(e.id, e);

    const seen = new Set<number>();
    for (const e of m.entities) {
      if (e.kind === 'tower' || !e.alive) continue;
      seen.add(e.id);
      const v = this.views.get(e.id) ?? this.makeView(e, now);
      this.pickFrame(e, v, now, dt);
      v.lastX = e.x;
      v.lastY = e.y;

      const cx = this.host.sx(e.x);
      const cy = this.host.sy(e.y);
      const lift = e.flying ? T * 0.6 + Math.sin(now * 3 + v.off * 6) * T * 0.06 : 0;
      let x = cx;
      let y = cy - lift;
      // Zurückzucken bei Treffer (entgegen der Blickrichtung)
      const sinceHit = now - e.lastHitAt;
      if (sinceHit >= 0 && sinceHit < 0.14 && e.kind !== 'building') y += (e.team === 0 ? 1 : -1) * 3 * (1 - sinceHit / 0.14);

      v.body.setPosition(x, y).setDepth((e.flying ? 3000 : 100) + cy);
      v.body.setFlipX(e.facing < 0);
      v.lean += (this.targetLean(e, v) - v.lean) * Math.min(1, dt * 12);
      v.body.setRotation(v.lean);

      // Erscheinen: kurz aufploppen; während der Einsatzzeit halb durchsichtig
      const age = now - v.born;
      let s = age < 0.25 && !this.simple ? 0.55 + 0.45 * Phaser.Math.Easing.Back.Out(age / 0.25) : 1;
      if (e.deployTimer > 0) {
        v.body.setAlpha(0.55);
        s *= 0.92 + 0.08 * Math.sin(now * 12);
      } else v.body.setAlpha(1);
      v.body.setScale(v.scale * s);

      if (this.fx !== 'low' && sinceHit >= 0 && sinceHit < 0.08) v.body.setTintFill(0xffffff);
      else v.body.clearTint();

      v.base.setPosition(cx, cy + v.size * (e.flying ? 0.22 : 0.36));
      x = cx;

      // Lebensbalken
      if (!this.hpAlways && e.hp >= e.maxHp) continue;
      const bw = Math.max(24, v.size * 0.8);
      const by = y - v.size * 0.6 - 6;
      const frac = Math.max(0, e.hp / e.maxHp);
      bars.fillStyle(0x000000, 0.7);
      bars.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 6);
      bars.fillStyle(e.team === 0 ? 0x5aa8ff : 0xff5a4a, 1);
      bars.fillRect(x - bw / 2, by, bw * frac, 4);
    }
    for (const [id, v] of this.views) {
      if (!seen.has(id)) this.releaseView(id, v);
    }

    this.updateCorpses(dt);
    this.updateShots(m, dt);
    this.updateParticles(dt);
  }

  private releaseView(id: number, v: FigView): void {
    this.bodyPool.release(v.body);
    this.bodyPool.release(v.base);
    this.views.delete(id);
  }

  private watchFps(realDt: number): void {
    if (this.simple || this.fx !== 'low') return;
    if (this.warmup > 0) {
      this.warmup -= realDt;
      return;
    }
    const fps = this.scene.game.loop.actualFps;
    if (fps < LOW_FPS) this.slowFor += realDt;
    else this.slowFor = Math.max(0, this.slowFor - realDt * 0.5);
    if (this.slowFor > LOW_FPS_SECONDS) this.simple = true;
  }

  // ---------- Tod ----------

  private onDeath(ev: Extract<MatchEvent, { type: 'death' }>): void {
    let v = this.views.get(ev.id);
    if (v) this.views.delete(ev.id);
    else {
      // in derselben Logik-Runde erschienen und gestorben: Figur nachträglich anlegen
      const radius = this.match.config.units[ev.defId]?.radius ?? 0.5;
      const fake = { id: ev.id, defId: ev.defId, team: ev.team, kind: ev.kind, x: ev.x, y: ev.y, radius, flying: ev.flying } as Entity;
      v = this.makeView(fake, this.lastTime, false);
      this.views.delete(ev.id);
    }
    v.body.clearTint();
    v.body.setAlpha(1).setScale(v.scale);
    const lift = ev.flying ? this.host.T * 0.6 : 0;
    this.corpses.push({ v, age: 0, x: this.host.sx(ev.x), y: this.host.sy(ev.y), lift, fxDone: false, landed: !ev.flying });
  }

  private updateCorpses(dt: number): void {
    this.corpses = this.corpses.filter((c) => {
      const v = c.v;
      const def = v.def;
      c.age += dt;
      const death = def?.anims.death;
      const dur = death?.dur ?? 0.7;
      const total = dur + 0.25 + 0.4;
      // Boden-Markierung verblasst sofort
      v.base.setAlpha(Math.max(0, 1 - c.age / 0.3) * (c.lift > 0 ? 0.75 : 1));
      if (c.age >= total || (this.simple && c.age >= 0.3)) {
        this.bodyPool.release(v.body);
        this.bodyPool.release(v.base);
        return false;
      }
      if (this.simple) {
        // einfache Pose: nur kurz ausblenden
        v.body.setAlpha(Math.max(0, 1 - c.age / 0.3));
        return true;
      }
      const p = Math.min(1, c.age / dur);
      if (def && death && v.frame) this.setFrame(v, 'death', reducedFrame(frameAt(p, death.frames), death.frames, this.fx === 'low'));
      // Flieger stürzen ab
      let lift = 0;
      if (c.lift > 0) {
        const fall = Math.min(1, c.age / (dur * 0.7));
        lift = c.lift * (1 - fall * fall);
        if (fall >= 1 && !c.landed) {
          c.landed = true;
          this.burst('crash', c.x, c.y, v.size);
        }
      }
      v.body.setPosition(c.x, c.y - lift).setDepth((c.lift > 0 ? 3000 : 100) + c.y);
      v.body.setRotation(v.lean * (1 - p));
      if (c.age > dur + 0.25) v.body.setAlpha(Math.max(0, 1 - (c.age - dur - 0.25) / 0.4));
      if (!c.fxDone && def && p >= DEATH_FX_AT[def.deathFx]) {
        c.fxDone = true;
        if (def.deathFx !== 'crash') this.burst(def.deathFx, c.x, c.y, v.size);
      }
      return true;
    });
  }

  // ---------- Partikel ----------

  private particle(tex: string, x: number, y: number, sizePx: number, o: Partial<Omit<Particle, 'img' | 'base'>> & { tint?: number; add?: boolean; depth?: number }): void {
    if (this.simple || this.particles.length >= MAX_PARTICLES[this.fx]) return;
    const img = this.fxPool.get(tex);
    if (o.tint !== undefined) img.setTint(o.tint);
    if (o.add) img.setBlendMode(Phaser.BlendModes.ADD);
    const base = sizePx / img.frame.width;
    const life = o.life ?? 0.5;
    const p: Particle = {
      img,
      x,
      y,
      z: o.z ?? 0,
      vx: o.vx ?? 0,
      vy: o.vy ?? 0,
      vz: o.vz ?? 0,
      g: o.g ?? 0,
      life,
      max: life,
      vr: o.vr ?? 0,
      base,
      s0: o.s0 ?? 1,
      s1: o.s1 ?? 1,
      a0: o.a0 ?? 1,
      bounce: o.bounce ?? false,
      ground: o.ground ?? false,
    };
    img.setRotation(o.vr ? Math.random() * Math.PI * 2 : 0);
    img.setDepth(o.depth ?? 4250);
    this.particles.push(p);
    this.drawParticle(p);
  }

  private drawParticle(p: Particle): void {
    const k = 1 - p.life / p.max;
    p.img.setPosition(p.x, p.y - p.z);
    p.img.setScale(p.base * (p.s0 + (p.s1 - p.s0) * k));
    p.img.setAlpha(p.a0 * Math.min(1, p.life / (p.max * 0.4)));
    if (p.ground) p.img.setDepth(100 + p.y);
  }

  private updateParticles(dt: number): void {
    if (dt <= 0) return;
    let w = 0;
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) {
        this.fxPool.release(p.img);
        continue;
      }
      p.vz -= p.g * dt;
      p.z += p.vz * dt;
      if (p.z < 0) {
        p.z = 0;
        if (p.bounce && p.vz < -40) {
          p.vz = -p.vz * 0.3;
          p.vx *= 0.5;
          p.vy *= 0.5;
          p.vr *= 0.5;
        } else {
          p.vz = 0;
          p.vx *= 0.8;
          p.vy *= 0.8;
          p.vr = 0;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.vr) p.img.rotation += p.vr * dt;
      this.drawParticle(p);
      this.particles[w++] = p;
    }
    this.particles.length = w;
  }

  private amount(medium: number, high: number): number {
    return this.fx === 'high' ? high : this.fx === 'medium' ? medium : 0;
  }

  private dust(x: number, y: number, n: number, size: number, spread = 1): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
      const sp = (30 + Math.random() * 30) * spread;
      this.particle('fxp_dust', x + Math.cos(a) * size * 0.15, y + Math.sin(a) * size * 0.06, size * 0.45, {
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.45,
        vz: 10 + Math.random() * 12,
        life: 0.45 + Math.random() * 0.25,
        s0: 0.6,
        s1: 1.5,
        a0: 0.75,
        depth: 4200,
      });
    }
  }

  private debris(tex: string, x: number, y: number, n: number, sizePx: number, power: number, tint?: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (30 + Math.random() * 60) * power;
      this.particle(tex, x, y, sizePx * (0.7 + Math.random() * 0.5), {
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.5,
        z: 6 + Math.random() * 10,
        vz: (90 + Math.random() * 90) * power,
        g: 560,
        vr: (Math.random() - 0.5) * 16,
        life: 0.85 + Math.random() * 0.3,
        bounce: true,
        ground: true,
        tint,
      });
    }
  }

  private spawnFx(e: Entity, v: FigView): void {
    if (this.fx === 'low' || this.simple) return;
    const x = this.host.sx(e.x);
    const y = this.host.sy(e.y) + v.size * 0.36;
    this.dust(x, y, this.amount(4, 6), v.size);
    if (this.fx === 'high') {
      for (let i = 0; i < 4; i++) {
        this.particle('fx_star', x + (Math.random() - 0.5) * v.size * 0.8, y - Math.random() * v.size * 0.6, v.size * 0.3, {
          vz: 30 + Math.random() * 40,
          life: 0.4 + Math.random() * 0.2,
          s0: 1,
          s1: 0.2,
          tint: 0xfff2a0,
          add: true,
        });
      }
    }
  }

  private burst(kind: DeathFx, x: number, groundCenterY: number, size: number): void {
    if (this.fx === 'low' || this.simple) return;
    const y = groundCenterY + size * 0.3;
    switch (kind) {
      case 'bones':
        this.debris('fxp_bone', x, y, this.amount(3, 6), size * 0.42, 1);
        this.dust(x, y, this.amount(2, 3), size * 0.8, 0.6);
        break;
      case 'slime':
        this.debris('fxp_slime', x, y - size * 0.15, this.amount(5, 10), size * 0.28, 1.25);
        this.dust(x, y, this.amount(0, 2), size, 0.6);
        break;
      case 'debris':
        this.debris('fxp_wood', x, y - size * 0.1, this.amount(3, 6), size * 0.34, 1.1);
        this.debris('fxp_stone', x, y - size * 0.1, this.amount(2, 3), size * 0.24, 0.9);
        this.dust(x, y, this.amount(3, 5), size, 0.8);
        break;
      case 'dust':
        this.dust(x, y, this.amount(4, 6), size, 0.8);
        break;
      case 'crash':
        this.dust(x, y, this.amount(5, 8), size * 1.1, 1.3);
        this.debris('fxp_stone', x, y, this.amount(0, 3), size * 0.18, 0.8);
        break;
    }
  }

  // ---------- Geschosse: Feueratem und Katapultstein ----------

  private muzzleOffset(src: Entity | undefined, kind: 'fire' | 'stone'): [number, number] {
    if (!src) return [0, 0];
    const v = this.views.get(src.id);
    const def = FIGURES[src.defId];
    const size = v?.size ?? this.unitSize(src.radius, src.kind === 'building');
    const lift = src.flying ? this.host.T * 0.6 : 0;
    const m = def?.muzzle ?? (kind === 'stone' ? [0, -50] : [0, 0]);
    return [m[0] * (src.facing < 0 ? -1 : 1) * (size / 100), m[1] * (size / 100) - lift];
  }

  private updateShots(m: Match, dt: number): void {
    const { T } = this.host;
    const live = new Set<number>();
    for (const p of m.projectiles) {
      if (!p.alive || !this.ownsProjectile(p)) continue;
      live.add(p.id);
      let s = this.shots.get(p.id);
      const dist = Math.hypot(p.tx - p.x, p.ty - p.y);
      if (!s) {
        const kind = p.visual === 'steinkatapult' ? 'stone' : 'fire';
        const big = p.visual === 'drache';
        const img = this.fxPool.get(kind === 'stone' ? 'proj_stone' : 'proj_fire');
        const sz = kind === 'stone' ? T * 0.7 : T * (big ? 0.85 : 0.6);
        img.setDisplaySize(sz, sz).setDepth(4000);
        let shadow: Phaser.GameObjects.Image | null = null;
        if (kind === 'stone') {
          shadow = this.fxPool.get('fx_circle');
          shadow.setTint(0x000000).setAlpha(0.3).setDisplaySize(T * 0.5, T * 0.22).setDepth(95);
        }
        const [ox, oy] = this.muzzleOffset(this.byId.get(p.sourceId), kind);
        s = { kind, img, shadow, d0: Math.max(0.01, dist), ox, oy, lastX: 0, lastY: 0, splash: p.splashRadius, big };
        this.shots.set(p.id, s);
      }
      const prog = Math.max(0, Math.min(1, 1 - dist / s.d0));
      const gx = this.host.sx(p.x);
      const gy = this.host.sy(p.y);
      if (s.kind === 'stone') {
        const h = Math.sin(Math.PI * prog) * Math.min(3, s.d0 * 0.35) * T;
        const x = gx + s.ox * (1 - prog);
        const y = gy + s.oy * (1 - prog) - h;
        s.img.setPosition(x, y).setRotation(s.img.rotation + dt * 9);
        s.shadow!.setPosition(gx, gy + T * 0.2).setAlpha(0.15 + 0.15 * (1 - Math.sin(Math.PI * prog)));
        s.lastX = gx;
        s.lastY = gy;
      } else {
        const x = gx + s.ox * (1 - prog);
        const y = gy + (s.oy * (1 - prog) - T * 0.3 * prog);
        s.img.setPosition(x, y).setRotation(Math.atan2(p.ty - p.y, p.tx - p.x));
        // Flammenspur vom Maul bis zur Flammenspitze
        const n = dt > 0 ? this.amount(1, 3) : 0;
        for (let i = 0; i < n; i++) {
          const k = Math.random() * 0.5;
          const px = x + (s.lastX ? (s.lastX - x) * k : 0);
          const py = y + (s.lastY ? (s.lastY - y) * k : 0);
          this.particle('fxp_flame', px + (Math.random() - 0.5) * 6, py + (Math.random() - 0.5) * 6, T * (s.big ? 0.9 : 0.65), {
            vx: (Math.random() - 0.5) * 30,
            vy: (Math.random() - 0.5) * 30,
            vz: 20,
            life: 0.22 + Math.random() * 0.12,
            s0: 0.9,
            s1: 0.3,
            a0: 0.9,
            tint: flameTint(),
          });
        }
        s.lastX = x;
        s.lastY = y;
      }
    }
    for (const [id, s] of this.shots) {
      if (live.has(id)) continue;
      this.impact(s);
      this.fxPool.release(s.img);
      if (s.shadow) this.fxPool.release(s.shadow);
      this.shots.delete(id);
    }
  }

  private impact(s: ShotView): void {
    if (this.fx === 'low' || this.simple || !s.lastX) return;
    const { T } = this.host;
    const d = Math.max(T, s.splash * 2 * T);
    if (s.kind === 'fire') {
      // Flächenschaden sichtbar: Flammenring in Größe des Wirkungsbereichs
      this.particle('fx_ring', s.lastX, s.lastY, d, { life: 0.32, s0: 0.35, s1: 1, a0: 0.9, tint: 0xff6a1a });
      const n = this.amount(3, 6);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * d * 0.4;
        this.particle('fxp_flame', s.lastX + Math.cos(a) * r, s.lastY + Math.sin(a) * r * 0.6, T * (s.big ? 1.1 : 0.8), {
          vz: 25 + Math.random() * 25,
          life: 0.3 + Math.random() * 0.15,
          s0: 0.6,
          s1: 1.2,
          a0: 0.9,
          tint: flameTint(),
        });
      }
      const e = this.amount(3, 6);
      for (let i = 0; i < e; i++) {
        const a = Math.random() * Math.PI * 2;
        this.particle('fxp_flame', s.lastX, s.lastY, T * 0.22, {
          vx: Math.cos(a) * 70,
          vy: Math.sin(a) * 35,
          vz: 60 + Math.random() * 60,
          g: 200,
          life: 0.45,
          s0: 1,
          s1: 0.4,
          tint: 0xffb030,
        });
      }
    } else {
      this.particle('fx_ring', s.lastX, s.lastY + T * 0.2, d, { life: 0.3, s0: 0.4, s1: 1, a0: 0.6, tint: 0xd8c8a0 });
      this.dust(s.lastX, s.lastY + T * 0.2, this.amount(3, 5), T * 1.6, 1.2);
      this.debris('fxp_stone', s.lastX, s.lastY + T * 0.2, this.amount(2, 4), T * 0.3, 0.9);
    }
  }

  destroy(): void {
    this.bodyPool.destroy();
    this.fxPool.destroy();
    this.views.clear();
    this.corpses = [];
    this.particles = [];
    this.shots.clear();
  }
}
