// Münz-Anzeige (Menü, Kartensammlung, Deck) und Zählanimation für Belohnungen.
import Phaser from 'phaser';
import { M } from './art';
import { glassTexture } from './hudArt';
import { mtxt } from './menuUi';
import { progression } from './progressStorage';
import type { Reward } from '../logic/progress/rewards';

export interface CoinChip extends Phaser.GameObjects.Container {
  /** Neuen Stand anzeigen; mit animate zählt die Zahl hoch bzw. herunter. */
  setAmount(n: number, animate?: boolean): void;
  refresh(animate?: boolean): void;
}

export function formatCoins(n: number): string {
  return Math.round(n).toLocaleString('de-DE');
}

/** Glas-Feld mit Münz-Symbol und Guthaben (rechtsbündig an x). */
export function coinChip(scene: Phaser.Scene, right: number, y: number, h = 50): CoinChip {
  const w = 150;
  const c = scene.add.container(right - w / 2, y) as CoinChip;
  const bg = scene.add.image(0, 0, glassTexture(scene, w, h, M.gold)).setDisplaySize(w, h);
  const icon = scene.add.image(-w / 2 + h / 2 + 2, 0, 'ui_coin').setDisplaySize(h * 0.78, h * 0.78);
  const t = mtxt(scene, w / 2 - 16, 1, '', 24, M.goldLight, { origin: [1, 0.5] });
  c.add([bg, icon, t]);
  let shown = progression().coins;
  let tween: Phaser.Tweens.Tween | null = null;
  t.setText(formatCoins(shown));
  c.setAmount = (n, animate = false) => {
    tween?.stop();
    if (!animate || n === shown) {
      shown = n;
      t.setText(formatCoins(n));
      return;
    }
    const from = { v: shown };
    shown = n;
    tween = scene.tweens.add({
      targets: from,
      v: n,
      duration: 500,
      ease: 'Quad.easeOut',
      onUpdate: () => t.setText(formatCoins(from.v)),
      onComplete: () => t.setText(formatCoins(n)),
    });
    scene.tweens.add({ targets: icon, scale: icon.scale * 1.25, duration: 120, yoyo: true });
  };
  c.refresh = (animate = false) => c.setAmount(progression().coins, animate);
  return c;
}

/**
 * Zeile "+25 Münzen" mit Zählanimation (Ergebnisbildschirme).
 * Gibt die Objekte zurück, damit die Szene sie einordnen kann.
 */
export function rewardLine(scene: Phaser.Scene, x: number, y: number, label: string, amount: number, size = 30, delay = 0): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const icon = scene.add.image(0, 0, 'ui_coin').setDisplaySize(size * 1.25, size * 1.25);
  const t = mtxt(scene, size * 0.85, 1, `+0 ${label}`, size, M.goldLight, { origin: [0, 0.5] });
  c.add([icon, t]);
  const total = () => {
    // Inhalt zentrieren
    const w = size * 0.85 + t.width;
    icon.x = -w / 2 + size * 0.6;
    t.x = icon.x + size * 0.85;
  };
  t.setText(`+${formatCoins(amount)} ${label}`);
  total();
  const v = { n: 0 };
  t.setText(`+0 ${label}`);
  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: 200, delay });
  scene.tweens.add({
    targets: v,
    n: amount,
    delay: delay + 150,
    duration: Math.min(1200, 300 + amount * 6),
    ease: 'Quad.easeOut',
    onUpdate: () => t.setText(`+${formatCoins(v.n)} ${label}`),
    onComplete: () => {
      t.setText(`+${formatCoins(amount)} ${label}`);
      scene.tweens.add({ targets: icon, angle: 360, duration: 400 });
    },
  });
  return c;
}

/**
 * Alle Zeilen einer Belohnung untereinander (Turnier: eigene Zeilen für Serienbonus und Turnierbonus).
 * Gibt die Höhe zurück. Ohne Münzen erscheint ein kurzer Hinweis (außer hint = null).
 */
export function rewardBlock(scene: Phaser.Scene, x: number, y: number, reward: Reward | undefined, hint: string | null, gap = 46): number {
  const lines = reward?.lines ?? [];
  if (!reward || reward.total <= 0 || !lines.length) {
    if (hint) mtxt(scene, x, y, hint, 18, M.textDim, { bold: false });
    return hint ? 30 : 0;
  }
  const single = lines.length === 1 && (lines[0].label === 'Sieg' || /Wellen/.test(lines[0].label));
  lines.forEach((l, i) => {
    rewardLine(scene, x, y + i * gap, single ? 'Münzen' : `Münzen · ${l.label}`, l.amount, single ? 32 : 26, 300 + i * 450);
  });
  return lines.length * gap;
}
