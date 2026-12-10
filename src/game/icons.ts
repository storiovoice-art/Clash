// Selbst gezeichnete Symbole (per Code), werden beim Start in Texturen umgewandelt.
import Phaser from 'phaser';
import { getConfig } from '../logic/config';
import { C } from './ui';

type G = Phaser.GameObjects.Graphics;
export const ICON_SIZE = 128;

function poly(g: G, pts: number[], color: number, alpha = 1): void {
  g.fillStyle(color, alpha);
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fillPath();
}

function skull(g: G, cx: number, cy: number, s: number): void {
  const bone = 0xeee5cc;
  g.fillStyle(0x000000, 0.25);
  g.fillEllipse(cx, cy + 40 * s, 60 * s, 12 * s);
  g.fillStyle(bone, 1);
  g.fillCircle(cx, cy - 6 * s, 32 * s);
  g.fillRoundedRect(cx - 20 * s, cy + 14 * s, 40 * s, 22 * s, 6 * s);
  g.fillStyle(0x2a2030, 1);
  g.fillEllipse(cx - 13 * s, cy - 4 * s, 18 * s, 20 * s);
  g.fillEllipse(cx + 13 * s, cy - 4 * s, 18 * s, 20 * s);
  poly(g, [cx, cy + 6 * s, cx - 5 * s, cy + 15 * s, cx + 5 * s, cy + 15 * s], 0x2a2030);
  g.lineStyle(3 * s, 0x2a2030, 1);
  for (let i = -1; i <= 1; i++) g.lineBetween(cx + i * 8 * s, cy + 22 * s, cx + i * 8 * s, cy + 34 * s);
  g.fillStyle(0xff5a3a, 1);
  g.fillCircle(cx - 13 * s, cy - 3 * s, 3.5 * s);
  g.fillCircle(cx + 13 * s, cy - 3 * s, 3.5 * s);
}

function knight(g: G, cx: number, cy: number, s: number): void {
  // Schwert hinter dem Helm
  g.lineStyle(9 * s, 0xb8c4d0, 1);
  g.lineBetween(cx + 30 * s, cy - 44 * s, cx - 28 * s, cy + 40 * s);
  g.lineStyle(12 * s, 0x7a5a2a, 1);
  g.lineBetween(cx - 22 * s, cy + 30 * s, cx - 34 * s, cy + 48 * s);
  // Helmbusch
  poly(g, [cx - 6 * s, cy - 40 * s, cx + 26 * s, cy - 56 * s, cx + 14 * s, cy - 30 * s], 0xc83a32);
  // Helm
  g.fillStyle(0x8e9cab, 1);
  g.fillCircle(cx, cy - 8 * s, 32 * s);
  g.fillRect(cx - 32 * s, cy - 8 * s, 64 * s, 36 * s);
  g.fillStyle(0xb5c2cf, 1);
  g.fillCircle(cx - 8 * s, cy - 18 * s, 14 * s);
  g.fillStyle(0x6a7886, 1);
  g.fillRect(cx - 3 * s, cy - 40 * s, 6 * s, 66 * s);
  g.fillStyle(0x1a1a24, 1);
  g.fillRoundedRect(cx - 26 * s, cy - 2 * s, 52 * s, 9 * s, 3 * s);
  g.fillStyle(0x6a7886, 1);
  for (let i = 0; i < 4; i++) g.fillCircle(cx - 12 * s + i * 8 * s, cy + 18 * s, 2.5 * s);
}

