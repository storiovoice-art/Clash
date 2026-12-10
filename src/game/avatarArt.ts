// Selbst gezeichnete Avatare und Team-Embleme (Canvas 2D). Einmal in eine Textur gezeichnet und wiederverwendet.
import Phaser from 'phaser';
import { getArenaConfig } from '../logic/ladder/arenaConfig';
import { avatarKey, emblemKey, type AvatarData, type EmblemData } from '../logic/ladder/identity';
import { canvasTexture, roundRectPath } from './art';

type Ctx = CanvasRenderingContext2D;

// ---------------------------------------------------------------- Hilfen

function circle(c: Ctx, x: number, y: number, r: number, fill: string): void {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string): void {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

function poly(c: Ctx, pts: number[], fill: string, stroke?: string, lw = 2): void {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.stroke();
  }
}

function outline(c: Ctx, color = 'rgba(20,12,30,0.85)', lw = 2.2): void {
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.stroke();
}

function vgrad(c: Ctx, y0: number, y1: number, a: string, b: string): CanvasGradient {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

// ---------------------------------------------------------------- Köpfe

interface HeadStyle {
  skin: string;
  skinShade: string;
  body: string;
  bodyTrim: string;
}

const SKIN = {
  light: ['#f3d2b0', '#d9a882'],
  rosy: ['#f6c8b0', '#dc9c84'],
  tan: ['#d9a070', '#b07a50'],
  brown: ['#a86e48', '#7e4e30'],
  dark: ['#7a4c32', '#5a3622'],
  pale: ['#f2e6dc', '#d4c2b4'],
  elf: ['#f0e2c8', '#cdb898'],
};

function headStyle(head: number): HeadStyle {
  const s = (k: keyof typeof SKIN, body: string, trim: string): HeadStyle => ({ skin: SKIN[k][0], skinShade: SKIN[k][1], body, bodyTrim: trim });
  switch (head) {
    case 0:
      return s('light', '#5a2a8a', '#e8b64a');
    case 1:
      return s('rosy', '#8a1f2a', '#e8b64a');
    case 2:
      return s('dark', '#1f3a7a', '#e8b64a');
    case 3:
      return s('tan', '#2a6a4a', '#e8b64a');
    case 4:
      return s('light', '#6a2a5a', '#d8d0c0');
    case 5:
      return s('light', '#c84a8a', '#ffd877');
    case 6:
      return s('rosy', '#2a8a7a', '#ffd877');
    case 7:
      return s('brown', '#7a2ab0', '#ffd877');
    case 8:
      return s('pale', '#3a5ab0', '#e8eefc');
    case 9:
      return s('tan', '#b05a2a', '#ffd877');
    case 10:
      return s('light', '#7a8494', '#c8d0e0');
    case 11:
      return s('light', '#2a3a9a', '#ffd877');
    case 12:
      return s('rosy', '#7a4a22', '#c8a050');
    case 13:
      return { skin: '#efe8d6', skinShade: '#bdb39a', body: '#3a3448', bodyTrim: '#9a90a8' };
    default:
      return s('elf', '#2a7a3a', '#d8f0a0');
  }
}

function drawBody(c: Ctx, head: number, st: HeadStyle): void {
  // Schultern / Gewand
  c.beginPath();
  c.moveTo(14, 132);
  c.quadraticCurveTo(18, 96, 46, 90);
  c.lineTo(82, 90);
  c.quadraticCurveTo(110, 96, 114, 132);
  c.closePath();
  c.fillStyle = vgrad(c, 88, 128, st.body, shadeHex(st.body, -0.35));
  c.fill();
  outline(c);
  if (head === 13) {
    // Rippen
    c.strokeStyle = '#d8d0bc';
    c.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(48, 104 + i * 8);
      c.quadraticCurveTo(64, 98 + i * 8, 80, 104 + i * 8);
      c.stroke();
    }
    return;
  }
  if (head === 10) {
    // Rüstung: Schulterplatten
    ellipse(c, 34, 102, 16, 10, '#a8b2c2');
    ellipse(c, 94, 102, 16, 10, '#a8b2c2');
    c.beginPath();
    c.ellipse(34, 102, 16, 10, 0, 0, Math.PI * 2);
    outline(c);
    c.beginPath();
    c.ellipse(94, 102, 16, 10, 0, 0, Math.PI * 2);
    outline(c);
    return;
  }
  // Kragen / Saum
  c.beginPath();
  c.moveTo(46, 90);
  c.quadraticCurveTo(64, 104, 82, 90);
  c.strokeStyle = st.bodyTrim;
  c.lineWidth = 4;
  c.stroke();
  if (head <= 4) {
    // Hermelin-Kragen der Könige
    for (let i = 0; i < 6; i++) ellipse(c, 30 + i * 13.6, 96 + Math.abs(i - 2.5) * 1.6, 7, 5, '#f4f0ea');
    for (let i = 0; i < 6; i++) circle(c, 30 + i * 13.6, 96 + Math.abs(i - 2.5) * 1.6, 1.4, '#1a1420');
  }
  if (head >= 5 && head <= 9) {
    // Kette
    circle(c, 64, 102, 4, st.bodyTrim);
    c.beginPath();
    c.moveTo(50, 92);
    c.quadraticCurveTo(64, 100, 78, 92);
    c.strokeStyle = st.bodyTrim;
    c.lineWidth = 1.6;
    c.stroke();
  }
}

