// Gemeinsame Farben, Schriften und UI-Bausteine (Buttons, Panels, Texte).
import Phaser from 'phaser';
import { playSound, unlockAudio } from './sound';

export const W = 720;
export const H = 1280;
/** Interne Auflösung = logische Größe * RENDER_SCALE (für scharfe Darstellung auf Handys). */
export const RENDER_SCALE = 1.5;

export const C = {
  bg: 0x120f18,
  bg2: 0x1c1724,
  panel: 0x251f30,
  panelLight: 0x332a42,
  border: 0x4a3d5c,
  bone: 0xe8dcc0,
  gold: 0xd9a441,
  goldDark: 0x8a6420,
  player: 0x4a8fe0,
  playerDark: 0x24508c,
  enemy: 0xd9504a,
  enemyDark: 0x8c2a24,
  mana: 0xb04ae0,
  manaDark: 0x3a1850,
  good: 0x5cc46a,
  bad: 0xe0504a,
  text: '#efe6d2',
  textDim: '#a89cb8',
  textGold: '#f0c060',
};

export const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
export const FONT_TITLE = 'Georgia, "Times New Roman", serif';

export function txt(
  scene: Phaser.Scene,
  x: number,
  y: number,
  s: string,
  size = 24,
  color: string = C.text,
  opts: { bold?: boolean; title?: boolean; stroke?: boolean; wrap?: number; align?: string; origin?: [number, number] } = {},
): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, s, {
    fontFamily: opts.title ? FONT_TITLE : FONT,
    fontSize: `${size}px`,
    color,
    fontStyle: opts.bold === false ? 'normal' : 'bold',
    align: opts.align ?? 'center',
    stroke: opts.stroke ? '#000000' : undefined,
    strokeThickness: opts.stroke ? Math.max(3, Math.round(size / 6)) : 0,
    wordWrap: opts.wrap ? { width: opts.wrap, useAdvancedWrap: true } : undefined,
    resolution: 2,
  });
  const o = opts.origin ?? [0.5, 0.5];
  t.setOrigin(o[0], o[1]);
  return t;
}

export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, color = C.panel, radius = 16, border = C.border): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35);
  g.fillRoundedRect(x + 3, y + 5, w, h, radius);
  g.fillStyle(color, 1);
  g.fillRoundedRect(x, y, w, h, radius);
  g.lineStyle(2, border, 1);
  g.strokeRoundedRect(x, y, w, h, radius);
  return g;
}

export interface Button extends Phaser.GameObjects.Container {
  setLabel(s: string): void;
  setEnabled(on: boolean): void;
  setColor(c: number): void;
}

export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  onClick: () => void,
  opts: { color?: number; size?: number; textColor?: string; sub?: string } = {},
): Button {
  const cont = scene.add.container(x, y) as Button;
  const g = scene.add.graphics();
  let color = opts.color ?? C.panelLight;
  let enabled = true;
  const draw = (pressed: boolean) => {
    g.clear();
    g.fillStyle(0x000000, 0.4);
    g.fillRoundedRect(-w / 2 + 2, -h / 2 + (pressed ? 2 : 6), w, h, 14);
    g.fillStyle(enabled ? color : 0x3a3540, 1);
    g.fillRoundedRect(-w / 2, -h / 2 + (pressed ? 3 : 0), w, h, 14);
    g.fillStyle(0xffffff, enabled ? 0.12 : 0.04);
    g.fillRoundedRect(-w / 2 + 4, -h / 2 + (pressed ? 7 : 4), w - 8, h * 0.4, 10);
    g.lineStyle(2, enabled ? C.gold : 0x55505a, enabled ? 0.8 : 0.5);
    g.strokeRoundedRect(-w / 2, -h / 2 + (pressed ? 3 : 0), w, h, 14);
  };
  draw(false);
  const t = txt(scene, 0, opts.sub ? -10 : 0, label, opts.size ?? 28, opts.textColor ?? C.text, { stroke: true });
  cont.add([g, t]);
  let sub: Phaser.GameObjects.Text | null = null;
  if (opts.sub) {
    sub = txt(scene, 0, 18, opts.sub, 16, C.textDim, { bold: false });
    cont.add(sub);
  }
  cont.setSize(w, h);
  cont.setInteractive(new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h), Phaser.Geom.Rectangle.Contains);
  let down = false;
  cont.on('pointerdown', () => {
    if (!enabled) return;
    unlockAudio();
    down = true;
    draw(true);
    t.y = (opts.sub ? -10 : 0) + 3;
  });
  const release = () => {
    down = false;
    draw(false);
    t.y = opts.sub ? -10 : 0;
  };
  cont.on('pointerout', release);
  cont.on('pointerup', () => {
    if (!down || !enabled) return;
    release();
    playSound('click');
    onClick();
  });
  cont.setLabel = (s: string) => t.setText(s);
  cont.setEnabled = (on: boolean) => {
    enabled = on;
    t.setAlpha(on ? 1 : 0.5);
    draw(false);
  };
  cont.setColor = (c: number) => {
    color = c;
    draw(false);
  };
  return cont;
}

/** Basis für alle Szenen: Kamera-Zoom für scharfe Darstellung und Zurück-Taste. */
export abstract class BaseScene extends Phaser.Scene {
  protected setupCamera(): void {
    const cam = this.cameras.main;
    cam.setZoom(RENDER_SCALE);
    cam.centerOn(W / 2, H / 2);
    cam.setBackgroundColor(C.bg);
  }

  /** Wird bei der Android-Zurück-Taste aufgerufen. */
  onBack(): void {}

  protected drawBackdrop(): void {
    const g = this.add.graphics();
    g.fillGradientStyle(0x1e1828, 0x1e1828, 0x0c0a10, 0x0c0a10, 1);
    g.fillRect(0, 0, W, H);
    // dezente Steinfugen
    g.lineStyle(1, 0xffffff, 0.025);
    for (let y = 0; y < H; y += 48) {
      g.lineBetween(0, y, W, y);
      for (let x = (y / 48) % 2 ? 0 : 40; x < W; x += 80) g.lineBetween(x, y, x, y + 48);
    }
  }
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
