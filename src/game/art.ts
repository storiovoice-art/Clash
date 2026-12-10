// Per Code gezeichnete Grafiken für Ladescreen und Menüs (Canvas 2D -> Phaser-Texturen).
// Alles eigene Zeichnungen: Logo, Nachtszene in Schichten, Menü-Symbole, Button- und Panel-Flächen.
import Phaser from 'phaser';

type Ctx = CanvasRenderingContext2D;

/** Farbschema der Menüs: Dunkelblau, Violett, Gold-Akzent. */
export const M = {
  navy0: '#070b1f',
  navy1: '#0f1638',
  navy2: '#18214f',
  violet0: '#2a1f5c',
  violet1: '#4a35a0',
  violet2: '#7d5ce0',
  violetLight: '#b9a6ff',
  gold: '#e8b64a',
  goldLight: '#ffd877',
  goldDark: '#9a6a1c',
  text: '#f1ecff',
  textDim: '#a8a2cc',
  good: '#7fe08a',
  bad: '#ff7a6a',
  // Zahlen für Phaser
  nGold: 0xe8b64a,
  nViolet: 0x7d5ce0,
  nNavy: 0x0f1638,
};

/** Zeichnet in eine neue Canvas-Textur. scale = Pixel pro logischem Pixel (für scharfe Darstellung). */
export function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number, scale: number, draw: (ctx: Ctx) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, Math.ceil(w * scale), Math.ceil(h * scale));
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.save();
  ctx.scale(scale, scale);
  draw(ctx);
  ctx.restore();
  tex.refresh();
}

export function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------------------------------------------------------------- Logo

