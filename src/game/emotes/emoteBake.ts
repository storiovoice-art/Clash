// Zeichnet die Emotes beim Laden EINMAL in Texturen (je Emote und Team eine Textur mit allen Bildern)
// und legt die Schleifen-Animationen an. Im Match werden nur noch diese Bilder gezeigt (kein Neuzeichnen).
import Phaser from 'phaser';
import { getChatConfig } from '../../logic/chat/chatConfig';
import { bounds, drawFigureFrame } from '../figures/bake';
import { FIGURES } from '../figures/index';
import { apply, poseAt } from '../figures/pose';
import type { AnimDef, FigureDef, PartDef } from '../figures/types';
import type { EffectsQuality } from '../storage';
import { EMOTES } from './index';
import type { EmoteDef } from './types';

/** 'full' = mit Partikeln (Effekte Hoch), 'plain' = ohne (Mittel; Niedrig zeigt nur das erste Bild). */
export type EmoteVariant = 'full' | 'plain';

export function variantFor(fx: EffectsQuality): EmoteVariant {
  return fx === 'high' ? 'full' : 'plain';
}

export function emoteTextureKey(id: string, team: 0 | 1, v: EmoteVariant): string {
  return `emote_${id}_${team}_${v}`;
}

export function emoteFrameName(i: number): string {
  return `e${i}`;
}

/** Emote als Figur im bestehenden Format (Grundfigur + Zusatzteile − ausgeblendete Teile). */
export function emoteFigure(def: EmoteDef, v: EmoteVariant): FigureDef {
  const baseParts: Record<string, PartDef> = typeof def.base === 'string' ? FIGURES[def.base]?.parts ?? {} : def.base;
  const parts: Record<string, PartDef> = { ...baseParts, ...(def.parts ?? {}) };
  for (const h of def.hide ?? []) delete parts[h];
  if (v === 'plain') for (const p of def.particles ?? []) delete parts[p];
  const anim: AnimDef = { frames: getChatConfig().emoteFrames, dur: def.dur, tracks: def.tracks };
  return { id: def.id, cell: 1, stride: 1, windup: 0, recover: 0, impact: 0, deathFx: 'dust', parts, anims: { idle: anim, attack: anim, death: anim } };
}

/** Umriss über alle Bilder (mit Partikeln), damit die Figur in jeder Qualität gleich groß ist. */
function fitBox(def: EmoteDef): [number, number, number, number] {
  const fig = emoteFigure(def, 'full');
  const n = fig.anims.idle.frames;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    for (const pp of poseAt(fig, fig.anims.idle, i / n, 'front')) {
      for (const s of fig.parts[pp.name].shapes) {
        const [a, b, c, d] = bounds(s);
        for (const [x, y] of [
          [a, b],
          [c, b],
          [a, d],
          [c, d],
        ]) {
          const [px, py] = apply(pp.m, x, y);
          x0 = Math.min(x0, px);
          y0 = Math.min(y0, py);
          x1 = Math.max(x1, px);
          y1 = Math.max(y1, py);
        }
      }
    }
  }
  return [x0, y0, x1, y1];
}

const boxes = new Map<string, [number, number, number, number]>();

/** Zeichnet alle Bilder eines Emotes für ein Team in eine Textur und legt die Animation an. */
export function bakeEmote(scene: Phaser.Scene, def: EmoteDef, team: 0 | 1, v: EmoteVariant): void {
  const key = emoteTextureKey(def.id, team, v);
  if (!scene.textures.exists(key)) {
    const cfg = getChatConfig();
    const C = cfg.emoteCellPx;
    const fig = emoteFigure(def, v);
    const n = fig.anims.idle.frames;
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    const tex = scene.textures.createCanvas(key, cols * C, rows * C);
    if (!tex) return;
    const ctx = tex.getContext();
    let box = boxes.get(def.id);
    if (!box) {
      box = fitBox(def);
      boxes.set(def.id, box);
    }
    const [bx0, by0, bx1, by1] = box;
    const pad = 4;
    const s = (C - pad * 2) / Math.max(bx1 - bx0, by1 - by0, 1);
    const cx = (bx0 + bx1) / 2;
    const cy = (by0 + by1) / 2;
    for (let i = 0; i < n; i++) {
      const x = (i % cols) * C;
      const y = Math.floor(i / cols) * C;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, C, C);
      ctx.clip();
      drawFigureFrame(ctx, fig, 'idle', i / n, 'front', team, [s, 0, 0, s, x + C / 2 - cx * s, y + C / 2 - cy * s]);
      ctx.restore();
      tex.add(emoteFrameName(i), 0, x, y, C, C);
    }
    tex.refresh();
  }
  if (!scene.anims.exists(key)) {
    const n = getChatConfig().emoteFrames;
    scene.anims.create({
      key,
      frames: Array.from({ length: n }, (_, i) => ({ key, frame: emoteFrameName(i) })),
      frameRate: n / def.dur,
      repeat: -1,
    });
  }
}

/** Ladeschritte: alle Emotes beider Teams in der Variante der aktuellen Effekte-Qualität. */
export function emoteTasks(scene: Phaser.Scene, fx: EffectsQuality): (() => void)[] {
  const v = variantFor(fx);
  const tasks: (() => void)[] = [];
  for (const def of Object.values(EMOTES)) for (const team of [0, 1] as const) tasks.push(() => bakeEmote(scene, def, team, v));
  return tasks;
}

/** Im Match: fehlende Variante nachzeichnen (nur nach einer Änderung der Effekte-Qualität, einmalig). */
export function ensureEmotes(scene: Phaser.Scene, fx: EffectsQuality): void {
  for (const t of emoteTasks(scene, fx)) t();
}

/** Stehen-Vorschau für das Panel (erstes Bild, Spielerfarbe). */
export function emotePreview(scene: Phaser.Scene, id: string, fx: EffectsQuality): { key: string; frame: string } | null {
  const def = EMOTES[id];
  if (!def) return null;
  const v = variantFor(fx);
  bakeEmote(scene, def, 0, v);
  return { key: emoteTextureKey(id, 0, v), frame: emoteFrameName(0) };
}
