// Anzeige der Feuer- und Fass-Partikel (logic/fx/fireParticles.ts). Die weichen Partikel-Bilder werden einmal
// in einen Atlas vorgezeichnet; jedes Pool-Partikel hat genau ein Bild (feste Zahl, kein Speicherwachstum).
import Phaser from 'phaser';
import { FireParticles, particleLook, type FxQuality, type PKind } from '../logic/fx/fireParticles';

export interface FireFxHost {
  T: number;
  sx(x: number): number;
  sy(y: number): number;
}

const ATLAS = 'fx_soft_atlas';
const CELL = 64;
const FRAME_OF: Record<PKind, string> = {
  core: 'glow',
  flame: 'puff',
  smoke: 'puff',
  spark: 'spark',
  ember: 'spark',
  ring: 'ring',
  splinter: 'splinter',
  scorch: 'scorch',
  light: 'glow',
};
const ADD: ReadonlySet<PKind> = new Set(['core', 'flame', 'spark', 'ember', 'light']);
const GROUND: ReadonlySet<PKind> = new Set(['scorch', 'light', 'ring']);

/** Zeichnet den Atlas einmal (weiß, wird per Tint eingefärbt). */
export function ensureFxAtlas(scene: Phaser.Scene): void {
  if (scene.textures.exists(ATLAS)) return;
  const names = ['glow', 'puff', 'spark', 'ring', 'splinter', 'scorch'];
  const tex = scene.textures.createCanvas(ATLAS, CELL * names.length, CELL);
  if (!tex) return;
  const c = tex.getContext();
  const h = CELL / 2;
  const radial = (cx: number, cy: number, r: number, stops: [number, string][]) => {
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, r);
    for (const [o, col] of stops) g.addColorStop(o, col);
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fill();
  };
  // weicher Lichtpunkt
  radial(h, h, h, [
    [0, 'rgba(255,255,255,1)'],
    [0.35, 'rgba(255,255,255,0.55)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  // unregelmäßige weiche Fläche (Flamme, Rauch): mehrere überlagerte Kreise
  const ox = CELL;
  const blobs: [number, number, number][] = [
    [0, 0, 0.62],
    [-0.28, -0.12, 0.42],
    [0.26, -0.2, 0.4],
    [0.1, 0.26, 0.38],
    [-0.2, 0.22, 0.32],
  ];
  for (const [bx, by, br] of blobs)
    radial(ox + h + bx * h, h + by * h, br * h, [
      [0, 'rgba(255,255,255,0.55)'],
      [0.6, 'rgba(255,255,255,0.3)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
  // Funke
  radial(CELL * 2 + h, h, h * 0.5, [
    [0, 'rgba(255,255,255,1)'],
    [0.5, 'rgba(255,255,255,0.8)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  // Druckwellenring
  const rg = c.createRadialGradient(CELL * 3 + h, h, h * 0.55, CELL * 3 + h, h, h);
  rg.addColorStop(0, 'rgba(255,255,255,0)');
  rg.addColorStop(0.55, 'rgba(255,255,255,0.9)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = rg;
  c.fillRect(CELL * 3, 0, CELL, CELL);
  // Holzsplitter
  c.fillStyle = 'rgba(255,255,255,1)';
  c.beginPath();
  c.moveTo(CELL * 4 + 8, h - 5);
  c.lineTo(CELL * 4 + CELL - 6, h - 3);
  c.lineTo(CELL * 4 + CELL - 14, h + 5);
  c.lineTo(CELL * 4 + 12, h + 4);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(0,0,0,0.25)';
  c.fillRect(CELL * 4 + 14, h, CELL - 30, 2);
  // Brandfleck (unregelmäßig)
  for (const [bx, by, br] of blobs)
    radial(CELL * 5 + h + bx * h * 0.8, h + by * h * 0.5, br * h * 1.1, [
      [0, 'rgba(255,255,255,0.6)'],
      [0.7, 'rgba(255,255,255,0.35)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
  names.forEach((n, i) => tex.add(n, 0, i * CELL, 0, CELL, CELL));
  tex.refresh();
}

export class FireFxLayer {
  readonly sim: FireParticles;
  private imgs: (Phaser.GameObjects.Image | null)[];
  private kinds: (PKind | null)[];

  constructor(
    private scene: Phaser.Scene,
    private host: FireFxHost,
    quality: FxQuality,
  ) {
    ensureFxAtlas(scene);
    this.sim = new FireParticles();
    this.sim.quality = quality;
    this.imgs = new Array(this.sim.pool.length).fill(null);
    this.kinds = new Array(this.sim.pool.length).fill(null);
  }

  render(dt: number): void {
    this.sim.update(dt);
    const { T } = this.host;
    const pool = this.sim.pool;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      let img = this.imgs[i];
      if (!p.active) {
        if (img && img.visible) img.setVisible(false);
        continue;
      }
      if (!img) img = this.imgs[i] = this.scene.add.image(0, 0, ATLAS, 'glow').setVisible(false);
      if (this.kinds[i] !== p.kind) {
        this.kinds[i] = p.kind;
        img.setFrame(FRAME_OF[p.kind]);
        img.setBlendMode(ADD.has(p.kind) ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
      }
      const look = particleLook(p);
      const x = this.host.sx(p.x);
      const gy = this.host.sy(p.y);
      img.setPosition(x, gy - p.z * T);
      // Bodenflächen flach (perspektivisch gestaucht)
      const flat = GROUND.has(p.kind) ? 0.55 : 1;
      img.setScale((look.sx * T) / CELL, (look.sy * T * flat) / CELL);
      img.setRotation(GROUND.has(p.kind) && p.kind !== 'scorch' ? 0 : p.rot);
      img.setTint(p.tint);
      img.setAlpha(Math.max(0, Math.min(1, look.alpha)));
      img.setDepth(p.kind === 'scorch' ? 92 : p.kind === 'light' ? 94 : p.kind === 'ring' ? 96 : p.kind === 'splinter' ? 100 + gy : 4300 + (p.kind === 'smoke' ? 0 : 5));
      img.setVisible(true);
    }
  }

  destroy(): void {
    for (const img of this.imgs) img?.destroy();
    this.imgs.fill(null);
    this.sim.clear();
  }
}