/** Farbe aufhellen (amt > 0) oder abdunkeln (amt < 0). */
function shadeHex(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  const f = (v: number) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  r = f(r);
  g = f(g);
  b = f(b);
  return `rgb(${r},${g},${b})`;
}

function face(c: Ctx, st: HeadStyle, opts: { cx?: number; cy?: number; rx?: number; ry?: number } = {}): void {
  const cx = opts.cx ?? 64;
  const cy = opts.cy ?? 62;
  const rx = opts.rx ?? 25;
  const ry = opts.ry ?? 28;
  // Ohren
  ellipse(c, cx - rx + 1, cy + 2, 5, 7, st.skinShade);
  ellipse(c, cx + rx - 1, cy + 2, 5, 7, st.skinShade);
  const g = c.createRadialGradient(cx - 6, cy - 8, 4, cx, cy, rx + 6);
  g.addColorStop(0, st.skin);
  g.addColorStop(1, st.skinShade);
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  outline(c);
}

function eyes(c: Ctx, y = 60, dx = 9, color = '#1c1428', lashes = false, size = 3.4): void {
  for (const s of [-1, 1]) {
    ellipse(c, 64 + s * dx, y, size * 1.25, size * 1.4, '#ffffff');
    circle(c, 64 + s * dx, y + 0.6, size * 0.85, color);
    circle(c, 64 + s * dx + 1, y - 0.6, size * 0.32, '#ffffff');
    if (lashes) {
      c.strokeStyle = '#1c1428';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(64 + s * dx - 4, y - 4);
      c.quadraticCurveTo(64 + s * dx, y - 7, 64 + s * dx + 4, y - 4);
      c.stroke();
      c.beginPath();
      c.moveTo(64 + s * (dx + 4), y - 4);
      c.lineTo(64 + s * (dx + 6.5), y - 6.5);
      c.stroke();
    }
  }
}

function brows(c: Ctx, y: number, color: string, thick = 3, angry = 0): void {
  c.strokeStyle = color;
  c.lineWidth = thick;
  c.lineCap = 'round';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(64 + s * 4, y + angry);
    c.lineTo(64 + s * 14, y - angry);
    c.stroke();
  }
  c.lineCap = 'butt';
}

function smile(c: Ctx, y = 76, w = 7, color = '#7a2a2a'): void {
  c.strokeStyle = color;
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(64 - w, y);
  c.quadraticCurveTo(64, y + w * 0.7, 64 + w, y);
  c.stroke();
  c.lineCap = 'butt';
}

function cheeks(c: Ctx, alpha = 0.35): void {
  c.fillStyle = `rgba(240,110,110,${alpha})`;
  c.beginPath();
  c.ellipse(50, 70, 5, 3.5, 0, 0, Math.PI * 2);
  c.ellipse(78, 70, 5, 3.5, 0, 0, Math.PI * 2);
  c.fill();
}

function nose(c: Ctx, st: HeadStyle, y = 67): void {
  ellipse(c, 64, y, 3.6, 3, st.skinShade);
}

function beard(c: Ctx, color: string, long: number, wide = 1): void {
  c.beginPath();
  c.moveTo(64 - 25 * wide, 64);
  c.quadraticCurveTo(64 - 26 * wide, 80 + long * 0.4, 64 - 8 * wide, 86 + long);
  c.quadraticCurveTo(64, 94 + long, 64 + 8 * wide, 86 + long);
  c.quadraticCurveTo(64 + 26 * wide, 80 + long * 0.4, 64 + 25 * wide, 64);
  c.quadraticCurveTo(64 + 16, 74, 64, 72);
  c.quadraticCurveTo(64 - 16, 74, 64 - 25 * wide, 64);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  outline(c);
  // Strähnen
  c.strokeStyle = 'rgba(0,0,0,0.18)';
  c.lineWidth = 1.4;
  for (let i = -2; i <= 2; i++) {
    c.beginPath();
    c.moveTo(64 + i * 7 * wide, 78);
    c.lineTo(64 + i * 5 * wide, 84 + long);
    c.stroke();
  }
}

function mustache(c: Ctx, color: string, y = 72): void {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(64, y - 2);
  c.quadraticCurveTo(54, y - 5, 46, y + 2);
  c.quadraticCurveTo(54, y + 2, 64, y + 2);
  c.quadraticCurveTo(74, y + 2, 82, y + 2);
  c.quadraticCurveTo(74, y - 5, 64, y - 2);
  c.fill();
  outline(c, 'rgba(20,12,30,0.6)', 1.4);
}

function hairCap(c: Ctx, color: string, top = 33): void {
  c.beginPath();
  c.moveTo(38, 60);
  c.quadraticCurveTo(36, top, 64, top - 2);
  c.quadraticCurveTo(92, top, 90, 60);
  c.quadraticCurveTo(80, 44, 64, 46);
  c.quadraticCurveTo(48, 44, 38, 60);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  outline(c);
}