function dragon(g: G, cx: number, cy: number, s: number, body: number, belly: number, big: boolean): void {
  const wing = Phaser.Display.Color.IntegerToColor(body).darken(25).color;
  // Flügel
  const ws = big ? 1.25 : 0.95;
  poly(g, [cx - 8 * s, cy - 6 * s, cx - 58 * s * ws, cy - 40 * s * ws, cx - 50 * s * ws, cy - 6 * s, cx - 60 * s * ws, cy + 10 * s, cx - 14 * s, cy + 12 * s], wing);
  poly(g, [cx + 8 * s, cy - 6 * s, cx + 58 * s * ws, cy - 40 * s * ws, cx + 50 * s * ws, cy - 6 * s, cx + 60 * s * ws, cy + 10 * s, cx + 14 * s, cy + 12 * s], wing);
  // Körper
  g.fillStyle(body, 1);
  g.fillEllipse(cx, cy + 16 * s, 46 * s, 50 * s);
  g.fillStyle(belly, 1);
  g.fillEllipse(cx, cy + 22 * s, 26 * s, 32 * s);
  // Kopf
  g.fillStyle(body, 1);
  g.fillCircle(cx, cy - 18 * s, 22 * s);
  g.fillEllipse(cx, cy - 6 * s, 30 * s, 18 * s);
  // Hörner
  poly(g, [cx - 14 * s, cy - 32 * s, cx - 22 * s, cy - (big ? 56 : 46) * s, cx - 6 * s, cy - 36 * s], 0xf2e6c8);
  poly(g, [cx + 14 * s, cy - 32 * s, cx + 22 * s, cy - (big ? 56 : 46) * s, cx + 6 * s, cy - 36 * s], 0xf2e6c8);
  // Augen
  g.fillStyle(0xffffff, 1);
  g.fillCircle(cx - 9 * s, cy - 20 * s, (big ? 5 : 7) * s);
  g.fillCircle(cx + 9 * s, cy - 20 * s, (big ? 5 : 7) * s);
  g.fillStyle(big ? 0xffc020 : 0x1a1a1a, 1);
  g.fillCircle(cx - 9 * s, cy - 19 * s, (big ? 3 : 4) * s);
  g.fillCircle(cx + 9 * s, cy - 19 * s, (big ? 3 : 4) * s);
  // Nüstern
  g.fillStyle(0x000000, 0.5);
  g.fillCircle(cx - 4 * s, cy - 6 * s, 2 * s);
  g.fillCircle(cx + 4 * s, cy - 6 * s, 2 * s);
  if (big) {
    poly(g, [cx - 6 * s, cy + 2 * s, cx + 6 * s, cy + 2 * s, cx, cy + 14 * s], 0xffa030);
  }
}

function catapult(g: G, cx: number, cy: number, s: number): void {
  const wood = 0x8a5e32;
  const dark = 0x5a3a1a;
  g.fillStyle(dark, 1);
  g.fillRoundedRect(cx - 46 * s, cy + 14 * s, 92 * s, 14 * s, 4 * s);
  // Gestell
  g.lineStyle(10 * s, wood, 1);
  g.lineBetween(cx - 10 * s, cy + 18 * s, cx + 6 * s, cy - 14 * s);
  g.lineBetween(cx + 22 * s, cy + 18 * s, cx + 6 * s, cy - 14 * s);
  // Wurfarm
  g.lineStyle(9 * s, 0xa87a46, 1);
  g.lineBetween(cx + 30 * s, cy + 6 * s, cx - 32 * s, cy - 36 * s);
  g.fillStyle(dark, 1);
  g.fillEllipse(cx - 34 * s, cy - 38 * s, 22 * s, 12 * s);
  // Stein
  g.fillStyle(0x9a9a9e, 1);
  g.fillCircle(cx - 36 * s, cy - 48 * s, 13 * s);
  g.fillStyle(0xc4c4c8, 1);
  g.fillCircle(cx - 40 * s, cy - 52 * s, 5 * s);
  // Räder
  for (const wx of [-30, 30]) {
    g.fillStyle(dark, 1);
    g.fillCircle(cx + wx * s, cy + 30 * s, 15 * s);
    g.fillStyle(wood, 1);
    g.fillCircle(cx + wx * s, cy + 30 * s, 10 * s);
    g.fillStyle(dark, 1);
    g.fillCircle(cx + wx * s, cy + 30 * s, 4 * s);
  }
}

function slime(g: G, cx: number, cy: number, s: number): void {
  g.fillStyle(0x000000, 0.25);
  g.fillEllipse(cx, cy + 40 * s, 90 * s, 14 * s);
  g.fillStyle(0x3fae7c, 1);
  g.fillEllipse(cx, cy + 16 * s, 96 * s, 56 * s);
  g.fillCircle(cx, cy - 6 * s, 36 * s);
  g.fillStyle(0x5fd49c, 1);
  g.fillCircle(cx - 4 * s, cy - 10 * s, 28 * s);
  // Tropfen
  g.fillStyle(0x3fae7c, 1);
  g.fillCircle(cx + 40 * s, cy + 34 * s, 6 * s);
  g.fillCircle(cx - 44 * s, cy + 32 * s, 5 * s);
  // Glanz
  g.fillStyle(0xffffff, 0.6);
  g.fillEllipse(cx - 18 * s, cy - 26 * s, 14 * s, 9 * s);
  // Gesicht
  g.fillStyle(0x10301e, 1);
  g.fillCircle(cx - 12 * s, cy + 2 * s, 6 * s);
  g.fillCircle(cx + 12 * s, cy + 2 * s, 6 * s);
  g.fillRoundedRect(cx - 10 * s, cy + 14 * s, 20 * s, 5 * s, 2 * s);
}

