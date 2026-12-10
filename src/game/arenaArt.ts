// Selbst gezeichnete Symbole der 10 Arenen (Medaillon in der Akzentfarbe).
import Phaser from 'phaser';
import { getArenaConfig } from '../logic/ladder/arenaConfig';
import { canvasTexture } from './art';

type Ctx = CanvasRenderingContext2D;

function path(c: Ctx, pts: number[]): void {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
}

function fillPoly(c: Ctx, pts: number[], color: string): void {
  path(c, pts);
  c.fillStyle = color;
  c.fill();
}

function dot(c: Ctx, x: number, y: number, r: number, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function ink(c: Ctx, lw = 2.4): void {
  c.strokeStyle = 'rgba(8,6,18,0.9)';
  c.lineWidth = lw;
  c.stroke();
}

function bone(c: Ctx, x0: number, y0: number, x1: number, y1: number, col: string): void {
  c.strokeStyle = col;
  c.lineWidth = 9;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
  c.lineCap = 'butt';
  for (const [x, y] of [
    [x0, y0],
    [x1, y1],
  ]) {
    const nx = -(y1 - y0);
    const ny = x1 - x0;
    const l = Math.hypot(nx, ny);
    dot(c, x + (nx / l) * 5, y + (ny / l) * 5, 6, col);
    dot(c, x - (nx / l) * 5, y - (ny / l) * 5, 6, col);
  }
}

function skull(c: Ctx, x: number, y: number, s: number, col: string, eye: string): void {
  c.beginPath();
  c.ellipse(x, y, 15 * s, 14 * s, 0, 0, Math.PI * 2);
  c.fillStyle = col;
  c.fill();
  ink(c, 2);
  c.fillStyle = col;
  c.fillRect(x - 8 * s, y + 8 * s, 16 * s, 9 * s);
  dot(c, x - 6 * s, y, 4.2 * s, eye);
  dot(c, x + 6 * s, y, 4.2 * s, eye);
  fillPoly(c, [x, y + 5 * s, x - 2.5 * s, y + 9 * s, x + 2.5 * s, y + 9 * s], eye);
}

function flame(c: Ctx, x: number, y: number, s: number, outer: string, inner: string): void {
  const f = (col: string, k: number) => {
    c.beginPath();
    c.moveTo(x, y - 22 * s * k);
    c.quadraticCurveTo(x + 16 * s * k, y - 4 * s * k, x + 10 * s * k, y + 10 * s * k);
    c.quadraticCurveTo(x, y + 18 * s * k, x - 10 * s * k, y + 10 * s * k);
    c.quadraticCurveTo(x - 16 * s * k, y - 2 * s * k, x, y - 22 * s * k);
    c.fillStyle = col;
    c.fill();
  };
  f(outer, 1);
  f(inner, 0.55);
}

function battlement(c: Ctx, x: number, y: number, w: number, h: number, col: string): void {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
  const n = Math.max(2, Math.round(w / 10));
  const bw = w / (n * 2 - 1);
  for (let i = 0; i < n; i++) c.fillRect(x + i * bw * 2, y - 7, bw, 7);
  c.beginPath();
  c.rect(x, y, w, h);
  ink(c, 2);
}

function drawSymbol(c: Ctx, n: number, accent: string): void {
  switch (n) {
    case 1: // Knochenacker
      c.fillStyle = '#4a3a22';
      c.fillRect(20, 84, 88, 20);
      bone(c, 36, 44, 92, 92, '#efe6cc');
      bone(c, 92, 44, 36, 92, '#efe6cc');
      skull(c, 64, 52, 1.15, '#f6efdc', '#2a1a22');
      break;
    case 2: // Nebelmoor
      c.fillStyle = '#2a4a3a';
      c.fillRect(16, 80, 96, 30);
      c.strokeStyle = '#6a9a5a';
      c.lineWidth = 3;
      for (const x of [34, 44, 82, 92]) {
        c.beginPath();
        c.moveTo(x, 92);
        c.quadraticCurveTo(x + 4, 66, x + 2, 50);
        c.stroke();
        c.fillStyle = '#7a4a2a';
        c.fillRect(x, 48, 5, 12);
      }
      c.strokeStyle = 'rgba(220,255,240,0.85)';
      c.lineWidth = 5;
      c.lineCap = 'round';
      for (const [y, x0, x1] of [
        [62, 30, 96],
        [76, 22, 84],
        [90, 40, 104],
      ]) {
        c.beginPath();
        c.moveTo(x0, y);
        c.bezierCurveTo(x0 + 20, y - 10, x1 - 20, y + 10, x1, y);
        c.stroke();
      }
      c.lineCap = 'butt';
      break;
    case 3: // Rabenwald
      fillPoly(c, [64, 18, 96, 96, 32, 96], '#1e4a2a');
      fillPoly(c, [64, 34, 86, 80, 42, 80], '#2a6a3a');
      c.fillStyle = '#4a2a1a';
      c.fillRect(58, 96, 12, 12);
      // Rabe
      c.beginPath();
      c.moveTo(30, 52);
      c.quadraticCurveTo(48, 36, 62, 48);
      c.quadraticCurveTo(76, 30, 98, 40);
      c.quadraticCurveTo(80, 44, 70, 58);
      c.quadraticCurveTo(58, 52, 46, 58);
      c.closePath();
      c.fillStyle = '#16121e';
      c.fill();
      dot(c, 66, 49, 1.8, accent);
      break;
    case 4: // Eisenburg
      battlement(c, 24, 50, 22, 56, '#9aa4b6');
      battlement(c, 82, 50, 22, 56, '#9aa4b6');
      battlement(c, 44, 64, 40, 42, '#b8c2d2');
      c.fillStyle = '#1a1626';
      c.beginPath();
      c.moveTo(54, 106);
      c.lineTo(54, 86);
      c.arc(64, 86, 10, Math.PI, 0);
      c.lineTo(74, 106);
      c.closePath();
      c.fill();
      c.strokeStyle = '#6a7484';
      c.lineWidth = 2;
      for (let x = 57; x < 74; x += 5) {
        c.beginPath();
        c.moveTo(x, 80);
        c.lineTo(x, 106);
        c.stroke();
      }
      break;
    case 5: // Drachenschlucht
      fillPoly(c, [12, 108, 36, 60, 52, 108], '#7a3a1a');
      fillPoly(c, [76, 108, 94, 56, 116, 108], '#7a3a1a');
      // Drachenkopf
      c.beginPath();
      c.moveTo(36, 60);
      c.quadraticCurveTo(50, 30, 78, 34);
      c.lineTo(100, 44);
      c.lineTo(86, 52);
      c.lineTo(96, 58);
      c.quadraticCurveTo(70, 66, 56, 76);
      c.closePath();
      c.fillStyle = '#c84a1e';
      c.fill();
      ink(c);
      fillPoly(c, [58, 36, 52, 18, 68, 34], '#f0d8a0');
      dot(c, 72, 44, 3.4, '#ffe070');
      flame(c, 104, 70, 0.6, '#ff8a2a', '#ffe070');
      break;
    case 6: // Verfluchte Katakomben
      c.fillStyle = '#2a2236';
      c.beginPath();
      c.moveTo(26, 108);
      c.lineTo(26, 58);
      c.arc(64, 58, 38, Math.PI, 0);
      c.lineTo(102, 108);
      c.closePath();
      c.fill();
      ink(c);
      c.fillStyle = '#0c0814';
      c.beginPath();
      c.moveTo(40, 108);
      c.lineTo(40, 64);
      c.arc(64, 64, 24, Math.PI, 0);
      c.lineTo(88, 108);
      c.closePath();
      c.fill();
      skull(c, 64, 78, 0.8, '#d8d0bc', '#7a2ab0');
      dot(c, 64, 78, 18, 'rgba(180,106,255,0.15)');
      flame(c, 32, 40, 0.35, accent, '#ffffff');
      flame(c, 96, 40, 0.35, accent, '#ffffff');
      break;
    case 7: // Glutfeste
      flame(c, 40, 50, 0.8, '#ff5a2a', '#ffd040');
      flame(c, 88, 50, 0.8, '#ff5a2a', '#ffd040');
      battlement(c, 30, 66, 68, 40, '#3a2a2a');
      c.fillStyle = '#ff8a2a';
      for (const [x, y] of [
        [42, 76],
        [62, 76],
        [82, 76],
      ])
        c.fillRect(x, y, 6, 10);
      flame(c, 64, 40, 1.1, '#ff3a1a', '#ffe060');
      break;
    case 8: // Frostzinnen
      fillPoly(c, [14, 106, 46, 44, 78, 106], '#8aa4c8');
      fillPoly(c, [50, 106, 82, 30, 114, 106], '#a8c2e2');
      fillPoly(c, [46, 44, 38, 60, 46, 56, 54, 62], '#ffffff');
      fillPoly(c, [82, 30, 72, 50, 82, 44, 92, 52], '#ffffff');
      c.strokeStyle = '#e8fbff';
      c.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        c.beginPath();
        c.moveTo(34 + Math.cos(a) * 12, 34 + Math.sin(a) * 12);
        c.lineTo(34 - Math.cos(a) * 12, 34 - Math.sin(a) * 12);
        c.stroke();
      }
      break;
    case 9: {
      // Himmelsbastion
      const cloud = (x: number, y: number, s: number) => {
        for (const [dx, dy, r] of [
          [-12, 0, 9],
          [0, -6, 12],
          [13, 0, 9],
        ])
          dot(c, x + dx * s, y + dy * s, r * s, '#f4f6ff');
      };
      cloud(36, 96, 1.2);
      cloud(92, 98, 1.2);
      battlement(c, 50, 40, 28, 58, '#f2ead0');
      fillPoly(c, [46, 40, 64, 16, 82, 40], accent);
      // Flügel
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(64 + s * 14, 56);
        c.quadraticCurveTo(64 + s * 44, 34, 64 + s * 50, 50);
        c.quadraticCurveTo(64 + s * 38, 54, 64 + s * 42, 64);
        c.quadraticCurveTo(64 + s * 30, 62, 64 + s * 14, 70);
        c.closePath();
        c.fillStyle = '#ffffff';
        c.fill();
        ink(c, 1.6);
      }
      break;
    }
    default: {
      // Thron der Knochenkrone
      c.fillStyle = '#4a2a7a';
      c.beginPath();
      c.moveTo(36, 108);
      c.lineTo(36, 40);
      c.quadraticCurveTo(64, 20, 92, 40);
      c.lineTo(92, 108);
      c.closePath();
      c.fill();
      ink(c);
      c.fillStyle = '#2a1a4a';
      c.fillRect(44, 48, 40, 50);
      c.fillStyle = '#7a4ac0';
      c.fillRect(30, 84, 68, 12);
      skull(c, 64, 64, 0.95, '#f6efdc', '#2a1a22');
      fillPoly(c, [46, 44, 48, 26, 56, 36, 64, 22, 72, 36, 80, 26, 82, 44], '#ffd877');
      path(c, [46, 44, 48, 26, 56, 36, 64, 22, 72, 36, 80, 26, 82, 44]);
      ink(c, 2);
      dot(c, 64, 37, 3, '#e23a4a');
    }
  }
}