/** Langes Haar hinter dem Kopf (Prinzessinnen, Elfe). */
function hairBack(c: Ctx, color: string, len: number, wavy = false): void {
  c.beginPath();
  c.moveTo(36, 54);
  c.quadraticCurveTo(30, 30, 64, 28);
  c.quadraticCurveTo(98, 30, 92, 54);
  if (wavy) {
    c.quadraticCurveTo(102, 70 + len * 0.3, 94, 86 + len);
    c.quadraticCurveTo(86, 80 + len, 82, 88 + len);
    c.lineTo(46, 88 + len);
    c.quadraticCurveTo(42, 80 + len, 34, 86 + len);
    c.quadraticCurveTo(26, 70 + len * 0.3, 36, 54);
  } else {
    c.lineTo(94, 88 + len);
    c.lineTo(34, 88 + len);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
  outline(c);
}

function fringe(c: Ctx, color: string, part = 0): void {
  c.beginPath();
  c.moveTo(38, 58);
  c.quadraticCurveTo(38, 32, 64, 32);
  c.quadraticCurveTo(90, 32, 90, 58);
  if (part === 0) {
    c.quadraticCurveTo(78, 46, 66, 40);
    c.quadraticCurveTo(52, 50, 38, 58);
  } else {
    c.quadraticCurveTo(86, 44, 72, 42);
    c.quadraticCurveTo(58, 44, 44, 50);
    c.quadraticCurveTo(40, 54, 38, 58);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
  outline(c);
}

function drawHead(c: Ctx, head: number, st: HeadStyle): void {
  switch (head) {
    case 0: // König Weißbart
      face(c, st);
      hairCap(c, '#ece8e0');
      eyes(c);
      brows(c, 52, '#d8d4cc');
      nose(c, st);
      beard(c, '#f2eee8', 10);
      mustache(c, '#ffffff');
      break;
    case 1: // König Rotbart
      face(c, st);
      hairCap(c, '#c2461e');
      eyes(c, 60, 9, '#2a5a1a');
      brows(c, 52, '#a0381a', 3.4, 1);
      nose(c, st);
      beard(c, '#d4542a', 6, 1.05);
      mustache(c, '#e2642e');
      cheeks(c, 0.25);
      break;
    case 2: // König Schwarzbart
      face(c, st);
      hairCap(c, '#1a141c');
      eyes(c, 60, 9, '#3a2010');
      brows(c, 52, '#120c10', 3.6);
      nose(c, st);
      beard(c, '#1e1820', 2, 0.92);
      mustache(c, '#2a2228');
      break;
    case 3: // Junger König
      face(c, st, { ry: 27 });
      fringe(c, '#6a3e1e', 1);
      eyes(c, 61, 9, '#2a3a6a');
      brows(c, 53, '#4a2a12', 2.6);
      nose(c, st);
      smile(c, 75, 7);
      cheeks(c, 0.2);
      break;
    case 4: // Alter König
      face(c, st);
      // Glatze mit Haarkranz
      ellipse(c, 40, 54, 6, 10, '#c8c4bc');
      ellipse(c, 88, 54, 6, 10, '#c8c4bc');
      c.strokeStyle = 'rgba(120,80,60,0.5)';
      c.lineWidth = 1.4;
      for (const y of [44, 48]) {
        c.beginPath();
        c.moveTo(54, y);
        c.quadraticCurveTo(64, y - 3, 74, y);
        c.stroke();
      }
      eyes(c, 61, 9, '#4a4a6a', false, 3);
      brows(c, 53, '#e0dcd4', 4, -1);
      nose(c, st, 68);
      mustache(c, '#d8d4cc', 74);
      ellipse(c, 64, 82, 6, 4, '#d8d4cc');
      break;
    case 5: // Prinzessin Blond
      hairBack(c, '#f2cc5a', 18, true);
      face(c, st, { ry: 27 });
      fringe(c, '#f6d66a', 0);
      eyes(c, 61, 9, '#2a6ab0', true);
      nose(c, st, 68);
      smile(c, 76, 6, '#c8405a');
      cheeks(c);
      break;
    case 6: // Prinzessin Rotschopf
      hairBack(c, '#c8501e', 10, true);
      for (let i = 0; i < 7; i++) circle(c, 36 + i * 9.3, 36 + Math.abs(i - 3) * 4, 7, '#d65a24');
      face(c, st, { ry: 27 });
      fringe(c, '#d65a24', 1);
      eyes(c, 61, 9, '#2a7a3a', true);
      for (const [x, y] of [[54, 69], [58, 72], [72, 69], [76, 72]]) circle(c, x, y, 1, '#b0603a');
      nose(c, st, 68);
      smile(c, 76, 6, '#c8405a');
      cheeks(c, 0.25);
      break;
    case 7: // Prinzessin Rabenhaar
      hairBack(c, '#14101e', 22, false);
      face(c, st, { ry: 27 });
      fringe(c, '#1c1628', 0);
      eyes(c, 61, 9, '#3a1a10', true);
      nose(c, st, 68);
      smile(c, 76, 6, '#a02a4a');
      cheeks(c, 0.2);
      break;
    case 8: // Prinzessin Silberhaar
      hairBack(c, '#c8ccd8', 16, true);
      face(c, st, { ry: 27 });
      fringe(c, '#dce0ea', 1);
      eyes(c, 61, 9, '#6a3ab0', true);
      nose(c, st, 68);
      smile(c, 76, 6, '#b03a6a');
      cheeks(c, 0.3);
      break;
    case 9: {
      // Prinzessin Braunzopf
      hairBack(c, '#6a3a1a', 0, false);
      // Zopf über die Schulter
      for (let i = 0; i < 5; i++) ellipse(c, 88 + i * 1.5, 80 + i * 9, 6.5 - i * 0.5, 6, i % 2 ? '#7a4622' : '#6a3a1a');
      face(c, st, { ry: 27 });
      fringe(c, '#7a4622', 0);
      eyes(c, 61, 9, '#3a5a2a', true);
      nose(c, st, 68);
      smile(c, 76, 6, '#c0405a');
      cheeks(c);
      break;
    }
    case 10: {
      // Ritter: Helm mit Sehschlitz
      const g = c.createLinearGradient(40, 30, 90, 90);
      g.addColorStop(0, '#dfe6f0');
      g.addColorStop(1, '#6a7484');
      c.fillStyle = g;
      roundRectPath(c, 38, 32, 52, 58, 20);
      c.fill();
      outline(c);
      c.fillStyle = '#1a1626';
      roundRectPath(c, 44, 56, 40, 7, 3);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.7)';
      circle(c, 56, 59.5, 1.6, '#9ad8ff');
      circle(c, 72, 59.5, 1.6, '#9ad8ff');
      c.strokeStyle = 'rgba(30,24,40,0.6)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(64, 34);
      c.lineTo(64, 88);
      c.stroke();
      for (let i = 0; i < 3; i++) {
        c.fillStyle = '#2a2436';
        c.fillRect(52 + i * 10, 72, 3, 9);
      }
      break;
    }
    case 11: // Magier
      face(c, st);
      hairCap(c, '#b8bcc8');
      eyes(c, 61, 9, '#3a6ab0');
      brows(c, 52, '#e0e2ea', 5, -1.5);
      nose(c, st, 68);
      beard(c, '#d4d8e2', 16, 0.95);
      mustache(c, '#e8eaf0', 73);
      break;
    case 12: // Zwerg
      face(c, st, { rx: 28, ry: 26, cy: 63 });
      hairCap(c, '#a8521a', 36);
      eyes(c, 60, 10, '#2a1a10', false, 3);
      brows(c, 53, '#8a3e12', 5);
      ellipse(c, 64, 67, 6, 5, st.skinShade);
      beard(c, '#b85a1e', 14, 1.12);
      // geflochtene Enden
      for (const x of [56, 72]) for (let i = 0; i < 3; i++) ellipse(c, x, 98 + i * 6, 4, 3.4, i % 2 ? '#c86a24' : '#a8521a');
      mustache(c, '#c86a24', 73);
      cheeks(c, 0.3);
      break;
    case 13: {
      // Skelett
      const g = c.createRadialGradient(58, 50, 4, 64, 60, 32);
      g.addColorStop(0, '#fffaf0');
      g.addColorStop(1, '#c8bea6');
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(64, 58, 25, 26, 0, 0, Math.PI * 2);
      c.fill();
      outline(c);
      c.fillStyle = g;
      roundRectPath(c, 50, 74, 28, 14, 5);
      c.fill();
      outline(c);
      ellipse(c, 55, 60, 7, 8, '#1a1424');
      ellipse(c, 73, 60, 7, 8, '#1a1424');
      circle(c, 55, 61, 2, '#ff5a3a');
      circle(c, 73, 61, 2, '#ff5a3a');
      poly(c, [64, 66, 60, 73, 68, 73], '#1a1424');
      c.strokeStyle = '#1a1424';
      c.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(55 + i * 6, 77);
        c.lineTo(55 + i * 6, 86);
        c.stroke();
      }
      break;
    }
    default: {
      // Elfe
      hairBack(c, '#f0e6b0', 14, false);
      // Spitzohren
      poly(c, [40, 58, 22, 44, 40, 70], st.skin, 'rgba(20,12,30,0.85)');
      poly(c, [88, 58, 106, 44, 88, 70], st.skin, 'rgba(20,12,30,0.85)');
      face(c, st, { rx: 23, ry: 28 });
      fringe(c, '#f6eec4', 1);
      eyes(c, 61, 9, '#2a9a6a', true, 3.6);
      nose(c, st, 68);
      smile(c, 76, 5, '#a0506a');
      break;
    }
  }
}