/** Spiel-Emblem (wie das App-Icon): Totenkopf mit Krone im goldenen Ring. Größe = Kantenlänge. */
export function drawEmblem(ctx: Ctx, size: number, withBackground = true): void {
  ctx.save();
  ctx.scale(size / 512, size / 512);
  if (withBackground) {
    const bg = ctx.createRadialGradient(256, 210, 20, 256, 256, 250);
    bg.addColorStop(0, '#3e2f6e');
    bg.addColorStop(1, '#0d0b22');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(256, 256, 238, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 16;
    const ring = ctx.createLinearGradient(0, 30, 0, 480);
    ring.addColorStop(0, M.goldLight);
    ring.addColorStop(1, M.goldDark);
    ctx.strokeStyle = ring;
    ctx.beginPath();
    ctx.arc(256, 256, 228, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(232,182,74,0.55)';
    ctx.beginPath();
    ctx.arc(256, 256, 204, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Schatten
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(256, 420, 110, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  // Schädel
  const bone = ctx.createLinearGradient(0, 170, 0, 410);
  bone.addColorStop(0, '#fbf5e4');
  bone.addColorStop(1, '#d9cca8');
  ctx.fillStyle = bone;
  ctx.beginPath();
  ctx.arc(256, 280, 104, 0, Math.PI * 2);
  ctx.fill();
  roundRectPath(ctx, 192, 330, 128, 74, 18);
  ctx.fill();
  ctx.fillStyle = '#231a33';
  ctx.beginPath();
  ctx.ellipse(214, 286, 30, 34, 0, 0, Math.PI * 2);
  ctx.ellipse(298, 286, 30, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5a3a';
  ctx.shadowColor = '#ff5a3a';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(214, 290, 11, 0, Math.PI * 2);
  ctx.arc(298, 290, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#231a33';
  ctx.beginPath();
  ctx.moveTo(256, 318);
  ctx.lineTo(240, 350);
  ctx.lineTo(272, 350);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#231a33';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  for (const x of [230, 256, 282]) {
    ctx.beginPath();
    ctx.moveTo(x, 372);
    ctx.lineTo(x, 398);
    ctx.stroke();
  }
  // Krone
  const gold = ctx.createLinearGradient(0, 96, 0, 220);
  gold.addColorStop(0, M.goldLight);
  gold.addColorStop(1, '#c08a2a');
  ctx.fillStyle = gold;
  ctx.strokeStyle = '#6a4a10';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(160, 214);
  ctx.lineTo(160, 128);
  ctx.lineTo(208, 170);
  ctx.lineTo(256, 96);
  ctx.lineTo(304, 170);
  ctx.lineTo(352, 128);
  ctx.lineTo(352, 214);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, 160, 200, 192, 20, 4);
  ctx.fillStyle = '#c08a2a';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#d9504a';
  ctx.beginPath();
  ctx.arc(256, 160, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5aa8ff';
  ctx.beginPath();
  ctx.arc(200, 184, 9, 0, Math.PI * 2);
  ctx.arc(312, 184, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Weiches Leuchten (für Glühwürmchen, Sterne, Logo-Schein). */
function glow(ctx: Ctx, cx: number, cy: number, r: number, color: string, inner = 1): void {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, color.replace('A', String(inner)));
  g.addColorStop(0.35, color.replace('A', String(inner * 0.45)));
  g.addColorStop(1, color.replace('A', '0'));
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

// ---------------------------------------------------------------- Nachtszene

export const SCENE_LAYERS = {
  far: { w: 800, h: 380 },
  castle: { w: 800, h: 560 },
  mid: { w: 840, h: 360 },
  fog: { w: 720, h: 240 },
  near: { w: 860, h: 300 },
};

function drawSky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, 1280);
  g.addColorStop(0, '#050817');
  g.addColorStop(0.35, '#0e1538');
  g.addColorStop(0.62, '#221c56');
  g.addColorStop(0.8, '#3a2a66');
  g.addColorStop(1, '#1a1338');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 720, 1280);
  const rnd = seeded(7);
  for (let i = 0; i < 220; i++) {
    const x = rnd() * 720;
    const y = rnd() * 820;
    const r = rnd() < 0.85 ? 0.6 + rnd() * 0.8 : 1.4 + rnd();
    ctx.fillStyle = `rgba(255,250,235,${(0.25 + rnd() * 0.6) * (1 - y / 1100)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // leichter Horizont-Schein
  const h = ctx.createRadialGradient(360, 980, 40, 360, 980, 520);
  h.addColorStop(0, 'rgba(160,110,255,0.22)');
  h.addColorStop(1, 'rgba(160,110,255,0)');
  ctx.fillStyle = h;
  ctx.fillRect(0, 500, 720, 780);
}

function drawMoon(ctx: Ctx): void {
  glow(ctx, 110, 110, 110, 'rgba(255,236,190,A)', 0.35);
  const d = ctx.createRadialGradient(96, 96, 6, 110, 110, 48);
  d.addColorStop(0, '#fffbea');
  d.addColorStop(1, '#e6d9b0');
  ctx.fillStyle = d;
  ctx.beginPath();
  ctx.arc(110, 110, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(170,150,110,0.35)';
  for (const [x, y, r] of [
    [96, 98, 9],
    [124, 122, 7],
    [118, 92, 5],
    [92, 126, 4],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Hügelkette als weiche Linie mit Zufallshöhen. */
function hills(ctx: Ctx, w: number, h: number, base: number, amp: number, n: number, seed: number, fill: string | CanvasGradient): void {
  const rnd = seeded(seed);
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) pts.push([(i / n) * w, base - rnd() * amp]);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1];
    const [x, y] = pts[i];
    ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
  }
  ctx.lineTo(w, pts[pts.length - 1][1]);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

function drawFar(ctx: Ctx): void {
  const { w, h } = SCENE_LAYERS.far;
  const g = ctx.createLinearGradient(0, 120, 0, h);
  g.addColorStop(0, '#2a2766');
  g.addColorStop(1, '#171a44');
  hills(ctx, w, h, 200, 140, 9, 11, g);
}

function tower(ctx: Ctx, x: number, top: number, w: number, bottom: number, roof: boolean): void {
  ctx.fillRect(x, top, w, bottom - top);
  if (roof) {
    ctx.beginPath();
    ctx.moveTo(x - 6, top);
    ctx.lineTo(x + w / 2, top - w * 1.3);
    ctx.lineTo(x + w + 6, top);
    ctx.closePath();
    ctx.fill();
  } else {
    const n = Math.max(2, Math.round(w / 12));
    const cw = w / (n * 2 - 1);
    for (let i = 0; i < n; i++) ctx.fillRect(x + i * cw * 2, top - 10, cw, 10);
  }
}

function drawCastle(ctx: Ctx): void {
  const { w, h } = SCENE_LAYERS.castle;
  const col = '#130f30';
  // Burghügel
  const hill = ctx.createLinearGradient(0, 300, 0, h);
  hill.addColorStop(0, '#1d1846');
  hill.addColorStop(1, '#120f30');
  ctx.fillStyle = hill;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, 470);
  ctx.quadraticCurveTo(160, 400, 300, 380);
  ctx.quadraticCurveTo(420, 368, 560, 420);
  ctx.quadraticCurveTo(700, 470, w, 450);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  // Burg
  ctx.fillStyle = col;
  ctx.fillRect(210, 300, 300, 90); // Mauer
  for (let i = 0; i < 13; i++) ctx.fillRect(210 + i * 24, 290, 12, 12);
  tower(ctx, 190, 230, 44, 392, true);
  tower(ctx, 486, 240, 44, 392, true);
  tower(ctx, 320, 150, 80, 392, false); // Bergfried
  tower(ctx, 340, 90, 40, 160, true);
  tower(ctx, 262, 250, 34, 300, true);
  tower(ctx, 424, 236, 34, 300, true);
  // Fahne
  ctx.fillRect(359, 18, 3, 26);
  ctx.fillStyle = '#7d5ce0';
  ctx.beginPath();
  ctx.moveTo(362, 20);
  ctx.lineTo(392, 27);
  ctx.lineTo(362, 34);
  ctx.closePath();
  ctx.fill();
  // Tor
  ctx.fillStyle = '#08061a';
  ctx.beginPath();
  ctx.moveTo(342, 392);
  ctx.lineTo(342, 352);
  ctx.quadraticCurveTo(360, 330, 378, 352);
  ctx.lineTo(378, 392);
  ctx.closePath();
  ctx.fill();
  // erleuchtete Fenster
  ctx.shadowColor = 'rgba(255,190,90,0.9)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffc469';
  for (const [x, y] of [
    [352, 190], [372, 190], [352, 240], [206, 290], [500, 300], [276, 268], [436, 256], [362, 112],
  ]) ctx.fillRect(x, y, 6, 10);
  ctx.shadowBlur = 0;
}

function pine(ctx: Ctx, x: number, base: number, hgt: number): void {
  const w = hgt * 0.42;
  for (let i = 0; i < 3; i++) {
    const t = base - (hgt * i) / 3.2;
    ctx.beginPath();
    ctx.moveTo(x - w * (1 - i * 0.22), t);
    ctx.lineTo(x, t - hgt * 0.48);
    ctx.lineTo(x + w * (1 - i * 0.22), t);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(x - 2, base - 2, 4, 10);
}

function drawMid(ctx: Ctx): void {
  const { w, h } = SCENE_LAYERS.mid;
  hills(ctx, w, h, 150, 70, 7, 23, '#0d0b26');
  ctx.fillStyle = '#0d0b26';
  const rnd = seeded(5);
  for (let i = 0; i < 16; i++) {
    const x = rnd() * w;
    const base = 150 - rnd() * 40 + 30;
    pine(ctx, x, base, 50 + rnd() * 50);
  }
}

function drawFog(ctx: Ctx): void {
  const { w, h } = SCENE_LAYERS.fog;
  const rnd = seeded(31);
  for (let i = 0; i < 14; i++) {
    const x = rnd() * w;
    const y = h * 0.35 + rnd() * h * 0.35;
    const r = 70 + rnd() * 90;
    for (const dx of [-w, 0, w]) {
      const g = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, r);
      g.addColorStop(0, 'rgba(190,180,255,0.16)');
      g.addColorStop(1, 'rgba(190,180,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + dx - r, y - r, r * 2, r * 2);
    }
  }
}

function drawNear(ctx: Ctx): void {
  const { w, h } = SCENE_LAYERS.near;
  const g = ctx.createLinearGradient(0, 40, 0, h);
  g.addColorStop(0, '#0a0818');
  g.addColorStop(1, '#040309');
  hills(ctx, w, h, 110, 60, 6, 41, g);
  ctx.fillStyle = '#0a0818';
  const rnd = seeded(9);
  // Grasbüschel
  for (let i = 0; i < 70; i++) {
    const x = rnd() * w;
    const y = 100 + rnd() * 30;
    const hh = 8 + rnd() * 14;
    ctx.beginPath();
    ctx.moveTo(x - 3, y + 6);
    ctx.lineTo(x - 5 + rnd() * 4, y - hh);
    ctx.lineTo(x + 1, y + 2);
    ctx.lineTo(x + 4 + rnd() * 3, y - hh * 0.8);
    ctx.lineTo(x + 4, y + 6);
    ctx.closePath();
    ctx.fill();
  }
  // Holzzaun links, Grabkreuz rechts
  ctx.fillStyle = '#0c0a1c';
  for (let i = 0; i < 5; i++) ctx.fillRect(40 + i * 34, 70 + i * 3, 7, 50);
  ctx.fillRect(36, 84, 170, 6);
  ctx.fillRect(36, 104, 170, 6);
  ctx.fillRect(700, 50, 8, 64);
  ctx.fillRect(686, 66, 36, 7);
}

function drawBat(ctx: Ctx): void {
  ctx.fillStyle = '#05040d';
  ctx.beginPath();
  ctx.moveTo(32, 18);
  ctx.quadraticCurveTo(20, 2, 2, 8);
  ctx.quadraticCurveTo(10, 14, 8, 22);
  ctx.quadraticCurveTo(18, 16, 24, 24);
  ctx.lineTo(32, 26);
  ctx.lineTo(40, 24);
  ctx.quadraticCurveTo(46, 16, 56, 22);
  ctx.quadraticCurveTo(54, 14, 62, 8);
  ctx.quadraticCurveTo(44, 2, 32, 18);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(32, 20, 5, 0, Math.PI * 2);
  ctx.fill();
}

export function backgroundTasks(scene: Phaser.Scene): (() => void)[] {
  const L = SCENE_LAYERS;
  return [
    () => canvasTexture(scene, 'bg_sky', 720, 1280, 1, drawSky),
    () => canvasTexture(scene, 'bg_moon', 220, 220, 1.5, drawMoon),
    () => canvasTexture(scene, 'bg_far', L.far.w, L.far.h, 1.5, drawFar),
    () => canvasTexture(scene, 'bg_castle', L.castle.w, L.castle.h, 1.5, drawCastle),
    () => canvasTexture(scene, 'bg_mid', L.mid.w, L.mid.h, 1.5, drawMid),
    () => canvasTexture(scene, 'bg_fog', L.fog.w, L.fog.h, 1, drawFog),
    () => canvasTexture(scene, 'bg_near', L.near.w, L.near.h, 1.5, drawNear),
    () => canvasTexture(scene, 'bg_bat', 64, 32, 1.5, drawBat),
    () => canvasTexture(scene, 'bg_firefly', 32, 32, 1, (c) => glow(c, 16, 16, 16, 'rgba(225,255,150,A)')),
    () => canvasTexture(scene, 'bg_star', 24, 24, 1, (c) => glow(c, 12, 12, 12, 'rgba(255,255,255,A)')),
    () => canvasTexture(scene, 'logo_glow', 256, 256, 1, (c) => glow(c, 128, 128, 128, 'rgba(150,110,255,A)', 0.55)),
    () => canvasTexture(scene, 'logo_emblem', 256, 256, 2, (c) => drawEmblem(c, 256)),
  ];
}

// ---------------------------------------------------------------- Menü-Symbole

function stroke(ctx: Ctx, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

const ICONS: Record<string, (ctx: Ctx) => void> = {
  // Schwert
  play: (c) => {
    stroke(c, M.goldLight, 5);
    c.beginPath();
    c.moveTo(14, 50);
    c.lineTo(48, 16);
    c.stroke();
    c.fillStyle = '#e8ecf4';
    c.beginPath();
    c.moveTo(48, 10);
    c.lineTo(54, 10);
    c.lineTo(54, 16);
    c.lineTo(26, 44);
    c.lineTo(20, 38);
    c.closePath();
    c.fill();
    stroke(c, M.gold, 6);
    c.beginPath();
    c.moveTo(14, 34);
    c.lineTo(30, 50);
    c.stroke();
    c.fillStyle = M.gold;
    c.beginPath();
    c.arc(12, 52, 5, 0, Math.PI * 2);
    c.fill();
  },
  // Kartenstapel
  deck: (c) => {
    c.fillStyle = M.violet1;
    roundRectPath(c, 12, 14, 30, 40, 5);
    c.fill();
    stroke(c, M.violetLight, 2.5);
    c.stroke();
    c.save();
    c.translate(32, 32);
    c.rotate(0.25);
    c.fillStyle = M.violet2;
    roundRectPath(c, -12, -22, 30, 40, 5);
    c.fill();
    stroke(c, M.goldLight, 2.5);
    c.stroke();
    c.fillStyle = M.goldLight;
    c.beginPath();
    c.arc(3, -2, 6, 0, Math.PI * 2);
    c.fill();
    c.restore();
  },
  // Buch
  book: (c) => {
    c.fillStyle = '#5a3a8a';
    roundRectPath(c, 10, 12, 44, 40, 4);
    c.fill();
    c.fillStyle = '#efe6cc';
    c.fillRect(14, 15, 18, 33);
    c.fillRect(33, 15, 18, 33);
    stroke(c, '#8a7a5a', 1.5);
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(17, 22 + i * 6);
      c.lineTo(29, 22 + i * 6);
      c.moveTo(36, 22 + i * 6);
      c.lineTo(48, 22 + i * 6);
      c.stroke();
    }
    c.fillStyle = M.gold;
    c.fillRect(31, 12, 3, 40);
  },
  // Balkendiagramm
  stats: (c) => {
    const bars: [number, number, string][] = [
      [12, 26, M.violet2],
      [26, 14, M.goldLight],
      [40, 34, M.violetLight],
    ];
    for (const [x, hgt, col] of bars) {
      c.fillStyle = col;
      roundRectPath(c, x, 52 - hgt - 4, 11, hgt + 4, 3);
      c.fill();
    }
    stroke(c, '#e8e2ff', 3);
    c.beginPath();
    c.moveTo(8, 54);
    c.lineTo(56, 54);
    c.stroke();
  },
  // Zahnrad
  gear: (c) => {
    c.fillStyle = '#c9c2e8';
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 ? 18 : 24;
      c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
    c.fillStyle = M.violet0;
    c.beginPath();
    c.arc(32, 32, 8, 0, Math.PI * 2);
    c.fill();
  },
  // Info
  info: (c) => {
    c.fillStyle = M.violet1;
    c.beginPath();
    c.arc(32, 32, 24, 0, Math.PI * 2);
    c.fill();
    stroke(c, M.goldLight, 3);
    c.stroke();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(32, 20, 4, 0, Math.PI * 2);
    c.fill();
    roundRectPath(c, 28, 28, 8, 20, 3);
    c.fill();
  },
  // Zurück-Pfeil
  back: (c) => {
    stroke(c, '#efeaff', 6);
    c.beginPath();
    c.moveTo(38, 14);
    c.lineTo(20, 32);
    c.lineTo(38, 50);
    c.stroke();
  },
  // Pfeil nach rechts (für Moduskarten)
  chevron: (c) => {
    stroke(c, M.goldLight, 6);
    c.beginPath();
    c.moveTo(24, 14);
    c.lineTo(42, 32);
    c.lineTo(24, 50);
    c.stroke();
  },
  // Mülleimer (Daten löschen)
  trash: (c) => {
    c.fillStyle = '#ffb0a8';
    roundRectPath(c, 18, 22, 28, 32, 4);
    c.fill();
    c.fillRect(14, 15, 36, 5);
    c.fillRect(27, 10, 10, 6);
    c.fillStyle = '#7a2030';
    for (const x of [24, 31, 38]) c.fillRect(x, 27, 3, 22);
  },
  // Würfel (Zufall, neu würfeln)
  dice: (c) => {
    c.fillStyle = '#efeaff';
    roundRectPath(c, 12, 12, 40, 40, 9);
    c.fill();
    stroke(c, M.violet1, 2.5);
    c.stroke();
    c.fillStyle = M.violet0;
    for (const [x, y] of [
      [22, 22],
      [42, 22],
      [32, 32],
      [22, 42],
      [42, 42],
    ]) {
      c.beginPath();
      c.arc(x, y, 4, 0, Math.PI * 2);
      c.fill();
    }
  },
  // Münze: Goldtaler mit Rand und kleiner Knochenkrone
  coin: (c) => {
    const g = c.createRadialGradient(26, 24, 4, 32, 32, 28);
    g.addColorStop(0, '#fff2b0');
    g.addColorStop(0.55, M.gold);
    g.addColorStop(1, M.goldDark);
    c.fillStyle = g;
    c.beginPath();
    c.arc(32, 32, 27, 0, Math.PI * 2);
    c.fill();
    stroke(c, '#6b4410', 3);
    c.stroke();
    stroke(c, 'rgba(255,240,190,0.8)', 2);
    c.beginPath();
    c.arc(32, 32, 20, 0, Math.PI * 2);
    c.stroke();
    // Krone
    c.fillStyle = '#7a4e12';
    c.beginPath();
    c.moveTo(20, 40);
    c.lineTo(18, 24);
    c.lineTo(25, 31);
    c.lineTo(32, 20);
    c.lineTo(39, 31);
    c.lineTo(46, 24);
    c.lineTo(44, 40);
    c.closePath();
    c.fill();
    c.fillStyle = '#fff2b0';
    c.fillRect(21, 41, 22, 3);
  },
  // Goldener Stern (Held)
  heroStar: (c) => {
    c.fillStyle = M.goldLight;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 27 : 12;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      c.lineTo(32 + Math.cos(a) * r, 33 + Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
    stroke(c, '#7a4e12', 3);
    c.stroke();
  },
  // Sprechblase (Chat im Match)
  chat: (c) => {
    c.fillStyle = '#efeaff';
    roundRectPath(c, 8, 12, 48, 32, 12);
    c.fill();
    c.beginPath();
    c.moveTo(18, 40);
    c.lineTo(14, 54);
    c.lineTo(30, 42);
    c.closePath();
    c.fill();
    stroke(c, M.violet1, 2.5);
    roundRectPath(c, 8, 12, 48, 32, 12);
    c.stroke();
    c.fillStyle = M.violet0;
    for (const x of [21, 32, 43]) {
      c.beginPath();
      c.arc(x, 28, 3.6, 0, Math.PI * 2);
      c.fill();
    }
  },
  // Lautsprecher durchgestrichen (Gegner stumm)
  mute: (c) => {
    c.fillStyle = '#efeaff';
    c.beginPath();
    c.moveTo(10, 25);
    c.lineTo(20, 25);
    c.lineTo(32, 14);
    c.lineTo(32, 50);
    c.lineTo(20, 39);
    c.lineTo(10, 39);
    c.closePath();
    c.fill();
    stroke(c, M.violet1, 2);
    c.stroke();
    stroke(c, '#ff7a6a', 4.5);
    c.beginPath();
    c.moveTo(38, 22);
    c.lineTo(54, 42);
    c.moveTo(54, 22);
    c.lineTo(38, 42);
    c.stroke();
  },
  // Pokal
  trophy: (c) => {
    c.fillStyle = M.gold;
    c.beginPath();
    c.moveTo(18, 12);
    c.lineTo(46, 12);
    c.quadraticCurveTo(46, 38, 32, 40);
    c.quadraticCurveTo(18, 38, 18, 12);
    c.fill();
    stroke(c, M.goldLight, 3);
    c.beginPath();
    c.arc(16, 20, 7, Math.PI * 0.5, Math.PI * 1.5);
    c.moveTo(48, 13);
    c.arc(48, 20, 7, -Math.PI * 0.5, Math.PI * 0.5);
    c.stroke();
    c.fillStyle = M.goldDark;
    c.fillRect(29, 40, 6, 8);
    roundRectPath(c, 20, 48, 24, 7, 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.fillRect(24, 15, 4, 16);
  },
  // Person (Profil)
  profile: (c) => {
    c.fillStyle = M.violetLight;
    c.beginPath();
    c.arc(32, 22, 11, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(12, 54);
    c.quadraticCurveTo(14, 36, 32, 36);
    c.quadraticCurveTo(50, 36, 52, 54);
    c.closePath();
    c.fill();
    c.fillStyle = M.goldLight;
    c.beginPath();
    c.moveTo(22, 12);
    c.lineTo(24, 4);
    c.lineTo(28, 9);
    c.lineTo(32, 2);
    c.lineTo(36, 9);
    c.lineTo(40, 4);
    c.lineTo(42, 12);
    c.closePath();
    c.fill();
  },
  // Arena (Turm mit Fahne)
  arena: (c) => {
    c.fillStyle = '#c9c2e8';
    c.fillRect(18, 24, 28, 30);
    for (let i = 0; i < 3; i++) c.fillRect(16 + i * 12, 16, 8, 9);
    c.fillStyle = M.violet0;
    roundRectPath(c, 27, 38, 10, 16, 5);
    c.fill();
    stroke(c, M.goldLight, 2.5);
    c.beginPath();
    c.moveTo(32, 16);
    c.lineTo(32, 4);
    c.stroke();
    c.fillStyle = M.gold;
    c.beginPath();
    c.moveTo(33, 4);
    c.lineTo(46, 8);
    c.lineTo(33, 12);
    c.closePath();
    c.fill();
  },
};

const MODE_ICONS: Record<string, (ctx: Ctx) => void> = {
  // Gekreuzte Schwerter
  duel: (c) => {
    for (const s of [1, -1]) {
      c.save();
      c.translate(48, 48);
      c.scale(s, 1);
      c.rotate(-Math.PI / 4);
      c.fillStyle = '#e8ecf4';
      c.beginPath();
      c.moveTo(-5, 18);
      c.lineTo(-5, -30);
      c.lineTo(0, -40);
      c.lineTo(5, -30);
      c.lineTo(5, 18);
      c.closePath();
      c.fill();
      c.fillStyle = M.gold;
      c.fillRect(-14, 16, 28, 6);
      c.fillStyle = '#7a5020';
      c.fillRect(-3, 22, 6, 14);
      c.fillStyle = M.gold;
      c.beginPath();
      c.arc(0, 38, 4, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  },
  // Zwei Mana-Tropfen
  doubleMana: (c) => {
    const drop = (x: number, y: number, s: number, col: string) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(x, y - 26 * s);
      c.quadraticCurveTo(x + 22 * s, y, x + 16 * s, y + 10 * s);
      c.arc(x, y + 8 * s, 16 * s, 0.1, Math.PI - 0.1);
      c.quadraticCurveTo(x - 22 * s, y, x, y - 26 * s);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath();
      c.arc(x - 6 * s, y + 4 * s, 4 * s, 0, Math.PI * 2);
      c.fill();
    };
    drop(36, 42, 1, '#8a3ad0');
    drop(60, 54, 1.1, '#c070ff');
  },
  // Würfel
  randomDeck: (c) => {
    c.save();
    c.translate(48, 48);
    c.rotate(0.2);
    c.fillStyle = '#efe6cc';
    roundRectPath(c, -26, -26, 52, 52, 10);
    c.fill();
    stroke(c, M.gold, 3);
    c.stroke();
    c.fillStyle = '#2a1f5c';
    for (const [x, y] of [[-13, -13], [13, -13], [0, 0], [-13, 13], [13, 13]]) {
      c.beginPath();
      c.arc(x, y, 5, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  },
  // Schild mit Wellen
  survival: (c) => {
    c.fillStyle = M.violet1;
    c.beginPath();
    c.moveTo(48, 10);
    c.lineTo(80, 20);
    c.quadraticCurveTo(80, 64, 48, 86);
    c.quadraticCurveTo(16, 64, 16, 20);
    c.closePath();
    c.fill();
    stroke(c, M.goldLight, 4);
    c.stroke();
    stroke(c, '#e8e2ff', 4);
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      const y = 34 + i * 14;
      c.moveTo(30, y);
      c.quadraticCurveTo(39, y - 8, 48, y);
      c.quadraticCurveTo(57, y + 8, 66, y);
      c.stroke();
    }
  },
  // Zielscheibe
  practice: (c) => {
    const cols = ['#e8e2ff', '#c0392b', '#e8e2ff', '#c0392b'];
    cols.forEach((col, i) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(48, 48, 36 - i * 9, 0, Math.PI * 2);
      c.fill();
    });
    stroke(c, M.gold, 4);
    c.beginPath();
    c.moveTo(48, 48);
    c.lineTo(82, 16);
    c.stroke();
    c.fillStyle = M.goldLight;
    c.beginPath();
    c.moveTo(84, 12);
    c.lineTo(86, 24);
    c.lineTo(74, 22);
    c.closePath();
    c.fill();
  },
};

export function iconTasks(scene: Phaser.Scene): (() => void)[] {
  const t: (() => void)[] = [];
  for (const [k, fn] of Object.entries(ICONS)) t.push(() => canvasTexture(scene, `ui_${k}`, 64, 64, 2, fn));
  for (const [k, fn] of Object.entries(MODE_ICONS)) t.push(() => canvasTexture(scene, `mode_${k}`, 96, 96, 2, fn));
  return t;
}

// ---------------------------------------------------------------- Buttons und Panels

export type ButtonStyle = 'primary' | 'secondary' | 'danger' | 'ghost';

const BTN: Record<ButtonStyle, { top: string; bottom: string; border: string; bw: number }> = {
  primary: { top: '#7a5ae6', bottom: '#3a2690', border: M.gold, bw: 3 },
  secondary: { top: 'rgba(38,48,110,0.9)', bottom: 'rgba(19,26,70,0.9)', border: '#7d6cd8', bw: 2 },
  danger: { top: '#a33a4a', bottom: '#561626', border: '#ff9a8a', bw: 2 },
  ghost: { top: 'rgba(40,46,100,0.75)', bottom: 'rgba(20,24,60,0.75)', border: 'rgba(185,166,255,0.6)', bw: 2 },
};

/** Liefert (und erzeugt bei Bedarf) die Textur einer Schaltfläche. */
export function buttonTexture(scene: Phaser.Scene, style: ButtonStyle, w: number, h: number): string {
  const key = `btn_${style}_${w}x${h}`;
  const st = BTN[style];
  const r = Math.min(22, h / 2);
  canvasTexture(scene, key, w + 8, h + 10, 2, (c) => {
    // Schatten
    c.fillStyle = 'rgba(0,0,0,0.45)';
    roundRectPath(c, 4, 8, w, h, r);
    c.fill();
    const g = c.createLinearGradient(0, 2, 0, h + 2);
    g.addColorStop(0, st.top);
    g.addColorStop(1, st.bottom);
    c.fillStyle = g;
    roundRectPath(c, 4, 2, w, h, r);
    c.fill();
    // Glanzkante oben
    const hl = c.createLinearGradient(0, 2, 0, h * 0.55);
    hl.addColorStop(0, 'rgba(255,255,255,0.22)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = hl;
    roundRectPath(c, 7, 5, w - 6, h * 0.5, r - 3);
    c.fill();
    c.strokeStyle = st.border;
    c.lineWidth = st.bw;
    roundRectPath(c, 4 + st.bw / 2, 2 + st.bw / 2, w - st.bw, h - st.bw, r);
    c.stroke();
  });
  return key;
}

/** Halbtransparente Fläche mit Verlauf und Rand (für Karten, Abschnitte, Dialoge). */
export function panelTexture(scene: Phaser.Scene, w: number, h: number, accent = false, alpha = 0.86): string {
  const key = `panel_${w}x${h}_${accent ? 'a' : 'n'}_${alpha}`;
  canvasTexture(scene, key, w + 8, h + 10, 1.5, (c) => {
    c.fillStyle = 'rgba(0,0,0,0.35)';
    roundRectPath(c, 4, 8, w, h, 20);
    c.fill();
    const g = c.createLinearGradient(0, 2, 0, h);
    g.addColorStop(0, `rgba(30,36,88,${alpha})`);
    g.addColorStop(1, `rgba(16,18,52,${alpha})`);
    c.fillStyle = g;
    roundRectPath(c, 4, 2, w, h, 20);
    c.fill();
    c.strokeStyle = accent ? 'rgba(232,182,74,0.85)' : 'rgba(125,108,216,0.65)';
    c.lineWidth = 2;
    roundRectPath(c, 5, 3, w - 2, h - 2, 19);
    c.stroke();
  });
  return key;
}
