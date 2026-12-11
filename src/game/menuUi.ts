// Bausteine des neuen Menü-Designs: Schaltflächen, Regler, Schalter, Auswahlleisten,
// Scrollbereich, Dialoge und sanfte Übergänge zwischen den Bildschirmen.
import Phaser from 'phaser';
import { buttonTexture, M, panelTexture, type ButtonStyle } from './art';
import { vibrate } from './native';
import { playSound, setMusicScene, unlockAudio } from './sound';
import { BaseScene, FONT, FONT_TITLE, H, RENDER_SCALE, W } from './ui';

export function mtxt(
  scene: Phaser.Scene,
  x: number,
  y: number,
  s: string,
  size = 24,
  color: string = M.text,
  opts: { bold?: boolean; title?: boolean; wrap?: number; align?: string; origin?: [number, number]; shadow?: boolean } = {},
): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, s, {
    fontFamily: opts.title ? FONT_TITLE : FONT,
    fontSize: `${size}px`,
    color,
    fontStyle: opts.bold === false ? 'normal' : 'bold',
    align: opts.align ?? 'center',
    wordWrap: opts.wrap ? { width: opts.wrap, useAdvancedWrap: true } : undefined,
    resolution: 2,
    lineSpacing: Math.round(size * 0.18),
  });
  if (opts.shadow !== false) t.setShadow(0, 2, 'rgba(0,0,0,0.75)', 4, false, true);
  const o = opts.origin ?? [0.5, 0.5];
  t.setOrigin(o[0], o[1]);
  return t;
}

/** Seitenhintergrund außerhalb der Spielfläche an die Szene anpassen (keine harten Ränder). */
export function setPageBackground(kind: 'menu' | 'battle'): void {
  // Farben = oberer und unterer Rand der jeweiligen Szene, damit keine Ränder sichtbar sind
  document.body.style.background = kind === 'menu' ? 'linear-gradient(#050817 0%, #050817 50%, #040309 50%, #040309 100%)' : '#0e0b12';
}

// ---------------------------------------------------------------- Schaltflächen

export interface MenuButton extends Phaser.GameObjects.Container {
  setLabel(s: string): void;
  setEnabled(on: boolean): void;
  setStyle(style: ButtonStyle): void;
}

export function pressable(scene: Phaser.Scene, cont: Phaser.GameObjects.Container, w: number, h: number, onClick: () => void, isEnabled: () => boolean): void {
  cont.setSize(w, h);
  cont.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
  let down = false;
  const reset = () => {
    down = false;
    scene.tweens.add({ targets: cont, scale: 1, duration: 120, ease: 'Back.easeOut' });
  };
  cont.on('pointerdown', () => {
    if (!isEnabled()) return;
    unlockAudio();
    down = true;
    scene.tweens.add({ targets: cont, scale: 0.94, duration: 70, ease: 'Quad.easeOut' });
    vibrate('light');
  });
  cont.on('pointerout', () => {
    if (down) reset();
  });
  cont.on('pointerup', (p: Phaser.Input.Pointer) => {
    if (!down) return;
    reset();
    // Beim Scrollen nicht auslösen
    if (p.getDistance() > 14 || !isEnabled()) return;
    playSound('click');
    onClick();
  });
}

export function menuButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  onClick: () => void,
  opts: { style?: ButtonStyle; icon?: string; size?: number; sub?: string } = {},
): MenuButton {
  const cont = scene.add.container(x, y) as MenuButton;
  let style = opts.style ?? 'secondary';
  const bg = scene.add.image(0, 3, buttonTexture(scene, style, w, h)).setDisplaySize(w + 8, h + 10);
  cont.add(bg);
  const size = opts.size ?? Math.round(Math.min(30, h * 0.34));
  let textX = 0;
  if (opts.icon) {
    const is = Math.min(h * 0.62, 52);
    const icon = scene.add.image(-w / 2 + 22 + is / 2, 0, opts.icon).setDisplaySize(is, is);
    cont.add(icon);
    textX = is / 2 + 4;
  }
  const t = mtxt(scene, textX, opts.sub ? -11 : 0, label, size, M.text);
  cont.add(t);
  if (opts.sub) cont.add(mtxt(scene, textX, 17, opts.sub, 16, M.textDim, { bold: false }));
  let enabled = true;
  pressable(scene, cont, w, h, onClick, () => enabled);
  cont.setLabel = (s) => t.setText(s);
  cont.setEnabled = (on) => {
    enabled = on;
    cont.setAlpha(on ? 1 : 0.45);
  };
  cont.setStyle = (s) => {
    if (s === style) return;
    style = s;
    bg.setTexture(buttonTexture(scene, s, w, h)).setDisplaySize(w + 8, h + 10);
  };
  return cont;
}