// ---------------------------------------------------------------- Kopfschmuck

function gem(c: Ctx, x: number, y: number, r: number, color: string): void {
  circle(c, x, y, r, color);
  circle(c, x - r * 0.35, y - r * 0.35, r * 0.35, 'rgba(255,255,255,0.8)');
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  outline(c, 'rgba(20,12,30,0.7)', 1.2);
}

function crownBase(c: Ctx, pts: number[], metal: [string, string]): void {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fillStyle = vgrad(c, 14, 46, metal[0], metal[1]);
  c.fill();
  outline(c);
}

/** y-Lage der Kopfoberkante (für Kopfschmuck): Zwerg und Ritter sitzen etwas anders. */
function headTop(head: number): number {
  if (head === 12) return 36;
  if (head === 10) return 34;
  return 34;
}

function drawHeadwear(c: Ctx, hw: number, head: number): void {
  const t = headTop(head);
  const gold: [string, string] = ['#fff0a0', '#c88a1e'];
  const silver: [string, string] = ['#ffffff', '#8a94a8'];
  switch (hw) {
    case 1: // Goldkrone
      crownBase(c, [40, t + 8, 42, t - 14, 52, t - 4, 64, t - 20, 76, t - 4, 86, t - 14, 88, t + 8], gold);
      gem(c, 64, t, 4, '#e23a4a');
      gem(c, 50, t + 2, 2.6, '#3a8ae2');
      gem(c, 78, t + 2, 2.6, '#3ae27a');
      circle(c, 64, t - 21, 3, '#fff0a0');
      break;
    case 2: // Silberkrone
      crownBase(c, [42, t + 8, 42, t - 8, 49, t - 2, 55, t - 12, 61, t - 2, 64, t - 14, 67, t - 2, 73, t - 12, 79, t - 2, 86, t - 8, 86, t + 8], silver);
      gem(c, 64, t + 2, 3.4, '#4a8af0');
      break;
    case 3: {
      // Zackenkrone
      const pts = [40, t + 8];
      for (let i = 0; i <= 7; i++) {
        pts.push(40 + i * 6.86, t - (i % 2 === 0 ? 2 : 18));
      }
      pts.push(88, t + 8);
      crownBase(c, pts, ['#ffe070', '#b06a10']);
      c.fillStyle = '#7a1a2a';
      c.fillRect(40, t + 1, 48, 5);
      break;
    }
    case 4: // Juwelenkrone (hoch, gewölbt)
      c.beginPath();
      c.moveTo(40, t + 8);
      c.lineTo(40, t - 4);
      c.quadraticCurveTo(46, t - 26, 64, t - 26);
      c.quadraticCurveTo(82, t - 26, 88, t - 4);
      c.lineTo(88, t + 8);
      c.closePath();
      c.fillStyle = vgrad(c, t - 26, t + 8, '#a02a6a', '#5a0a3a');
      c.fill();
      outline(c);
      c.fillStyle = vgrad(c, t - 2, t + 8, '#fff0a0', '#c88a1e');
      c.fillRect(40, t - 2, 48, 10);
      c.beginPath();
      c.rect(40, t - 2, 48, 10);
      outline(c);
      c.strokeStyle = '#e8b64a';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(64, t - 2);
      c.lineTo(64, t - 25);
      c.stroke();
      gem(c, 64, t - 30, 5, '#ffd877');
      gem(c, 52, t + 3, 3, '#e23a4a');
      gem(c, 64, t + 3, 3, '#3ae2c8');
      gem(c, 76, t + 3, 3, '#e23a4a');
      break;
    case 5: // Spitzhut (Hennin mit Schleier)
      poly(c, [46, t + 6, 64, t - 44, 82, t + 6], '#e86aa8', 'rgba(20,12,30,0.85)');
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath();
      c.moveTo(64, t - 44);
      c.quadraticCurveTo(96, t - 20, 98, t + 30);
      c.lineTo(88, t + 30);
      c.quadraticCurveTo(88, t - 10, 64, t - 40);
      c.fill();
      c.fillStyle = '#ffd877';
      c.fillRect(46, t + 1, 36, 5);
      break;
    case 6: // Federhut
      ellipse(c, 64, t + 4, 34, 8, '#2a5a3a');
      c.beginPath();
      c.ellipse(64, t + 4, 34, 8, 0, 0, Math.PI * 2);
      outline(c);
      c.fillStyle = '#3a7a4a';
      roundRectPath(c, 44, t - 16, 40, 22, 9);
      c.fill();
      outline(c);
      c.fillStyle = '#d83a3a';
      c.fillRect(44, t - 2, 40, 5);
      // Feder
      c.beginPath();
      c.moveTo(80, t - 8);
      c.quadraticCurveTo(108, t - 34, 112, t - 8);
      c.quadraticCurveTo(98, t - 20, 82, t - 4);
      c.closePath();
      c.fillStyle = '#fff4c8';
      c.fill();
      outline(c, 'rgba(20,12,30,0.7)', 1.6);
      break;
    case 7: // Zaubererhut
      ellipse(c, 64, t + 4, 34, 8, '#2a2a8a');
      c.beginPath();
      c.ellipse(64, t + 4, 34, 8, 0, 0, Math.PI * 2);
      outline(c);
      c.beginPath();
      c.moveTo(44, t + 4);
      c.quadraticCurveTo(56, t - 30, 70, t - 44);
      c.quadraticCurveTo(76, t - 30, 84, t + 4);
      c.closePath();
      c.fillStyle = vgrad(c, t - 44, t + 4, '#4a4ad0', '#262680');
      c.fill();
      outline(c);
      for (const [x, y, r] of [[60, t - 6, 3], [72, t - 18, 2.4], [66, t - 30, 2]] as [number, number, number][]) drawStar(c, x, y, r, '#ffe070');
      break;
    case 8: // Barett
      ellipse(c, 66, t - 2, 30, 12, '#8a1a3a');
      c.beginPath();
      c.ellipse(66, t - 2, 30, 12, -0.08, 0, Math.PI * 2);
      outline(c);
      c.fillStyle = '#e8b64a';
      c.fillRect(40, t + 4, 48, 4);
      c.beginPath();
      c.moveTo(84, t - 6);
      c.quadraticCurveTo(100, t - 24, 104, t - 12);
      c.quadraticCurveTo(96, t - 12, 86, t - 2);
      c.fillStyle = '#ffffff';
      c.fill();
      break;
    case 9: // Topfhelm (Kesselhut)
      ellipse(c, 64, t + 6, 36, 7, '#8a94a8');
      c.beginPath();
      c.ellipse(64, t + 6, 36, 7, 0, 0, Math.PI * 2);
      outline(c);
      c.beginPath();
      c.moveTo(42, t + 6);
      c.quadraticCurveTo(42, t - 20, 64, t - 20);
      c.quadraticCurveTo(86, t - 20, 86, t + 6);
      c.closePath();
      c.fillStyle = vgrad(c, t - 20, t + 6, '#e8eef6', '#7a8496');
      c.fill();
      outline(c);
      for (const x of [52, 64, 76]) circle(c, x, t, 1.8, '#4a5466');
      break;
    case 10: // Hörnerhelm
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(64 + s * 20, t);
        c.quadraticCurveTo(64 + s * 46, t - 4, 64 + s * 44, t - 30);
        c.quadraticCurveTo(64 + s * 36, t - 12, 64 + s * 18, t - 10);
        c.closePath();
        c.fillStyle = '#f2ead0';
        c.fill();
        outline(c);
      }
      c.beginPath();
      c.moveTo(40, t + 8);
      c.quadraticCurveTo(40, t - 20, 64, t - 20);
      c.quadraticCurveTo(88, t - 20, 88, t + 8);
      c.closePath();
      c.fillStyle = vgrad(c, t - 20, t + 8, '#c0c8d4', '#5a6474');
      c.fill();
      outline(c);
      c.fillStyle = '#7a5a2a';
      c.fillRect(40, t + 2, 48, 6);
      break;
    case 11: // Federhelm
      c.beginPath();
      c.moveTo(64, t - 18);
      c.quadraticCurveTo(66, t - 44, 92, t - 40);
      c.quadraticCurveTo(80, t - 30, 74, t - 16);
      c.closePath();
      c.fillStyle = '#d83a3a';
      c.fill();
      outline(c);
      c.beginPath();
      c.moveTo(40, t + 8);
      c.quadraticCurveTo(40, t - 20, 64, t - 20);
      c.quadraticCurveTo(88, t - 20, 88, t + 8);
      c.closePath();
      c.fillStyle = vgrad(c, t - 20, t + 8, '#fff0a0', '#b07a1e');
      c.fill();
      outline(c);
      c.fillStyle = '#7a5a1a';
      c.fillRect(62, t - 18, 4, 24);
      break;
    default:
      break;
  }
}

