// Fähigkeitsknöpfe der Helden im Match: runde Knöpfe am rechten Rand über der Kartenleiste
// (der Chat-Knopf bleibt allein links). Ein Knopf je Held auf dem Feld in Platzierungsreihenfolge.
// Ladering zeigt die Aufladung, bei Bereitschaft leuchtet der Knopf; Tippen während des Ladens wackelt.
import Phaser from 'phaser';
import type { Entity } from '../logic/combat';
import { heroCharge, heroReady } from '../logic/heroAbility';
import type { Match } from '../logic/match';
import { getProgressionConfig } from '../logic/progress/progressionConfig';
import { FIGURES } from './figures';
import { figureFrameName, figureTextureKey } from './figures/bake';
import { playSound, unlockAudio } from './sound';

interface Slot {
  c: Phaser.GameObjects.Container;
  icon: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics;
  glow: Phaser.GameObjects.Image;
  id: number | null;
  shown: number;
  y: number;
}

export interface HeroHudOptions {
  /** Mitte der Knöpfe (x) und unterster Knopf (y) */
  x: number;
  bottom: number;
  radius: number;
  depth: number;
  onUse: (id: number) => boolean;
}

export class HeroHud {
  private slots: Slot[] = [];
  private r: number;

  constructor(
    private scene: Phaser.Scene,
    private o: HeroHudOptions,
  ) {
    const r = (this.r = o.radius);
    const n = getProgressionConfig().heroes.maxButtons;
    for (let i = 0; i < n; i++) {
      const y = o.bottom - i * (r * 2 + 10);
      const c = scene.add.container(o.x, y).setDepth(o.depth).setVisible(false);
      const glow = scene.add.image(0, 0, 'fx_circle').setTint(0xffd36a).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(r * 2.7, r * 2.7).setAlpha(0);
      const bg = scene.add.graphics();
      bg.fillStyle(0x05060f, 0.55);
      bg.fillCircle(0, 3, r + 2);
      bg.fillStyle(0x2a2440, 1);
      bg.fillCircle(0, 0, r);
      bg.fillStyle(0x3d3560, 1);
      bg.fillCircle(0, -r * 0.18, r * 0.82);
      bg.lineStyle(3, 0xb08a3a, 1);
      bg.strokeCircle(0, 0, r);
      const icon = scene.add.image(0, 2, 'fx_circle').setDisplaySize(r * 1.6, r * 1.6);
      const crown = scene.add.image(0, -r * 0.78, 'fx_herocrown').setDisplaySize(r * 0.8, r * 0.6);
      const ring = scene.add.graphics();
      c.add([glow, bg, icon, ring, crown]);
      c.setSize(r * 2, r * 2);
      c.setInteractive(new Phaser.Geom.Circle(r, r, r + 6), Phaser.Geom.Circle.Contains);
      const slot: Slot = { c, icon, ring, glow, id: null, shown: -1, y };
      c.on('pointerdown', () => this.tap(slot));
      this.slots.push(slot);
    }
  }

  /** Liegt der Punkt auf einem sichtbaren Knopf? (Damit das Feld den Tipp nicht bekommt.) */
  blocks(x: number, y: number): boolean {
    for (const s of this.slots) {
      if (s.c.visible && Math.hypot(x - this.o.x, y - s.y) <= this.r + 8) return true;
    }
    return false;
  }

  private tap(s: Slot): void {
    unlockAudio();
    if (s.id === null) return;
    if (!this.o.onUse(s.id)) {
      // noch nicht bereit: kurzes Wackeln
      this.scene.tweens.killTweensOf(s.c);
      s.c.x = this.o.x;
      this.scene.tweens.add({ targets: s.c, x: this.o.x + 6, duration: 45, yoyo: true, repeat: 3, onComplete: () => (s.c.x = this.o.x) });
      playSound('error');
    }
  }

  update(m: Match, now: number): void {
    const heroes: Entity[] = m.heroes(0).slice(0, this.slots.length);
    this.slots.forEach((s, i) => {
      const e = heroes[i];
      if (!e) {
        if (s.c.visible) s.c.setVisible(false);
        s.id = null;
        return;
      }
      if (s.id !== e.id) {
        s.id = e.id;
        s.shown = -1;
        const key = figureTextureKey(e.defId, 0);
        // Figurenbilder haben Rand für Animationen: mit dem Zellfaktor vergrößern
        const cell = FIGURES[e.defId]?.cell ?? 1;
        if (this.scene.textures.exists(key)) s.icon.setTexture(key, figureFrameName('idle', 0));
        s.icon.setDisplaySize(this.r * 1.55 * cell, this.r * 1.55 * cell);
        s.c.setVisible(true).setScale(0.6);
        this.scene.tweens.add({ targets: s.c, scale: 1, duration: 220, ease: 'Back.Out' });
      }
      const ready = heroReady(e);
      const charge = ready ? 1 : Math.max(0, Math.min(1, heroCharge(e)));
      // Ring nur neu zeichnen, wenn sich die Anzeige sichtbar ändert
      const q = ready ? 2 : Math.round(charge * 60) / 60;
      if (q !== s.shown) {
        s.shown = q;
        s.ring.clear();
        s.ring.lineStyle(5, 0x05060f, 0.6);
        s.ring.strokeCircle(0, 0, this.r - 3);
        if (charge > 0) {
          s.ring.lineStyle(5, ready ? 0xffd36a : 0x8fb8ff, 1);
          s.ring.beginPath();
          s.ring.arc(0, 0, this.r - 3, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2, false);
          s.ring.strokePath();
        }
        s.icon.setAlpha(ready ? 1 : 0.55);
      }
      s.glow.setAlpha(ready ? 0.45 + 0.25 * Math.sin(now * 6) : 0);
    });
  }

  setShown(on: boolean): void {
    for (const s of this.slots) if (!on) s.c.setVisible(false);
    if (!on) for (const s of this.slots) s.id = null;
  }
}