/** Runde Symbol-Schaltfläche (z. B. Zurück). */
export function iconButton(scene: Phaser.Scene, x: number, y: number, icon: string, onClick: () => void, size = 64): Phaser.GameObjects.Container {
  const cont = scene.add.container(x, y);
  const bg = scene.add.image(0, 3, buttonTexture(scene, 'ghost', size, size)).setDisplaySize(size + 8, size + 10);
  const ic = scene.add.image(0, 0, icon).setDisplaySize(size * 0.62, size * 0.62);
  cont.add([bg, ic]);
  pressable(scene, cont, size, size, onClick, () => true);
  return cont;
}

/** Halbtransparente Fläche. */
export function menuPanel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, accent = false, alpha = 0.86): Phaser.GameObjects.Image {
  return scene.add.image(x + w / 2, y + h / 2 + 3, panelTexture(scene, w, h, accent, alpha)).setDisplaySize(w + 8, h + 10);
}

// ---------------------------------------------------------------- Regler, Schalter, Auswahl

function worldPoint(scene: Phaser.Scene, p: Phaser.Input.Pointer): Phaser.Math.Vector2 {
  return scene.cameras.main.getWorldPoint(p.x, p.y);
}

/** Lautstärke-Regler 0..1. onChange wirkt sofort, onCommit beim Loslassen (Speichern). */
export function slider(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  value: number,
  onChange: (v: number) => void,
  onCommit: (v: number) => void,
): Phaser.GameObjects.Container {
  const cont = scene.add.container(x, y);
  const g = scene.add.graphics();
  const label = mtxt(scene, w + 18, 0, '', 20, M.text, { origin: [0, 0.5] });
  const knob = scene.add.graphics();
  cont.add([g, knob, label]);
  let v = value;
  const draw = () => {
    g.clear();
    g.fillStyle(0x0a0d26, 1);
    g.fillRoundedRect(0, -6, w, 12, 6);
    g.fillGradientStyle(0x5b3fb0, 0xe8b64a, 0x5b3fb0, 0xe8b64a, 1);
    if (v > 0) g.fillRect(3, -4, Math.max(2, (w - 6) * v), 8);
    g.lineStyle(2, 0x7d6cd8, 0.8);
    g.strokeRoundedRect(0, -6, w, 12, 6);
    knob.clear();
    knob.fillStyle(0x000000, 0.4);
    knob.fillCircle(w * v + 1, 3, 15);
    knob.fillStyle(0xf1ecff, 1);
    knob.fillCircle(w * v, 0, 14);
    knob.lineStyle(3, M.nGold, 1);
    knob.strokeCircle(w * v, 0, 14);
    label.setText(v <= 0 ? 'Aus' : `${Math.round(v * 100)} %`);
  };
  draw();
  const zone = scene.add.zone(w / 2, 0, w + 40, 56).setInteractive();
  cont.add(zone);
  let active = false;
  const setFrom = (p: Phaser.Input.Pointer) => {
    const wp = worldPoint(scene, p);
    const nv = Math.round(Phaser.Math.Clamp((wp.x - cont.x) / w, 0, 1) * 20) / 20;
    if (nv !== v) {
      v = nv;
      draw();
      onChange(v);
    }
  };
  zone.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
    ev.stopPropagation();
    active = true;
    unlockAudio();
    setFrom(p);
  });
  const move = (p: Phaser.Input.Pointer) => {
    if (active && p.isDown) setFrom(p);
  };
  const up = () => {
    if (!active) return;
    active = false;
    onCommit(v);
  };
  scene.input.on('pointermove', move);
  scene.input.on('pointerup', up);
  cont.once('destroy', () => {
    scene.input.off('pointermove', move);
    scene.input.off('pointerup', up);
  });
  return cont;
}

