// Trophäen je Prestige (Bronze, Silber, Gold, Kristall) mit eingraviertem Turniernamen – per Code gezeichnet.
import Phaser from 'phaser';
import { canvasTexture } from './art';
import { FONT } from './ui';

type Ctx = CanvasRenderingContext2D;

const METAL: Record<number, { light: string; mid: string; dark: string; plate: string; engrave: string }> = {
  1: { light: '#f0b888', mid: '#b86e3a', dark: '#5e3216', plate: '#3a2414', engrave: '#f0c49a' },
  2: { light: '#ffffff', mid: '#bcc4d4', dark: '#5e6678', plate: '#2c3040', engrave: '#e8ecf6' },
  3: { light: '#fff4b0', mid: '#e8b64a', dark: '#7a4c0c', plate: '#3a2608', engrave: '#ffe08a' },
  4: { light: '#f0feff', mid: '#8ae0ff', dark: '#2a5c8a', plate: '#10284a', engrave: '#c8f4ff' },
};

export const TROPHY_W = 160;
export const TROPHY_H = 220;

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

function star(c: Ctx, x: number, y: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
}

/** Zeichnet eine Trophäe in eine Fläche von 160 x 220. */
export function drawTrophy(c: Ctx, prestige: number, name: string): void {
  const m = METAL[prestige] ?? METAL[1];
  const cx = 80;
  const metal = (x0: number, x1: number) => {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, m.dark);
    g.addColorStop(0.3, m.light);
    g.addColorStop(0.55, m.mid);
    g.addColorStop(1, m.dark);
    return g;
  };
  c.lineJoin = 'round';
  // Schatten
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath();
  c.ellipse(cx, 212, 62, 7, 0, 0, Math.PI * 2);
  c.fill();
  // Henkel
  c.strokeStyle = m.mid;
  c.lineWidth = 9;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(cx + s * 42, 42);
    c.bezierCurveTo(cx + s * 78, 40, cx + s * 74, 96, cx + s * 30, 104);
    c.stroke();
  }
  c.strokeStyle = m.dark;
  c.lineWidth = 2;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(cx + s * 42, 46);
    c.bezierCurveTo(cx + s * 72, 46, cx + s * 68, 94, cx + s * 30, 100);
    c.stroke();
  }
  // Kelch
  c.fillStyle = metal(cx - 50, cx + 50);
  c.beginPath();
  c.moveTo(cx - 50, 30);
  c.lineTo(cx + 50, 30);
  c.bezierCurveTo(cx + 50, 90, cx + 30, 116, cx + 10, 122);
  c.lineTo(cx - 10, 122);
  c.bezierCurveTo(cx - 30, 116, cx - 50, 90, cx - 50, 30);
  c.closePath();
  c.fill();
  c.strokeStyle = m.dark;
  c.lineWidth = 2.5;
  c.stroke();
  // Rand
  c.fillStyle = m.light;
  c.beginPath();
  c.ellipse(cx, 30, 50, 7, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = m.dark;
  c.beginPath();
  c.ellipse(cx, 31, 44, 4.5, 0, 0, Math.PI * 2);
  c.fill();
  // Kristall: Facetten
  if (prestige === 4) {
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 1.5;
    for (const [x0, y0, x1, y1] of [
      [cx - 40, 40, cx - 8, 118],
      [cx - 18, 36, cx + 6, 120],
      [cx + 12, 36, cx + 34, 100],
      [cx - 48, 64, cx + 46, 64],
    ]) {
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    }
  }
  // Sterne nach Prestige
  c.fillStyle = m.light;
  for (let i = 0; i < prestige; i++) star(c, cx + (i - (prestige - 1) / 2) * 20, 70, 8);
  // Glanz
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.beginPath();
  c.ellipse(cx - 28, 62, 6, 22, 0.2, 0, Math.PI * 2);
  c.fill();
  // Stiel und Knauf
  c.fillStyle = metal(cx - 12, cx + 12);
  c.fillRect(cx - 7, 120, 14, 26);
  c.beginPath();
  c.ellipse(cx, 134, 14, 7, 0, 0, Math.PI * 2);
  c.fill();
  // Sockel mit Gravur-Schild
  c.fillStyle = metal(cx - 40, cx + 40);
  c.beginPath();
  c.moveTo(cx - 30, 146);
  c.lineTo(cx + 30, 146);
  c.lineTo(cx + 40, 158);
  c.lineTo(cx - 40, 158);
  c.closePath();
  c.fill();
  c.fillStyle = m.plate;
  c.fillRect(cx - 56, 158, 112, 48);
  c.strokeStyle = m.mid;
  c.lineWidth = 3;
  c.strokeRect(cx - 56, 158, 112, 48);
  // Gravur (bis zu zwei Zeilen)
  c.fillStyle = m.engrave;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const words = name.split(' ');
  const lines: string[] = [];
  let line = '';
  c.font = `bold 12px ${FONT}`;
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (c.measureText(t).width > 100 && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, 3);
  const size = shown.length > 2 ? 10 : 12;
  c.font = `bold ${size}px ${FONT}`;
  shown.forEach((l, i) => c.fillText(l, cx, 182 + (i - (shown.length - 1) / 2) * (size + 2), 104));
  // Krone auf Gold und Kristall
  if (prestige >= 3) {
    c.fillStyle = m.mid;
    c.beginPath();
    c.moveTo(cx - 16, 24);
    c.lineTo(cx - 16, 8);
    c.lineTo(cx - 8, 16);
    c.lineTo(cx, 4);
    c.lineTo(cx + 8, 16);
    c.lineTo(cx + 16, 8);
    c.lineTo(cx + 16, 24);
    c.closePath();
    c.fill();
    c.strokeStyle = m.dark;
    c.lineWidth = 1.5;
    c.stroke();
  }
}

/** Vorgerenderte Trophäen-Textur (einmal je Prestige und Name). */
export function trophyTexture(scene: Phaser.Scene, prestige: number, name: string): string {
  const key = `trophy_${prestige}_${hash(name)}`;
  canvasTexture(scene, key, TROPHY_W, TROPHY_H, 2, (c) => drawTrophy(c, prestige, name));
  return key;
}