function firepot(g: G, cx: number, cy: number, s: number): void {
  // Flammen
  poly(g, [cx - 30 * s, cy - 8 * s, cx - 20 * s, cy - 54 * s, cx - 4 * s, cy - 20 * s, cx + 6 * s, cy - 60 * s, cx + 18 * s, cy - 24 * s, cx + 30 * s, cy - 48 * s, cx + 32 * s, cy - 8 * s], 0xe8541e);
  poly(g, [cx - 18 * s, cy - 8 * s, cx - 10 * s, cy - 36 * s, cx, cy - 18 * s, cx + 8 * s, cy - 40 * s, cx + 20 * s, cy - 8 * s], 0xffb020);
  poly(g, [cx - 8 * s, cy - 6 * s, cx, cy - 24 * s, cx + 8 * s, cy - 6 * s], 0xfff0a0);
  // Topf
  g.fillStyle(0x7a4024, 1);
  g.fillEllipse(cx, cy + 18 * s, 76 * s, 60 * s);
  g.fillStyle(0x9a5634, 1);
  g.fillEllipse(cx - 8 * s, cy + 12 * s, 40 * s, 30 * s);
  g.fillStyle(0x5a2a14, 1);
  g.fillRoundedRect(cx - 34 * s, cy - 14 * s, 68 * s, 12 * s, 5 * s);
  // Verzierung
  g.lineStyle(3 * s, 0xd9a441, 1);
  g.strokeEllipse(cx, cy + 22 * s, 60 * s, 18 * s);
}

function crossbow(g: G, cx: number, cy: number, s: number): void {
  // Bogen
  g.lineStyle(9 * s, 0x6a4a2a, 1);
  g.beginPath();
  g.arc(cx, cy + 22 * s, 48 * s, Phaser.Math.DegToRad(200), Phaser.Math.DegToRad(340), false);
  g.strokePath();
  // Sehne
  g.lineStyle(2.5 * s, 0xe8dcc0, 1);
  g.lineBetween(cx - 45 * s, cy + 6 * s, cx, cy + 22 * s);
  g.lineBetween(cx + 45 * s, cy + 6 * s, cx, cy + 22 * s);
  // Schaft
  g.fillStyle(0x8a5e32, 1);
  g.fillRoundedRect(cx - 7 * s, cy - 34 * s, 14 * s, 82 * s, 4 * s);
  g.fillStyle(0x5a3a1a, 1);
  g.fillRect(cx - 9 * s, cy + 28 * s, 18 * s, 6 * s);
  // Bolzen
  g.lineStyle(4 * s, 0xc8ccd4, 1);
  g.lineBetween(cx, cy + 20 * s, cx, cy - 46 * s);
  poly(g, [cx - 8 * s, cy - 42 * s, cx + 8 * s, cy - 42 * s, cx, cy - 58 * s], 0xdde2ea);
}

function bonetower(g: G, cx: number, cy: number, s: number): void {
  const bone = 0xeee5cc;
  g.fillStyle(0x000000, 0.25);
  g.fillEllipse(cx, cy + 50 * s, 80 * s, 14 * s);
  g.fillStyle(0x6a5a4a, 1);
  g.fillRoundedRect(cx - 34 * s, cy + 30 * s, 68 * s, 18 * s, 4 * s);
  for (let i = 0; i < 3; i++) {
    const y = cy + 18 * s - i * 18 * s;
    g.fillStyle(bone, 1);
    g.fillRoundedRect(cx - 24 * s + i * 2 * s, y, 48 * s - i * 4 * s, 12 * s, 6 * s);
    g.fillCircle(cx - 26 * s + i * 2 * s, y + 3 * s, 6 * s);
    g.fillCircle(cx - 26 * s + i * 2 * s, y + 9 * s, 6 * s);
    g.fillCircle(cx + 26 * s - i * 2 * s, y + 3 * s, 6 * s);
    g.fillCircle(cx + 26 * s - i * 2 * s, y + 9 * s, 6 * s);
  }
  skull(g, cx, cy - 34 * s, 0.6 * s);
}

function fallback(g: G, cx: number, cy: number, s: number, color: number): void {
  poly(g, [cx, cy - 50 * s, cx + 42 * s, cy - 30 * s, cx + 36 * s, cy + 20 * s, cx, cy + 50 * s, cx - 36 * s, cy + 20 * s, cx - 42 * s, cy - 30 * s], color);
  g.lineStyle(5 * s, 0xffffff, 0.6);
  g.strokeCircle(cx, cy - 2 * s, 20 * s);
}