function drawStar(c: Ctx, x: number, y: number, r: number, color: string, points = 5): void {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const rr = i % 2 === 0 ? r : r * 0.45;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

// ---------------------------------------------------------------- Accessoires (hinter dem Kopf)

function drawAccessory(c: Ctx, acc: number): void {
  c.save();
  c.translate(96, 70);
  c.rotate(0.5);
  switch (acc) {
    case 1: // Schwert
      poly(c, [-4, -52, 0, -60, 4, -52, 4, 10, -4, 10], '#e6ecf4', 'rgba(20,12,30,0.85)');
      c.fillStyle = 'rgba(120,140,170,0.5)';
      c.fillRect(-0.8, -54, 1.6, 62);
      c.fillStyle = '#c8941e';
      roundRectPath(c, -14, 10, 28, 6, 3);
      c.fill();
      outline(c);
      c.fillStyle = '#5a3a1e';
      c.fillRect(-3, 16, 6, 16);
      circle(c, 0, 34, 4.5, '#e8b64a');
      break;
    case 2: // Axt
      c.fillStyle = '#7a4a22';
      roundRectPath(c, -3, -46, 6, 86, 3);
      c.fill();
      outline(c);
      c.beginPath();
      c.moveTo(2, -44);
      c.quadraticCurveTo(30, -50, 30, -26);
      c.quadraticCurveTo(30, -8, 2, -16);
      c.closePath();
      c.fillStyle = vgrad(c, -50, -10, '#f0f4fa', '#7a8496');
      c.fill();
      outline(c);
      c.beginPath();
      c.moveTo(-2, -42);
      c.quadraticCurveTo(-16, -32, -2, -20);
      c.closePath();
      c.fillStyle = '#9aa4b6';
      c.fill();
      outline(c);
      break;
    case 3: // Zepter
      c.fillStyle = vgrad(c, -40, 40, '#fff0a0', '#b07a1e');
      roundRectPath(c, -3, -36, 6, 76, 3);
      c.fill();
      outline(c);
      circle(c, 0, -42, 9, '#e8b64a');
      c.beginPath();
      c.arc(0, -42, 9, 0, Math.PI * 2);
      outline(c);
      gem(c, 0, -42, 5, '#c83aa8');
      for (const y of [-20, 0, 20]) {
        c.fillStyle = '#c88a1e';
        c.fillRect(-5, y, 10, 3);
      }
      break;
    case 4: // Zauberstab
      c.fillStyle = '#6a3e1e';
      roundRectPath(c, -2.5, -38, 5, 78, 2.5);
      c.fill();
      outline(c);
      c.fillStyle = 'rgba(160,220,255,0.35)';
      c.beginPath();
      c.arc(0, -44, 13, 0, Math.PI * 2);
      c.fill();
      drawStar(c, 0, -44, 9, '#bfefff');
      circle(c, 0, -44, 3, '#ffffff');
      break;
    case 5: // Bogen
      c.beginPath();
      c.moveTo(0, -48);
      c.quadraticCurveTo(26, 0, 0, 48);
      c.strokeStyle = '#7a4a22';
      c.lineWidth = 6;
      c.stroke();
      c.strokeStyle = 'rgba(20,12,30,0.85)';
      c.lineWidth = 1.4;
      c.stroke();
      c.strokeStyle = '#f2ead0';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(0, -48);
      c.lineTo(0, 48);
      c.stroke();
      break;
    default:
      break;
  }
  c.restore();
}

// ---------------------------------------------------------------- Rahmen

function drawFrame(c: Ctx, frame: number, color: string): void {
  const r = 59;
  c.save();
  c.lineWidth = 7;
  const g = c.createLinearGradient(0, 0, 128, 128);
  g.addColorStop(0, shadeHex(color, 0.45));
  g.addColorStop(0.5, color);
  g.addColorStop(1, shadeHex(color, -0.45));
  c.strokeStyle = g;
  c.beginPath();
  c.arc(64, 64, r, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 1.4;
  c.strokeStyle = 'rgba(20,12,30,0.8)';
  c.beginPath();
  c.arc(64, 64, r + 3.6, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.arc(64, 64, r - 3.6, 0, Math.PI * 2);
  c.stroke();
  if (frame === 0) {
    // Gold: vier Edelsteine
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 2;
      gem(c, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 4.6, i % 2 ? '#3a8ae2' : '#e23a4a');
    }
  } else if (frame === 1) {
    // Silber: feine Innenlinie
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(64, 64, r - 1.5, Math.PI * 1.1, Math.PI * 1.6);
    c.stroke();
  } else if (frame === 2) {
    // Bronze: Nieten
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI * 2) / 10;
      circle(c, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 1.8, '#5a2e10');
    }
  } else {
    // Kristall: Facetten und Glanz
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8 + Math.PI / 8;
      const x = 64 + Math.cos(a) * r;
      const y = 64 + Math.sin(a) * r;
      poly(c, [x, y - 5, x + 3.5, y, x, y + 5, x - 3.5, y], '#e8fbff', 'rgba(20,60,90,0.8)', 1);
    }
  }
  c.restore();
}

