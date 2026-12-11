// Zeichnet die Figuren beim Laden EINMAL in Texturen (je Figur und Team eine Textur mit allen
// Animationsbildern). Im Match werden nur noch diese Bilder angezeigt – kein Neuzeichnen pro Frame.
import Phaser from 'phaser';
import { getConfig } from '../../logic/config';
import { FIGURES } from './index';
import { LIGHT, LINE_MIN_PX, LINE_WIDTH, resolveColor, shade } from './palette';
import { poseAt, type Mat } from './pose';
import type { AnimName, FigureDef, Shape } from './types';

/** Reihenfolge der Animationen im Atlas. */
export const ANIMS: AnimName[] = ['idle', 'walk', 'attack', 'death'];

/** Größe der Spielfelder in Bildpunkten (wie im Match berechnet). */
export function battleTile(): number {
  const a = getConfig().balance.arena;
  return Math.floor(Math.min(720 / a.width, (1052 - 56 - 6) / a.height));
}

/** Bisherige Anzeigegröße einer Einheit (unverändert übernommen). */
export function unitDisplaySize(radius: number, building: boolean, T: number): number {
  return building ? radius * 2 * T * 1.35 : Math.max(26, radius * 2 * T * 1.35);
}

export function figureTextureKey(id: string, team: 0 | 1): string {
  return `fig_${id}_${team}`;
}

export function figureFrameName(anim: AnimName, i: number): string {
  return `${anim}_${i}`;
}

/** Spieler (Team 0) läuft nach oben: Rückansicht. Gegner (Team 1) läuft nach unten: Vorderansicht. */
export function viewOf(team: 0 | 1): 'front' | 'back' {
  return team === 0 ? 'back' : 'front';
}

/** Bilder je Animation (fehlt eine Animation, z. B. Laufen beim Gebäude, wird Stehen benutzt). */
export function animFrames(def: FigureDef, anim: AnimName): number {
  return (def.anims[anim] ?? def.anims.idle).frames;
}

type Ctx = CanvasRenderingContext2D;

function shapePath(ctx: Ctx, s: Shape): void {
  ctx.beginPath();
  switch (s.s) {
    case 'ell':
      ctx.ellipse(s.x, s.y, Math.max(0.1, s.rx), Math.max(0.1, s.ry), ((s.rot ?? 0) * Math.PI) / 180, 0, Math.PI * 2);
      break;
    case 'rect': {
      const r = Math.min(s.r ?? 0, s.w / 2, s.h / 2);
      ctx.moveTo(s.x + r, s.y);
      ctx.arcTo(s.x + s.w, s.y, s.x + s.w, s.y + s.h, r);
      ctx.arcTo(s.x + s.w, s.y + s.h, s.x, s.y + s.h, r);
      ctx.arcTo(s.x, s.y + s.h, s.x, s.y, r);
      ctx.arcTo(s.x, s.y, s.x + s.w, s.y, r);
      ctx.closePath();
      break;
    }
    case 'poly':
    case 'line':
      for (let i = 0; i < s.pts.length; i += 2) {
        if (i === 0) ctx.moveTo(s.pts[0], s.pts[1]);
        else ctx.lineTo(s.pts[i], s.pts[i + 1]);
      }
      if (s.s === 'poly') ctx.closePath();
      break;
  }
}

export function bounds(s: Shape): [number, number, number, number] {
  switch (s.s) {
    case 'ell': {
      const r = Math.max(s.rx, s.ry);
      return [s.x - r, s.y - r, s.x + r, s.y + r];
    }
    case 'rect':
      return [s.x, s.y, s.x + s.w, s.y + s.h];
    default: {
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (let i = 0; i < s.pts.length; i += 2) {
        x0 = Math.min(x0, s.pts[i]);
        x1 = Math.max(x1, s.pts[i]);
        y0 = Math.min(y0, s.pts[i + 1]);
        y1 = Math.max(y1, s.pts[i + 1]);
      }
      return [x0, y0, x1, y1];
    }
  }
}

/**
 * Zeichnet ein Bild der Figur. Ursprung = Standpunkt der Einheit, 100 Einheiten = Einheitengröße.
 * base: Abbildung von Figuren-Einheiten auf Bildpunkte der Textur.
 */