export function drawIcon(g: G, icon: string, cx: number, cy: number, s: number, fallbackColor = 0x888888): void {
  switch (icon) {
    case 'skull':
      return skull(g, cx, cy + 2 * s, 1.05 * s);
    case 'skulls':
      skull(g, cx - 28 * s, cy - 16 * s, 0.55 * s);
      skull(g, cx + 28 * s, cy - 16 * s, 0.55 * s);
      skull(g, cx, cy + 14 * s, 0.7 * s);
      return;
    case 'knight':
      return knight(g, cx, cy + 6 * s, s);
    case 'babydragon':
      return dragon(g, cx, cy + 4 * s, 0.95 * s, 0x5cbf5a, 0xd8e89a, false);
    case 'dragon':
      return dragon(g, cx, cy + 4 * s, s, 0xc8402e, 0xf0a060, true);
    case 'catapult':
      return catapult(g, cx, cy + 4 * s, s);
    case 'slime':
      return slime(g, cx, cy, s);
    case 'firepot':
      return firepot(g, cx, cy + 6 * s, s);
    case 'crossbow':
      return crossbow(g, cx, cy + 2 * s, s);
    case 'bonetower':
      return bonetower(g, cx, cy, s);
    default:
      return fallback(g, cx, cy, s, fallbackColor);
  }
}

function hexToInt(hex: string): number {
  return parseInt(hex.replace('#', ''), 16) || 0x888888;
}

/** Erzeugt alle Texturen auf einmal (Karten-Symbole, Einheiten, Türme, Geschosse, Effekte). */
export function generateTextures(scene: Phaser.Scene): void {
  for (const t of textureTasks(scene)) t();
}

