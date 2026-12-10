// Abspielen einer vorgezeichneten Figur außerhalb des Matches (Kartensammlung).
// Gleiches Zeitverhalten wie im Match (timing.ts), nur mit simuliertem Angriffstakt.

import type Phaser from 'phaser';
import type { UnitDef } from '../logic/types';
import { figureFrameName } from './figures/bake';
import { attackProgress, frameAt, loopFrame, reducedFrame } from './figures/timing';
import type { AnimName, FigureDef } from './figures/types';

export type PreviewMode = 'idle' | 'walk' | 'attack' | 'death';

/** Pause nach der Todesanimation, bevor sie erneut abläuft (s). */
const DEATH_HOLD = 1.0;

export class FigurePlayer {
  mode: PreviewMode = 'idle';
  private time = 0;
  private phase = 0;
  private cooldown = 0;
  private deathAge = 0;
  private frame = '';

  constructor(
    readonly img: Phaser.GameObjects.Image,
    readonly def: FigureDef,
    private unit: UnitDef,
    private firstHitDelayFactor: number,
    private offset: number,
    private low: boolean,
  ) {
    this.show('idle', 0);
  }

  setMode(mode: PreviewMode): void {
    this.mode = mode;
    this.time = 0;
    this.phase = 0;
    this.deathAge = 0;
    // wie beim Eintritt in den Kampf: erster Schlag nach attackSpeed * firstHitDelayFactor
    this.cooldown = this.unit.attackSpeed * this.firstHitDelayFactor;
  }

  /** Fortschreiben; true genau im Moment des Treffers (Schaden). */
  update(dt: number): boolean {
    this.time += dt;
    const def = this.def;
    let impact = false;
    switch (this.mode) {
      case 'walk': {
        const walk = def.anims.walk;
        if (!walk) {
          this.idle();
          break;
        }
        if (walk.mode === 'time') this.phase += dt / (walk.dur ?? 0.5);
        else this.phase += (this.unit.speed * dt) / def.stride;
        this.show('walk', loopFrame(this.phase, walk.frames), walk.frames);
        break;
      }
      case 'attack': {
        this.cooldown -= dt;
        if (this.cooldown <= 0) {
          this.cooldown += this.unit.attackSpeed;
          impact = true;
        }
        const p = attackProgress(this.cooldown, this.unit.attackSpeed, this.firstHitDelayFactor, def);
        if (p === null) this.idle();
        else this.show('attack', frameAt(p, def.anims.attack.frames), def.anims.attack.frames);
        break;
      }
      case 'death': {
        const death = def.anims.death;
        const dur = death.dur ?? 0.7;
        this.deathAge += dt;
        if (this.deathAge > dur + DEATH_HOLD) this.deathAge = 0;
        this.show('death', frameAt(Math.min(1, this.deathAge / dur), death.frames), death.frames);
        break;
      }
      default:
        this.idle();
    }
    return impact;
  }

  private idle(): void {
    const idle = this.def.anims.idle;
    this.show('idle', loopFrame(this.time / (idle.dur ?? 1.2) + this.offset, idle.frames), idle.frames);
  }

  private show(anim: AnimName, index: number, frames = 0): void {
    const name = figureFrameName(anim, frames ? reducedFrame(index, frames, this.low) : index);
    if (name === this.frame) return;
    this.frame = name;
    this.img.setFrame(name, false, false);
  }
}