/** An/Aus-Schalter. */
export function toggle(scene: Phaser.Scene, x: number, y: number, value: boolean, onChange: (v: boolean) => void): Phaser.GameObjects.Container {
  const cont = scene.add.container(x, y);
  const w = 92;
  const h = 44;
  const g = scene.add.graphics();
  const knob = scene.add.container(0, 0);
  const kg = scene.add.graphics();
  kg.fillStyle(0x000000, 0.35);
  kg.fillCircle(1, 3, 17);
  kg.fillStyle(0xf1ecff, 1);
  kg.fillCircle(0, 0, 17);
  knob.add(kg);
  const lbl = mtxt(scene, 0, 0, '', 15, M.text);
  cont.add([g, lbl, knob]);
  let v = value;
  const draw = (animate: boolean) => {
    g.clear();
    if (v) {
      g.fillGradientStyle(0x7a5ae6, 0x7a5ae6, 0x3a2690, 0x3a2690, 1);
      g.fillRect(-w / 2 + h / 2, -h / 2, w - h, h);
      g.fillStyle(0x5a40bb, 1);
      g.fillCircle(-w / 2 + h / 2, 0, h / 2);
      g.fillCircle(w / 2 - h / 2, 0, h / 2);
      g.lineStyle(2, M.nGold, 1);
    } else {
      g.fillStyle(0x0a0d26, 1);
      g.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
      g.lineStyle(2, 0x7d6cd8, 0.7);
    }
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    lbl.setText(v ? 'An' : 'Aus').setX(v ? -14 : 14).setColor(v ? M.text : M.textDim);
    const kx = v ? w / 2 - h / 2 : -w / 2 + h / 2;
    if (animate) scene.tweens.add({ targets: knob, x: kx, duration: 140, ease: 'Quad.easeOut' });
    else knob.x = kx;
  };
  draw(false);
  pressable(scene, cont, w, h, () => {
    v = !v;
    draw(true);
    onChange(v);
  }, () => true);
  // Trefferfläche von pressable liegt bei (0..w, 0..h) relativ zur linken oberen Ecke
  return cont;
}

/** Auswahlleiste mit mehreren Optionen (z. B. Einfach/Mittel/Schwer). */
export function segmented<T extends string>(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  options: { value: T; label: string }[],
  current: T,
  onChange: (v: T) => void,
  h = 50,
): Phaser.GameObjects.Container & { setValue(v: T): void } {
  const cont = scene.add.container(x, y) as Phaser.GameObjects.Container & { setValue(v: T): void };
  const g = scene.add.graphics();
  cont.add(g);
  const segW = w / options.length;
  const labels: Phaser.GameObjects.Text[] = [];
  let value = current;
  const draw = () => {
    g.clear();
    g.fillStyle(0x0a0d26, 0.92);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 14);
    g.lineStyle(2, 0x7d6cd8, 0.7);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
    options.forEach((o, i) => {
      const sx = -w / 2 + i * segW;
      if (o.value === value) {
        g.fillGradientStyle(0x7a5ae6, 0x7a5ae6, 0x3a2690, 0x3a2690, 1);
        g.fillRect(sx + 6, -h / 2 + 5, segW - 12, h - 10);
        g.lineStyle(2, M.nGold, 1);
        g.strokeRoundedRect(sx + 4, -h / 2 + 4, segW - 8, h - 8, 10);
      }
      labels[i]?.setColor(o.value === value ? '#ffffff' : M.textDim);
    });
  };
  options.forEach((o, i) => {
    const sx = -w / 2 + i * segW + segW / 2;
    const t = mtxt(scene, sx, 0, o.label, Math.min(21, h * 0.42), M.textDim);
    if (t.width > segW - 10) t.setScale((segW - 10) / t.width);
    labels.push(t);
    cont.add(t);
    const z = scene.add.zone(sx, 0, segW, h).setInteractive();
    z.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (p.getDistance() > 14 || value === o.value) return;
      value = o.value;
      playSound('click');
      vibrate('light');
      draw();
      onChange(o.value);
    });
    cont.add(z);
  });
  draw();
  cont.setValue = (v: T) => {
    value = v;
    draw();
  };
  return cont;
}

// ---------------------------------------------------------------- Scrollbereich