/** Zeichnet das Symbol der Arena n (1..10) in ein 128×128-Feld. */
export function drawArenaIcon(c: Ctx, n: number): void {
  const accent = getArenaConfig().arenas[n - 1]?.accent ?? '#e8b64a';
  const g = c.createRadialGradient(54, 44, 8, 64, 64, 64);
  g.addColorStop(0, '#2a2f6a');
  g.addColorStop(1, '#0a0d26');
  c.fillStyle = g;
  c.beginPath();
  c.arc(64, 64, 58, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.beginPath();
  c.arc(64, 64, 54, 0, Math.PI * 2);
  c.clip();
  // Schein in der Akzentfarbe
  const glow = c.createRadialGradient(64, 70, 4, 64, 70, 60);
  glow.addColorStop(0, accent + '66');
  glow.addColorStop(1, accent + '00');
  c.fillStyle = glow;
  c.fillRect(0, 0, 128, 128);
  drawSymbol(c, n, accent);
  c.restore();
  c.lineWidth = 6;
  c.strokeStyle = accent;
  c.beginPath();
  c.arc(64, 64, 58, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 1.5;
  c.strokeStyle = 'rgba(8,6,18,0.9)';
  c.beginPath();
  c.arc(64, 64, 61, 0, Math.PI * 2);
  c.stroke();
}

/** Textur des Arena-Symbols (einmal gezeichnet). */
export function arenaIconTexture(scene: Phaser.Scene, n: number): string {
  const key = `arena_icon_${n}`;
  canvasTexture(scene, key, 128, 128, 1.5, (c) => drawArenaIcon(c, n));
  return key;
}