// ---------------------------------------------------------------- Avatar

/** Zeichnet einen Avatar in ein 128×128-Feld. */
export function drawAvatar(c: Ctx, a: AvatarData): void {
  const cfg = getArenaConfig().avatar;
  const bg = cfg.backgrounds[a.bg] ?? cfg.backgrounds[0];
  const frame = cfg.frames[a.frame] ?? cfg.frames[0];
  const st = headStyle(a.head);
  c.save();
  c.beginPath();
  c.arc(64, 64, 58, 0, Math.PI * 2);
  c.clip();
  const g = c.createRadialGradient(54, 44, 6, 64, 64, 70);
  g.addColorStop(0, shadeHex(bg, 0.35));
  g.addColorStop(1, shadeHex(bg, -0.45));
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  // feine Lichtstrahlen
  c.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.moveTo(64, 64);
    c.arc(64, 64, 80, (i * Math.PI) / 3, (i * Math.PI) / 3 + 0.35);
    c.closePath();
    c.fill();
  }
  drawAccessory(c, a.accessory);
  drawBody(c, a.head, st);
  drawHead(c, a.head, st);
  drawHeadwear(c, a.headwear, a.head);
  c.restore();
  drawFrame(c, a.frame, frame.color);
}

/** Textur eines Avatars (wird nur einmal gezeichnet und dann wiederverwendet). */
export function avatarTexture(scene: Phaser.Scene, a: AvatarData): string {
  const key = `av_${avatarKey(a)}`;
  canvasTexture(scene, key, 128, 128, 1.5, (c) => drawAvatar(c, a));
  return key;
}