/** Senkrecht scrollbarer Inhalt mit Maske (Wischen, Schwung, Mausrad). */
export class ScrollArea {
  readonly content: Phaser.GameObjects.Container;
  /** Aus, solange z. B. ein Dialog offen ist. */
  enabled = true;
  private scroll = 0;
  private max = 0;
  private dragging = false;
  private startY = 0;
  private startScroll = 0;
  private velocity = 0;
  private lastY = 0;
  private lastT = 0;
  private bar: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    private x: number,
    private y: number,
    private w: number,
    private h: number,
  ) {
    this.content = scene.add.container(x, y);
    const maskG = scene.make.graphics({}, false);
    maskG.fillStyle(0xffffff);
    maskG.fillRect(x, y, w, h);
    this.content.setMask(maskG.createGeometryMask());
    this.bar = scene.add.graphics();
    const inside = (p: Phaser.Input.Pointer) => {
      const wp = scene.cameras.main.getWorldPoint(p.x, p.y);
      return wp.x >= x && wp.x <= x + w && wp.y >= y && wp.y <= y + h;
    };
    const onDown = (p: Phaser.Input.Pointer) => {
      if (!this.enabled || !inside(p)) return;
      this.dragging = true;
      this.velocity = 0;
      this.startY = p.y;
      this.startScroll = this.scroll;
      this.lastY = p.y;
      this.lastT = performance.now();
    };
    const onMove = (p: Phaser.Input.Pointer) => {
      if (!this.dragging || !p.isDown) return;
      const dy = (p.y - this.startY) / RENDER_SCALE;
      this.setScroll(this.startScroll - dy);
      const now = performance.now();
      const dt = Math.max(1, now - this.lastT);
      this.velocity = (-(p.y - this.lastY) / RENDER_SCALE / dt) * 16;
      this.lastY = p.y;
      this.lastT = now;
    };
    const onUp = () => {
      this.dragging = false;
    };
    const onWheel = (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.setScroll(this.scroll + dy * 0.6);
    scene.input.on('pointerdown', onDown);
    scene.input.on('pointermove', onMove);
    scene.input.on('pointerup', onUp);
    scene.input.on('wheel', onWheel);
    scene.events.on('update', this.update, this);
    scene.events.once('shutdown', () => {
      scene.events.off('update', this.update, this);
      scene.input.off('pointerdown', onDown);
      scene.input.off('pointermove', onMove);
      scene.input.off('pointerup', onUp);
      scene.input.off('wheel', onWheel);
    });
  }

  add(obj: Phaser.GameObjects.GameObject | Phaser.GameObjects.GameObject[]): void {
    this.content.add(obj);
  }

  /** Zurück an den Anfang (z. B. nach dem Filtern). */
  scrollToTop(): void {
    this.velocity = 0;
    this.setScroll(0);
  }

  /** Liegt ein Bildschirmpunkt im sichtbaren Bereich? */
  contains(worldY: number): boolean {
    return worldY >= this.y && worldY <= this.y + this.h;
  }

  setContentHeight(hgt: number): void {
    this.max = Math.max(0, hgt - this.h);
    this.setScroll(this.scroll);
  }

  private setScroll(v: number): void {
    this.scroll = Phaser.Math.Clamp(v, 0, this.max);
    this.content.y = this.y - this.scroll;
    this.bar.clear();
    if (this.max > 0) {
      const bh = Math.max(40, (this.h * this.h) / (this.h + this.max));
      const by = this.y + (this.h - bh) * (this.scroll / this.max);
      this.bar.fillStyle(0xb9a6ff, 0.45);
      this.bar.fillRoundedRect(this.x + this.w - 5, by, 4, bh, 2);
    }
  }

  private update(): void {
    if (this.dragging || Math.abs(this.velocity) < 0.05) return;
    this.setScroll(this.scroll + this.velocity);
    this.velocity *= 0.92;
  }
}

/** Unsichtbare Fläche, die Berührungen abfängt (über Scroll-Inhalt außerhalb des Sichtbereichs). */
export function inputBlocker(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.Zone {
  return scene.add.zone(x + w / 2, y + h / 2, w, h).setInteractive();
}

// ---------------------------------------------------------------- Dialog

export function confirmDialog(scene: Phaser.Scene, title: string, text: string, yesLabel: string, onYes: () => void, onClose?: () => void): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0).setDepth(9000);
  const shade = scene.add.rectangle(W / 2, H / 2, W, H, 0x02030a, 0.72).setInteractive();
  const p = menuPanel(scene, 70, 450, W - 140, 360, true, 0.97);
  const t1 = mtxt(scene, W / 2, 510, title, 32, M.goldLight);
  const t2 = mtxt(scene, W / 2, 600, text, 22, M.text, { bold: false, wrap: W - 220 });
  const close = () => {
    scene.tweens.add({ targets: c, alpha: 0, duration: 140, onComplete: () => c.destroy() });
    onClose?.();
  };
  const yes = menuButton(scene, W / 2 - 130, 730, 230, 76, yesLabel, () => {
    c.destroy();
    onYes();
    onClose?.();
  }, { style: 'danger', size: 24 });
  const no = menuButton(scene, W / 2 + 130, 730, 230, 76, 'Abbrechen', close, { size: 24 });
  c.add([shade, p, t1, t2, yes, no]);
  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: 160 });
  return c;
}

/** Kurze Bestätigung, die nach oben verblasst. */
export function flash(scene: Phaser.Scene, x: number, y: number, msg: string, color: string = M.good): void {
  const t = mtxt(scene, x, y, msg, 24, color).setDepth(9500);
  scene.tweens.add({ targets: t, alpha: 0, y: y - 30, delay: 700, duration: 600, onComplete: () => t.destroy() });
}