export function drawFigureFrame(ctx: Ctx, def: FigureDef, anim: AnimName, t: number, view: 'front' | 'back', team: 0 | 1, base: Mat): void {
  const a = def.anims[anim] ?? def.anims.idle;
  const pxPerUnit = Math.hypot(base[0], base[1]);
  const lw = Math.max(LINE_WIDTH, LINE_MIN_PX / pxPerUnit);
  for (const pp of poseAt(def, a, t, view)) {
    const part = def.parts[pp.name];
    const m = pp.m;
    ctx.setTransform(
      base[0] * m[0] + base[2] * m[1],
      base[1] * m[0] + base[3] * m[1],
      base[0] * m[2] + base[2] * m[3],
      base[1] * m[2] + base[3] * m[3],
      base[0] * m[4] + base[2] * m[5] + base[4],
      base[1] * m[4] + base[3] * m[5] + base[5],
    );
    // Licht immer von links oben, auch wenn das Teil gedreht ist: Richtung ins Teil zurückrechnen
    const det = m[0] * m[3] - m[1] * m[2] || 1;
    let lx = (m[3] * LIGHT[0] - m[2] * LIGHT[1]) / det;
    let ly = (-m[1] * LIGHT[0] + m[0] * LIGHT[1]) / det;
    const ll = Math.hypot(lx, ly) || 1;
    lx /= ll;
    ly /= ll;
    for (const s of part.shapes) {
      const col = resolveColor(s.c, team);
      ctx.globalAlpha = pp.alpha * (s.a ?? 1);
      shapePath(ctx, s);
      if (s.s === 'line') {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (!s.noLine) {
          ctx.strokeStyle = resolveColor('outline', team);
          ctx.lineWidth = s.w + lw * 1.4;
          ctx.stroke();
        }
        ctx.strokeStyle = col;
        ctx.lineWidth = s.w;
        ctx.stroke();
        continue;
      }
      if (s.flat) ctx.fillStyle = col;
      else {
        const [x0, y0, x1, y1] = bounds(s);
        const cx = (x0 + x1) / 2;
        const cy = (y0 + y1) / 2;
        const r = Math.max(2, Math.hypot(x1 - x0, y1 - y0) / 2);
        const g = ctx.createLinearGradient(cx + lx * r, cy + ly * r, cx - lx * r, cy - ly * r);
        g.addColorStop(0, shade(col, 0.32));
        g.addColorStop(0.5, col);
        g.addColorStop(1, shade(col, -0.32));
        ctx.fillStyle = g;
      }
      ctx.fill();
      if (!s.noLine) {
        ctx.strokeStyle = resolveColor('outline', team);
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

export interface BakeOptions {
  key: string;
  team: 0 | 1;
  view: 'front' | 'back';
  /** Bildpunkte pro Bild (quadratisch) */
  cellPx: number;
  anims?: AnimName[];
}

/** Zeichnet alle Bilder einer Figur in eine neue Textur. Bildnamen: figureFrameName(anim, i). */
export function bakeFigure(scene: Phaser.Scene, def: FigureDef, o: BakeOptions): void {
  if (scene.textures.exists(o.key)) return;
  const anims = o.anims ?? ANIMS;
  const list: { anim: AnimName; i: number; n: number }[] = [];
  for (const anim of anims) {
    if (!def.anims[anim]) continue; // z. B. Gebäude ohne Laufen
    const n = animFrames(def, anim);
    for (let i = 0; i < n; i++) list.push({ anim, i, n });
  }
  const cols = Math.ceil(Math.sqrt(list.length));
  const rows = Math.ceil(list.length / cols);
  const C = Math.round(o.cellPx);
  const tex = scene.textures.createCanvas(o.key, cols * C, rows * C);
  if (!tex) return;
  const ctx = tex.getContext();
  const scale = C / (def.cell * 100);
  list.forEach(({ anim, i, n }, k) => {
    const x = (k % cols) * C;
    const y = Math.floor(k / cols) * C;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, C, C);
    ctx.clip();
    const loops = anim === 'idle' || (anim === 'walk' && def.anims.walk);
    const t = loops ? i / n : n > 1 ? i / (n - 1) : 0;
    drawFigureFrame(ctx, def, anim, t, o.view, o.team, [scale, 0, 0, scale, x + C / 2, y + C / 2]);
    ctx.restore();
    tex.add(figureFrameName(anim, i), 0, x, y, C, C);
  });
  tex.refresh();
}

/** Bildpunkte pro Bild für das Match (scharf bei der Darstellungsgröße). */
export function battleCellPx(def: FigureDef, T = battleTile()): number {
  const u = getConfig().units[def.id];
  const size = unitDisplaySize(u.radius, !!u.building, T);
  return Math.ceil(size * def.cell * 1.3);
}

/** Ladeschritte: alle Figuren für beide Teams vorzeichnen (für den Ladebalken). */
export function figureTasks(scene: Phaser.Scene): (() => void)[] {
  const tasks: (() => void)[] = [];
  const T = battleTile();
  for (const def of Object.values(FIGURES)) {
    for (const team of [0, 1] as const) {
      tasks.push(() => bakeFigure(scene, def, { key: figureTextureKey(def.id, team), team, view: viewOf(team), cellPx: battleCellPx(def, T) }));
    }
  }
  tasks.push(() => effectTextures(scene));
  return tasks;
}

function canvasTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h);
  if (!t) return;
  draw(t.getContext());
  t.refresh();
}

/** Boden (Schatten + Teamring) und Partikel. */
export function effectTextures(scene: Phaser.Scene): void {
  for (const team of [0, 1] as const) {
    canvasTex(scene, `fig_base_${team}`, 128, 64, (c) => {
      const sh = c.createRadialGradient(64, 32, 4, 64, 32, 60);
      sh.addColorStop(0, 'rgba(0,0,0,0.42)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = sh;
      c.beginPath();
      c.ellipse(64, 32, 62, 30, 0, 0, Math.PI * 2);
      c.fill();
      const col = resolveColor('team', team);
      c.strokeStyle = 'rgba(0,0,0,0.5)';
      c.lineWidth = 9;
      c.beginPath();
      c.ellipse(64, 33, 50, 22, 0, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = col;
      c.lineWidth = 6;
      c.beginPath();
      c.ellipse(64, 32, 50, 22, 0, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = resolveColor('teamLight', team);
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(64, 31, 50, 22, 0, Math.PI * 1.05, Math.PI * 1.95);
      c.stroke();
    });
  }
  const blob = (key: string, size: number, inner: string, outer: string) =>
    canvasTex(scene, key, size, size, (c) => {
      const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, inner);
      g.addColorStop(1, outer);
      c.fillStyle = g;
      c.fillRect(0, 0, size, size);
    });
  blob('fxp_flame', 48, 'rgba(255,240,170,1)', 'rgba(255,90,20,0)');
  blob('fxp_dust', 48, 'rgba(225,210,180,0.9)', 'rgba(200,180,150,0)');
  const outline = resolveColor('outline', 0);
  const solid = (key: string, w: number, h: number, draw: (c: Ctx) => void) =>
    canvasTex(scene, key, w, h, (c) => {
      c.lineWidth = 2;
      c.strokeStyle = outline;
      c.lineJoin = 'round';
      draw(c);
    });
  solid('fxp_bone', 24, 12, (c) => {
    c.fillStyle = resolveColor('bone', 0);
    c.beginPath();
    c.arc(5, 4, 3, 0, Math.PI * 2);
    c.arc(5, 8, 3, 0, Math.PI * 2);
    c.arc(19, 4, 3, 0, Math.PI * 2);
    c.arc(19, 8, 3, 0, Math.PI * 2);
    c.rect(5, 4, 14, 4);
    c.fill();
    c.stroke();
    c.fillRect(5, 4, 14, 4);
  });
  solid('fxp_slime', 20, 20, (c) => {
    c.fillStyle = resolveColor('slime', 0);
    c.beginPath();
    c.ellipse(10, 11, 7, 6, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = resolveColor('slimeLight', 0);
    c.beginPath();
    c.arc(8, 9, 2, 0, Math.PI * 2);
    c.fill();
  });
  solid('fxp_wood', 22, 12, (c) => {
    c.fillStyle = resolveColor('wood', 0);
    c.beginPath();
    c.rect(2, 2, 18, 7);
    c.fill();
    c.stroke();
  });
  solid('fxp_stone', 16, 16, (c) => {
    c.fillStyle = resolveColor('stone', 0);
    c.beginPath();
    c.moveTo(3, 6);
    c.lineTo(8, 2);
    c.lineTo(14, 6);
    c.lineTo(12, 13);
    c.lineTo(4, 13);
    c.closePath();
    c.fill();
    c.stroke();
  });

  // ---------- Neue Effekte: Wurfobjekte, Zauber, Zustände ----------
  blob('fxp_poison', 48, 'rgba(220,255,170,1)', 'rgba(80,200,40,0)');
  blob('fxp_glow', 48, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  solid('fxp_bomb', 18, 20, (c) => {
    c.fillStyle = resolveColor('black', 0);
    c.beginPath();
    c.arc(9, 12, 6.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.strokeStyle = resolveColor('rope', 0);
    c.beginPath();
    c.moveTo(11, 6);
    c.lineTo(14, 2);
    c.stroke();
  });
  solid('fxp_ice', 20, 24, (c) => {
    c.fillStyle = 'rgba(190,235,255,0.95)';
    c.beginPath();
    c.moveTo(10, 2);
    c.lineTo(17, 12);
    c.lineTo(10, 22);
    c.lineTo(3, 12);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.fillRect(8, 7, 3, 8);
  });
  // Eiskristalle als Auflage für eingefrorene Ziele
  solid('fx_icecrust', 64, 64, (c) => {
    const spikes: [number, number, number, number][] = [
      [14, 52, 10, 26], [26, 56, 12, 34], [40, 56, 11, 30], [52, 52, 9, 22], [32, 30, 8, 18], [18, 30, 6, 14], [46, 28, 6, 14],
    ];
    for (const [x, y, w, h] of spikes) {
      c.fillStyle = 'rgba(170,225,255,0.85)';
      c.beginPath();
      c.moveTo(x - w / 2, y);
      c.lineTo(x, y - h);
      c.lineTo(x + w / 2, y);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.8)';
      c.fillRect(x - 1, y - h * 0.7, 2, h * 0.5);
    }
  });
  // Erdhügel (Gräber unter der Erde)
  solid('fx_mound', 40, 24, (c) => {
    c.fillStyle = '#7a5a3a';
    c.beginPath();
    c.ellipse(20, 16, 17, 7, 0, Math.PI, Math.PI * 2);
    c.lineTo(37, 17);
    c.lineTo(3, 17);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#9a7a52';
    c.beginPath();
    c.arc(15, 13, 3, 0, Math.PI * 2);
    c.arc(25, 12, 2.4, 0, Math.PI * 2);
    c.fill();
  });
  // Blitz
  canvasTex(scene, 'fx_bolt', 48, 128, (c) => {
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(30, 0);
    c.lineTo(14, 56);
    c.lineTo(28, 56);
    c.lineTo(12, 128);
    c.lineTo(40, 44);
    c.lineTo(25, 44);
    c.lineTo(38, 0);
    c.closePath();
    c.fillStyle = 'rgba(255,250,200,1)';
    c.fill();
    c.strokeStyle = 'rgba(255,210,60,1)';
    c.lineWidth = 3;
    c.stroke();
  });
  // Wurfobjekte
  blob('proj_fireball', 48, 'rgba(255,250,200,1)', 'rgba(255,110,20,0)');
  canvasTex(scene, 'proj_poison', 32, 32, (c) => {
    const g = c.createRadialGradient(13, 13, 2, 16, 16, 14);
    g.addColorStop(0, '#e6ffb8');
    g.addColorStop(0.5, resolveColor('poison', 0));
    g.addColorStop(1, '#2f7a1c');
    c.fillStyle = g;
    c.beginPath();
    c.arc(16, 16, 11, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = outline;
    c.lineWidth = 2;
    c.stroke();
  });
  const barrel = (key: string, band: string, fuse: boolean) =>
    solid(key, 32, 36, (c) => {
      c.fillStyle = resolveColor('wood', 0);
      c.beginPath();
      c.ellipse(16, 20, 12, 14, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.strokeStyle = band;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(5, 14);
      c.lineTo(27, 14);
      c.moveTo(5, 26);
      c.lineTo(27, 26);
      c.stroke();
      if (fuse) {
        c.strokeStyle = resolveColor('rope', 0);
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(16, 6);
        c.lineTo(20, 1);
        c.stroke();
        c.fillStyle = resolveColor('fire', 0);
        c.beginPath();
        c.arc(21, 2, 2.5, 0, Math.PI * 2);
        c.fill();
      }
    });
  barrel('proj_bombbarrel', resolveColor('metalDark', 0), true);
  barrel('proj_keg', resolveColor('goblin', 0), false);
  canvasTex(scene, 'proj_cannonball', 32, 32, (c) => {
    c.fillStyle = '#2a2632';
    c.beginPath();
    c.arc(16, 16, 10, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#6a6676';
    c.beginPath();
    c.arc(13, 13, 3.5, 0, Math.PI * 2);
    c.fill();
  });
  // ---------- Stufe 8: Pfeile, Speer, Flak, Ballonbombe ----------
  // Fallender Pfeil (Pfeilhagel), Spitze nach unten
  solid('fx_arrow', 12, 44, (c) => {
    c.strokeStyle = resolveColor('woodDark', 0);
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(6, 4);
    c.lineTo(6, 34);
    c.stroke();
    c.fillStyle = '#d04a3a';
    c.beginPath();
    c.moveTo(6, 10);
    c.lineTo(1, 2);
    c.lineTo(6, 5);
    c.lineTo(11, 2);
    c.closePath();
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = outline;
    c.fillStyle = resolveColor('metal', 0);
    c.beginPath();
    c.moveTo(2, 32);
    c.lineTo(6, 43);
    c.lineTo(10, 32);
    c.closePath();
    c.fill();
    c.stroke();
  });
  // Pfeil der Bogenschützin (zeigt nach rechts, wird in Flugrichtung gedreht)
  canvasTex(scene, 'proj_arrow', 32, 32, (c) => {
    c.strokeStyle = resolveColor('woodDark', 0);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(3, 16);
    c.lineTo(25, 16);
    c.stroke();
    c.fillStyle = resolveColor('metal', 0);
    c.beginPath();
    c.moveTo(24, 12);
    c.lineTo(31, 16);
    c.lineTo(24, 20);
    c.closePath();
    c.fill();
    c.fillStyle = '#e8e0d0';
    c.beginPath();
    c.moveTo(7, 16);
    c.lineTo(2, 11);
    c.lineTo(4, 16);
    c.lineTo(2, 21);
    c.closePath();
    c.fill();
  });
  canvasTex(scene, 'proj_spear', 48, 16, (c) => {
    c.strokeStyle = resolveColor('wood', 0);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(2, 8);
    c.lineTo(38, 8);
    c.stroke();
    c.fillStyle = resolveColor('metal', 0);
    c.strokeStyle = outline;
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(36, 4);
    c.lineTo(47, 8);
    c.lineTo(36, 12);
    c.closePath();
    c.fill();
    c.stroke();
  });
  blob('proj_flak', 32, 'rgba(255,250,210,1)', 'rgba(255,140,40,0)');
  solid('proj_balloonbomb', 28, 32, (c) => {
    c.fillStyle = resolveColor('black', 0);
    c.beginPath();
    c.arc(14, 19, 10, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath();
    c.arc(10, 15, 3, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = resolveColor('rope', 0);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(16, 9);
    c.lineTo(20, 3);
    c.stroke();
    c.fillStyle = resolveColor('fire', 0);
    c.beginPath();
    c.arc(21, 3, 2.6, 0, Math.PI * 2);
    c.fill();
  });
  // Trank-Flaschen (je Zauber eigene Farbe)
  const bottle = (key: string, liquid: string) =>
    solid(key, 32, 40, (c) => {
      c.fillStyle = 'rgba(220,235,245,0.9)';
      c.beginPath();
      c.rect(12, 3, 8, 10);
      c.fill();
      c.stroke();
      c.fillStyle = liquid;
      c.beginPath();
      c.arc(16, 25, 12, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.65)';
      c.beginPath();
      c.arc(12, 21, 3.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = resolveColor('woodDark', 0);
      c.fillRect(11, 0, 10, 5);
    });
  bottle('potion_rage', '#e0382c');
  bottle('potion_lightning', '#ffd43a');
  bottle('potion_ice', '#6cc8ff');
  bottle('potion_clone', '#3ad8c0');
}