// ---------------------------------------------------------------- Team-Emblem

function emblemShapePath(c: Ctx, shape: number): void {
  c.beginPath();
  switch (shape) {
    case 0: // Schild
      c.moveTo(14, 12);
      c.lineTo(82, 12);
      c.lineTo(82, 46);
      c.quadraticCurveTo(80, 76, 48, 88);
      c.quadraticCurveTo(16, 76, 14, 46);
      break;
    case 1: // Kreis
      c.arc(48, 50, 38, 0, Math.PI * 2);
      break;
    case 2: // Banner
      c.moveTo(18, 8);
      c.lineTo(78, 8);
      c.lineTo(78, 88);
      c.lineTo(48, 72);
      c.lineTo(18, 88);
      break;
    case 3: // Raute
      c.moveTo(48, 6);
      c.lineTo(88, 48);
      c.lineTo(48, 90);
      c.lineTo(8, 48);
      break;
    default: {
      // Sechseck
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        c.lineTo(48 + Math.cos(a) * 40, 48 + Math.sin(a) * 40);
      }
    }
  }
  c.closePath();
}

function emblemSymbol(c: Ctx, sym: number, col: string): void {
  c.save();
  c.translate(48, 48);
  c.fillStyle = col;
  c.strokeStyle = col;
  switch (sym) {
    case 0: // Schwert
      poly(c, [-3, -26, 0, -32, 3, -26, 3, 10, -3, 10], col);
      c.fillRect(-12, 10, 24, 5);
      c.fillRect(-2.5, 15, 5, 12);
      break;
    case 1: // Krone
      poly(c, [-22, 14, -22, -12, -11, 0, 0, -18, 11, 0, 22, -12, 22, 14], col);
      break;
    case 2: // Totenkopf
      c.beginPath();
      c.ellipse(0, -4, 18, 17, 0, 0, Math.PI * 2);
      c.fill();
      c.fillRect(-10, 8, 20, 12);
      c.globalCompositeOperation = 'destination-out';
      c.beginPath();
      c.ellipse(-7, -3, 5, 6, 0, 0, Math.PI * 2);
      c.ellipse(7, -3, 5, 6, 0, 0, Math.PI * 2);
      c.fill();
      poly(c, [0, 5, -3, 10, 3, 10], '#000');
      c.globalCompositeOperation = 'source-over';
      break;
    case 3: // Stern
      drawStar(c, 0, 0, 24, col);
      break;
    case 4: // Flamme
      c.beginPath();
      c.moveTo(0, -28);
      c.quadraticCurveTo(22, -4, 14, 14);
      c.quadraticCurveTo(8, 26, 0, 26);
      c.quadraticCurveTo(-8, 26, -14, 14);
      c.quadraticCurveTo(-20, 0, -6, -10);
      c.quadraticCurveTo(-4, 0, 2, 2);
      c.quadraticCurveTo(-2, -14, 0, -28);
      c.fill();
      break;
    case 5: // Mond
      c.beginPath();
      c.arc(0, 0, 22, 0, Math.PI * 2);
      c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath();
      c.arc(10, -6, 18, 0, Math.PI * 2);
      c.fill();
      c.globalCompositeOperation = 'source-over';
      break;
    case 6: // Blitz
      poly(c, [6, -28, -14, 4, -2, 4, -8, 28, 14, -6, 2, -6], col);
      break;
    default: // Turm
      c.fillRect(-12, -10, 24, 34);
      for (let i = 0; i < 3; i++) c.fillRect(-14 + i * 10, -20, 8, 10);
      c.globalCompositeOperation = 'destination-out';
      roundRectPath(c, -4, 8, 8, 16, 4);
      c.fill();
      c.globalCompositeOperation = 'source-over';
  }
  c.restore();
}

