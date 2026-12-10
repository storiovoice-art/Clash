// Atmosphärischer Menü-Hintergrund: Mittelalter-Nachtszene in Schichten mit sanfter Parallax,
// Nebel, Fledermäusen und Glühwürmchen. Läuft nur im Menü; im Match wird die Szene gestoppt.
import Phaser from 'phaser';
import { SCENE_LAYERS } from '../art';
import { loadSave, type EffectsQuality } from '../storage';
import { H, RENDER_SCALE, W } from '../ui';

const MOON_X = 616;
const MOON_Y = 124;

interface Layer {
  img: Phaser.GameObjects.Image;
  baseX: number;
  amp: number;
  speed: number;
}

interface Bat {
  img: Phaser.GameObjects.Image;
  t: number;
  speed: number;
  y: number;
  dir: number;
  wobble: number;
}

interface Fly {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  phase: number;
  speed: number;
}

export class BackgroundScene extends Phaser.Scene {
  private layers: Layer[] = [];
  private fogs: { ts: Phaser.GameObjects.TileSprite; speed: number }[] = [];
  private bats: Bat[] = [];
  private flies: Fly[] = [];
  private stars: Phaser.GameObjects.Image[] = [];
  private moon!: Phaser.GameObjects.Image;
  private quality: EffectsQuality = 'high';
  private elapsed = 0;

  constructor() {
    super('Background');
  }

  create(): void {
    const cam = this.cameras.main;
    cam.setZoom(RENDER_SCALE);
    cam.centerOn(W / 2, H / 2);
    cam.setBackgroundColor('#050817');
    this.layers = [];
    this.fogs = [];
    this.bats = [];
    this.flies = [];
    this.stars = [];
    this.elapsed = 0;

    this.add.image(0, 0, 'bg_sky').setOrigin(0, 0);
    this.moon = this.add.image(MOON_X, MOON_Y, 'bg_moon').setDisplaySize(170, 170);

    // Funkelnde Sterne (zusätzlich zu den festen Sternen im Himmel)
    const rnd = new Phaser.Math.RandomDataGenerator(['sterne']);
    for (let i = 0; i < 14; i++) {
      const s = this.add.image(rnd.between(20, W - 20), rnd.between(30, 560), 'bg_star').setScale(rnd.realInRange(0.35, 0.7));
      s.setBlendMode(Phaser.BlendModes.ADD);
      s.setData('phase', rnd.realInRange(0, Math.PI * 2));
      s.setData('speed', rnd.realInRange(0.8, 2));
      this.stars.push(s);
    }

    const L = SCENE_LAYERS;
    const layer = (key: string, w: number, h: number, bottom: number, amp: number, speed: number) => {
      const img = this.add.image(W / 2, bottom - h / 2, key).setDisplaySize(w, h);
      this.layers.push({ img, baseX: W / 2, amp, speed });
    };
    layer('bg_far', L.far.w, L.far.h, 990, 8, 0.05);
    layer('bg_castle', L.castle.w, L.castle.h, 1070, 12, 0.07);
    this.addFog(905, 0.55, 9);
    layer('bg_mid', L.mid.w, L.mid.h, 1190, 18, 0.09);
    this.addFog(1060, 0.75, -14);

    // Glühwürmchen schweben zwischen den vorderen Schichten
    for (let i = 0; i < 16; i++) {
      const img = this.add.image(0, 0, 'bg_firefly').setBlendMode(Phaser.BlendModes.ADD).setScale(rnd.realInRange(0.45, 0.8));
      this.flies.push({ img, x: rnd.between(20, W - 20), y: rnd.between(900, 1250), phase: rnd.realInRange(0, 10), speed: rnd.realInRange(0.4, 1) });
    }
    layer('bg_near', L.near.w, L.near.h, H + 4, 26, 0.11);

    for (let i = 0; i < 4; i++) {
      const img = this.add.image(-100, 0, 'bg_bat').setDisplaySize(64, 32);
      this.bats.push({ img, t: rnd.realInRange(-1, 1), speed: rnd.realInRange(0.05, 0.09), y: rnd.between(160, 620), dir: i % 2 ? 1 : -1, wobble: rnd.realInRange(0, 6) });
    }

    this.applyQuality(loadSave().settings.effects);
    const onSettings = () => this.applyQuality(loadSave().settings.effects);
    this.game.events.on('settings-changed', onSettings);
    this.events.once('shutdown', () => this.game.events.off('settings-changed', onSettings));
    this.update(0, 0);
  }

  private addFog(y: number, alpha: number, speed: number): void {
    const ts = this.add.tileSprite(W / 2, y, W, SCENE_LAYERS.fog.h, 'bg_fog').setAlpha(alpha);
    this.fogs.push({ ts, speed });
  }

  /** Niedrig: ruhiges Standbild. Mittel: weniger Tiere. Hoch: alles. */
  private applyQuality(q: EffectsQuality): void {
    this.quality = q;
    const nBats = q === 'high' ? 4 : q === 'medium' ? 2 : 0;
    const nFlies = q === 'high' ? 16 : q === 'medium' ? 7 : 0;
    const nStars = q === 'high' ? 14 : q === 'medium' ? 6 : 0;
    this.bats.forEach((b, i) => b.img.setVisible(i < nBats));
    this.flies.forEach((f, i) => f.img.setVisible(i < nFlies));
    this.stars.forEach((s, i) => s.setVisible(i < nStars));
    if (q === 'low') {
      for (const l of this.layers) l.img.x = l.baseX;
      for (const s of this.stars) s.setAlpha(0.8);
    }
  }

  update(_time: number, delta: number): void {
    if (this.quality === 'low') return;
    const dt = Math.min(delta, 50) / 1000;
    this.elapsed += dt;
    const t = this.elapsed;

    for (const l of this.layers) l.img.x = l.baseX + Math.sin(t * l.speed * Math.PI * 2 * 0.5) * l.amp;
    for (const f of this.fogs) f.ts.tilePositionX += f.speed * dt;
    this.moon.y = MOON_Y + Math.sin(t * 0.35) * 5;

    for (const s of this.stars) {
      if (!s.visible) continue;
      s.setAlpha(0.35 + 0.65 * Math.abs(Math.sin(t * s.getData('speed') + s.getData('phase'))));
    }
    for (const f of this.flies) {
      if (!f.img.visible) continue;
      f.phase += dt * f.speed;
      f.img.setPosition(f.x + Math.sin(f.phase * 1.3) * 34 + Math.sin(f.phase * 0.37) * 50, f.y + Math.cos(f.phase * 0.9) * 26);
      f.img.setAlpha(0.25 + 0.75 * Math.max(0, Math.sin(f.phase * 2.1)));
    }
    for (const b of this.bats) {
      if (!b.img.visible) continue;
      b.t += dt * b.speed;
      if (b.t > 1.3) {
        b.t = -0.3;
        b.y = Phaser.Math.Between(160, 620);
        b.dir = -b.dir;
      }
      const x = b.dir > 0 ? -60 + b.t * (W + 120) : W + 60 - b.t * (W + 120);
      b.img.setPosition(x, b.y + Math.sin(b.t * 9 + b.wobble) * 30);
      b.img.setFlipX(b.dir < 0);
      // Flügelschlag
      b.img.scaleY = (32 / this.textures.get('bg_bat').getSourceImage().height) * (0.35 + 0.65 * Math.abs(Math.sin(t * 14 + b.wobble)));
    }
  }
}