/** Dieselben Texturen als einzelne Arbeitsschritte – für einen echten Ladebalken. */
export function textureTasks(scene: Phaser.Scene): (() => void)[] {
  const cfg = getConfig();
  const S = ICON_SIZE;
  const tasks: (() => void)[] = [];
  let gfx: Phaser.GameObjects.Graphics | null = null;
  const getG = () => (gfx ??= scene.make.graphics({ x: 0, y: 0 }, false));

  // Karten-Symbole
  const icons = new Set<string>();
  for (const c of cfg.cards) icons.add(c.icon);
  for (const u of Object.values(cfg.units)) icons.add(u.icon);
  for (const icon of icons) tasks.push(() => {
    const g = getG();
    g.clear();
    const card = cfg.cards.find((c) => c.icon === icon);
    drawIcon(g, icon, S / 2, S / 2, 1, card ? hexToInt(card.color) : 0x888888);
    g.generateTexture(`icon_${icon}`, S, S);
  });

  // Einheiten: Symbol auf Teamfarben-Scheibe
  for (const u of Object.values(cfg.units)) tasks.push(() => {
    const g = getG();
    for (const team of [0, 1]) {
      g.clear();
      const col = team === 0 ? C.player : C.enemy;
      const dark = team === 0 ? C.playerDark : C.enemyDark;
      if (u.building) {
        g.fillStyle(dark, 1);
        g.fillRoundedRect(6, 6, S - 12, S - 12, 18);
        g.lineStyle(6, col, 1);
        g.strokeRoundedRect(6, 6, S - 12, S - 12, 18);
      } else {
        g.fillStyle(dark, 1);
        g.fillCircle(S / 2, S / 2, S / 2 - 4);
        g.lineStyle(7, col, 1);
        g.strokeCircle(S / 2, S / 2, S / 2 - 6);
      }
      drawIcon(g, u.icon, S / 2, S / 2 + 2, 0.72, col);
      g.generateTexture(`unit_${u.id}_${team}`, S, S);
    }
  });

  tasks.push(() => {
  const g = getG();
  // Türme
  for (const team of [0, 1]) {
    const col = team === 0 ? C.player : C.enemy;
    const dark = team === 0 ? C.playerDark : C.enemyDark;
    // Wachturm
    g.clear();
    g.fillStyle(0x000000, 0.3);
    g.fillEllipse(64, 112, 110, 22);
    g.fillStyle(0x6e6878, 1);
    g.fillRoundedRect(14, 30, 100, 84, 10);
    g.fillStyle(0x8a8496, 1);
    g.fillRoundedRect(20, 36, 88, 72, 8);
    g.lineStyle(2, 0x5a5464, 1);
    for (let y = 50; y < 108; y += 16) g.lineBetween(20, y, 108, y);
    for (let x = 0; x < 4; x++) {
      g.fillStyle(0x6e6878, 1);
      g.fillRect(14 + x * 28, 18, 18, 18);
    }
    g.fillStyle(dark, 1);
    g.fillRoundedRect(40, 54, 48, 40, 6);
    g.fillStyle(col, 1);
    g.fillRoundedRect(44, 58, 40, 32, 5);
    drawIcon(g, 'skull', 64, 74, 0.32);
    g.generateTexture(`tower_guard_${team}`, 128, 128);
    // Thronturm
    g.clear();
    g.fillStyle(0x000000, 0.3);
    g.fillEllipse(80, 148, 150, 26);
    g.fillStyle(0x5e5868, 1);
    g.fillRoundedRect(10, 40, 140, 112, 14);
    g.fillStyle(0x7e7890, 1);
    g.fillRoundedRect(18, 48, 124, 96, 10);
    g.lineStyle(2, 0x524c5c, 1);
    for (let y = 64; y < 144; y += 18) g.lineBetween(18, y, 142, y);
    for (let x = 0; x < 5; x++) {
      g.fillStyle(0x5e5868, 1);
      g.fillRect(10 + x * 30, 24, 20, 20);
    }
    g.fillStyle(dark, 1);
    g.fillCircle(80, 94, 38);
    g.fillStyle(col, 1);
    g.fillCircle(80, 94, 32);
    // Krone
    poly(g, [54, 108, 54, 80, 66, 92, 80, 72, 94, 92, 106, 80, 106, 108], C.gold);
    g.fillStyle(0xfff0b0, 1);
    g.fillCircle(80, 72, 4);
    g.fillCircle(54, 80, 3);
    g.fillCircle(106, 80, 3);
    g.fillStyle(C.goldDark, 1);
    g.fillRect(54, 102, 52, 6);
    g.generateTexture(`tower_throne_${team}`, 160, 160);
  }
  // Trümmer
  g.clear();
  g.fillStyle(0x000000, 0.3);
  g.fillEllipse(64, 100, 110, 26);
  const rocks = [
    [30, 86, 18], [56, 92, 22], [86, 88, 18], [44, 70, 14], [74, 70, 16], [98, 76, 10], [62, 60, 10],
  ];
  for (const [x, y, r] of rocks) {
    g.fillStyle(0x4e4858, 1);
    g.fillCircle(x, y, r);
    g.fillStyle(0x6e6878, 1);
    g.fillCircle(x - r * 0.25, y - r * 0.25, r * 0.6);
  }
  g.generateTexture('rubble', 128, 128);

  // Geschosse
  g.clear();
  g.fillStyle(0xffa030, 1);
  g.fillCircle(16, 16, 12);
  g.fillStyle(0xfff0a0, 1);
  g.fillCircle(14, 14, 6);
  g.generateTexture('proj_fire', 32, 32);
  g.clear();
  g.fillStyle(0x8a8a90, 1);
  g.fillCircle(16, 16, 13);
  g.fillStyle(0xb8b8be, 1);
  g.fillCircle(12, 12, 5);
  g.generateTexture('proj_stone', 32, 32);
  g.clear();
  g.fillStyle(0xe8e0d0, 1);
  g.fillRect(2, 13, 26, 4);
  poly(g, [26, 9, 32, 15, 26, 21], 0xc8ccd4);
  g.generateTexture('proj_bolt', 32, 32);
  g.clear();
  g.fillStyle(0xffffff, 1);
  g.fillCircle(16, 16, 10);
  g.generateTexture('proj_tower', 32, 32);

  // Effekte
  g.clear();
  g.fillStyle(0xffffff, 1);
  g.fillCircle(32, 32, 30);
  g.generateTexture('fx_circle', 64, 64);
  g.clear();
  g.lineStyle(6, 0xffffff, 1);
  g.strokeCircle(64, 64, 58);
  g.generateTexture('fx_ring', 128, 128);
  g.clear();
  poly(g, [32, 0, 40, 24, 64, 32, 40, 40, 32, 64, 24, 40, 0, 32, 24, 24], 0xffffff);
  g.generateTexture('fx_star', 64, 64);
  // Krone (UI)
  g.clear();
  poly(g, [4, 40, 4, 12, 16, 24, 24, 4, 32, 24, 44, 12, 44, 40], 0xffffff);
  g.generateTexture('crown', 48, 44);
  // Mana-Tropfen
  g.clear();
  g.fillStyle(C.mana, 1);
  g.fillCircle(24, 30, 16);
  poly(g, [24, 2, 38, 24, 10, 24], C.mana);
  g.fillStyle(0xffffff, 0.45);
  g.fillCircle(18, 26, 5);
  g.lineStyle(2, 0xf0d0ff, 0.9);
  g.strokeCircle(24, 30, 16);
  g.generateTexture('mana_drop', 48, 48);

  });
  tasks.push(() => {
    gfx?.destroy();
    gfx = null;
  });
  return tasks;
}