/** Zeichnet ein Team-Emblem in ein 96×96-Feld. */
export function drawEmblemBadge(c: Ctx, e: EmblemData): void {
  const cfg = getArenaConfig().emblem;
  const [fill, trim] = cfg.colors[e.color] ?? cfg.colors[0];
  c.save();
  c.translate(0, 2);
  emblemShapePath(c, e.shape);
  c.fillStyle = 'rgba(0,0,0,0.4)';
  c.save();
  c.translate(2, 4);
  c.fill();
  c.restore();
  const g = c.createLinearGradient(0, 0, 0, 96);
  g.addColorStop(0, shadeHex(fill, 0.25));
  g.addColorStop(1, shadeHex(fill, -0.35));
  c.fillStyle = g;
  c.fill();
  c.lineWidth = 5;
  c.strokeStyle = trim;
  c.stroke();
  c.lineWidth = 1.5;
  c.strokeStyle = 'rgba(10,6,20,0.8)';
  c.stroke();
  // Symbol in eigener Ebene (Aussparungen wirken nur auf das Symbol)
  const tmp = document.createElement('canvas');
  tmp.width = 96 * 2;
  tmp.height = 96 * 2;
  const tc = tmp.getContext('2d')!;
  tc.scale(2, 2);
  emblemSymbol(tc, e.symbol, trim);
  c.drawImage(tmp, 0, 0, 96, 96);
  c.restore();
}

export function emblemTexture(scene: Phaser.Scene, e: EmblemData): string {
  const key = `em_${emblemKey(e)}`;
  canvasTexture(scene, key, 96, 96, 1.5, (c) => drawEmblemBadge(c, e));
  return key;
}