// ---------------------------------------------------------------- Menü-Szenen

/** Grundlage aller Menü-Bildschirme: Nachthimmel im Hintergrund, Ein- und Ausblenden. */
export abstract class MenuBase extends BaseScene {
  protected leaving = false;
  /** Ergebnis-Bildschirme lassen Fanfare/Jingle ausklingen, statt sofort Menümusik zu starten */
  protected keepMusic = false;

  protected initMenu(): void {
    this.leaving = false;
    if (!this.keepMusic) setMusicScene('menu');
    this.input.enabled = true;
    const cam = this.cameras.main;
    cam.setZoom(RENDER_SCALE);
    cam.centerOn(W / 2, H / 2);
    cam.transparent = true;
    if (!this.scene.isActive('Background')) {
      this.scene.launch('Background');
    }
    this.scene.sendToBack('Background');
    setPageBackground('menu');
    const baseY = cam.scrollY;
    cam.setAlpha(0);
    cam.scrollY = baseY + 28;
    this.tweens.add({ targets: cam, alpha: 1, scrollY: baseY, duration: 260, ease: 'Cubic.easeOut' });
  }

  /** Wechselt sanft zu einem anderen Bildschirm. Ins Match: Abblenden, Hintergrund stoppen. */
  go(key: string, data?: object): void {
    if (this.leaving) return;
    this.leaving = true;
    this.input.enabled = false;
    const cam = this.cameras.main;
    if (key === 'Battle') {
      cam.transparent = false;
      cam.fadeOut(260, 4, 5, 14);
      cam.once('camerafadeoutcomplete', () => {
        this.scene.stop('Background');
        this.scene.start(key, data);
      });
      return;
    }
    this.tweens.add({
      targets: cam,
      alpha: 0,
      scrollY: cam.scrollY - 22,
      duration: 160,
      ease: 'Cubic.easeIn',
      onComplete: () => this.scene.start(key, data),
    });
  }

  /** Überschrift mit Zurück-Schaltfläche. */
  protected header(title: string, y = 66, back: () => void = () => this.onBack()): void {
    iconButton(this, 56, y, 'ui_back', back, 64);
    mtxt(this, W / 2, y, title, 40, M.goldLight, { title: true });
  }
}

// ---------------------------------------------------------------- Texteingabe

/**
 * Einzeiliges Eingabefeld (echtes HTML-Feld über der Spielfläche, damit die Bildschirmtastatur funktioniert).
 * Position in Spielkoordinaten; folgt Größenänderungen und wird beim Verlassen der Szene entfernt.
 */
export function textInput(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  value: string,
  maxLength: number,
  onChange: (v: string) => void,
): HTMLInputElement {
  const el = document.createElement('input');
  el.type = 'text';
  el.value = value;
  el.maxLength = maxLength;
  el.autocomplete = 'off';
  el.spellcheck = false;
  el.setAttribute('autocapitalize', 'words');
  el.setAttribute('enterkeyhint', 'done');
  Object.assign(el.style, {
    position: 'fixed',
    zIndex: '10',
    boxSizing: 'border-box',
    border: `2px solid ${M.violet2}`,
    borderRadius: '14px',
    background: 'rgba(10,13,38,0.92)',
    color: M.text,
    fontFamily: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif',
    fontWeight: 'bold',
    textAlign: 'center',
    outline: 'none',
    padding: '0 10px',
    userSelect: 'text',
    webkitUserSelect: 'text',
    touchAction: 'auto',
  } as Partial<CSSStyleDeclaration>);
  const place = () => {
    const r = scene.game.canvas.getBoundingClientRect();
    const k = r.width / W;
    el.style.left = `${r.left + (x - w / 2) * k}px`;
    el.style.top = `${r.top + (y - h / 2) * k}px`;
    el.style.width = `${w * k}px`;
    el.style.height = `${h * k}px`;
    el.style.fontSize = `${Math.round(h * 0.42 * k)}px`;
  };
  place();
  el.addEventListener('input', () => onChange(el.value));
  el.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') el.blur();
  });
  el.addEventListener('focus', () => el.style.setProperty('border-color', M.gold));
  el.addEventListener('blur', () => el.style.setProperty('border-color', M.violet2));
  document.body.appendChild(el);
  scene.scale.on('resize', place);
  window.addEventListener('resize', place);
  const cleanup = () => {
    scene.scale.off('resize', place);
    window.removeEventListener('resize', place);
    el.remove();
  };
  scene.events.once('shutdown', cleanup);
  scene.events.once('destroy', cleanup);
  return el;
}
