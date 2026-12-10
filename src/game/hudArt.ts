// Vorgerenderte Flächen für das Match-HUD (Zeit-Embed, Serien-Embed, Glas-Tafeln des Intros).
// Alles wird einmal als Textur gezeichnet; im Match wird nur die Textur gewechselt – kein Neuzeichnen pro Bild.
import Phaser from 'phaser';
import { canvasTexture, roundRectPath } from './art';

export type TimeState = 'normal' | 'warn' | 'ot';

const BORDER: Record<TimeState, string> = {
  normal: 'rgba(125,108,216,0.9)',
  warn: 'rgba(255,106,90,0.95)',
  ot: 'rgba(255,176,64,0.95)',
};

/** Halbtransparente, abgerundete Fläche im Menüstil (Navy/Violett, Goldkante oben). */
export function embedTexture(scene: Phaser.Scene, w: number, h: number, state: TimeState | string): string {
  const key = `hud_embed_${w}x${h}_${state}`;
  const border = state in BORDER ? BORDER[state as TimeState] : state;
  canvasTexture(scene, key, w, h, 2, (c) => {
    const r = Math.min(16, h / 2.5);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(30,36,88,0.78)');
    g.addColorStop(1, 'rgba(12,14,44,0.78)');
    c.fillStyle = g;
    roundRectPath(c, 1, 1, w - 2, h - 2, r);
    c.fill();
    // Glanz oben
    const hl = c.createLinearGradient(0, 0, 0, h * 0.5);
    hl.addColorStop(0, 'rgba(255,255,255,0.14)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = hl;
    roundRectPath(c, 3, 3, w - 6, h * 0.45, r - 2);
    c.fill();
    c.strokeStyle = border;
    c.lineWidth = 2;
    roundRectPath(c, 2, 2, w - 4, h - 4, r);
    c.stroke();
    // feine Goldlinie oben
    c.strokeStyle = 'rgba(232,182,74,0.7)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(w * 0.3, 3);
    c.lineTo(w * 0.7, 3);
    c.stroke();
  });
  return key;
}

/** Glas-Tafel für das Match-Intro. */
export function glassTexture(scene: Phaser.Scene, w: number, h: number, border: string): string {
  const key = `hud_glass_${w}x${h}_${border}`;
  canvasTexture(scene, key, w, h, 1.5, (c) => {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(60,70,150,0.55)');
    g.addColorStop(0.5, 'rgba(24,28,80,0.6)');
    g.addColorStop(1, 'rgba(14,16,50,0.7)');
    c.fillStyle = g;
    roundRectPath(c, 2, 2, w - 4, h - 4, 24);
    c.fill();
    const hl = c.createLinearGradient(0, 0, 0, h * 0.4);
    hl.addColorStop(0, 'rgba(255,255,255,0.22)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = hl;
    roundRectPath(c, 6, 6, w - 12, h * 0.38, 20);
    c.fill();
    c.strokeStyle = border;
    c.lineWidth = 3;
    roundRectPath(c, 3, 3, w - 6, h - 6, 23);
    c.stroke();
  });
  return key;
}
