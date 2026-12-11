// Chat im Match: Button unten am linken Rand (mit sichtbarer Abklingzeit) und Panel im Glas-Look
// mit den Reitern "Emotes" und "Nachrichten". Alles wird einmal beim Start des Matches aufgebaut und
// danach nur ein- und ausgeblendet (kein Ruckeln beim Öffnen).
import Phaser from 'phaser';
import { getChatConfig, type ChatItem } from '../logic/chat/chatConfig';
import { equippedEmotes } from '../logic/chat/emoteSlots';
import { panelLayout, PANEL_W } from '../logic/chat/panelLayout';
import { buttonTexture } from './art';
import { embedTexture, glassTexture } from './hudArt';
import { playSound, unlockAudio } from './sound';
import { txt } from './ui';

export interface ChatUiOptions {
  depth: number;
  /** Untere Kante des Panels */
  panelBottom: number;
  /** Senden; liefert false, wenn gerade nicht erlaubt (Abklingzeit) */
  onSend: (item: ChatItem) => boolean;
  /** Anteil der laufenden Abklingzeit (0 = bereit) */
  cooldown: () => number;
  /** Stummschaltung für dieses Match */
  isMuted: () => boolean;
  setMuted: (on: boolean) => void;
  /** Vorschaubild (Stehen) eines Emotes */
  preview: (id: string) => { key: string; frame: string } | null;
  /** Ausgerüstete Emotes (ids in Slot-Reihenfolge) */
  slots: string[];
  /** Wird vor dem Öffnen aufgerufen (z. B. Kartenauswahl aufheben) */
  onOpen?: () => void;
}

export class ChatUi {
  private button: Phaser.GameObjects.Container;
  private shadeBtn: Phaser.GameObjects.Rectangle;
  private panel: Phaser.GameObjects.Container;
  private tabs: { emotes: Phaser.GameObjects.Container; messages: Phaser.GameObjects.Container };
  private tabBg: { emotes: Phaser.GameObjects.Image; messages: Phaser.GameObjects.Image };
  private muteBg: Phaser.GameObjects.Image;
  private open = false;
  private shown = true;
  private readonly size: number;
  private readonly bx: number;
  private readonly by: number;
  private readonly rect: Phaser.Geom.Rectangle;

  constructor(
    private scene: Phaser.Scene,
    private o: ChatUiOptions,
  ) {
    const cfg = getChatConfig();
    this.size = cfg.button.size;
    this.bx = cfg.button.x;
    this.by = cfg.button.y;
    const s = this.size;

    // ---- Button
    this.button = scene.add.container(this.bx, this.by).setDepth(o.depth);
    this.button.add(scene.add.image(0, 0, embedTexture(scene, s, s, 'normal')).setDisplaySize(s, s));
    this.button.add(scene.add.image(0, 0, 'ui_chat').setDisplaySize(s * 0.72, s * 0.72));
    // Abklingzeit: dunkle Fläche, die von oben nach unten schrumpft (nur Skalierung, kein Neuzeichnen)
    this.shadeBtn = scene.add.rectangle(0, s / 2 - 2, s - 6, s - 4, 0x05060f, 0.62).setOrigin(0.5, 1);
    this.shadeBtn.setScale(1, 0);
    this.button.add(this.shadeBtn);
    this.button.setSize(s, s);
    this.button.setInteractive(new Phaser.Geom.Rectangle(0, 0, s, s), Phaser.Geom.Rectangle.Contains);
    this.button.on('pointerup', () => {
      if (!this.shown) return;
      unlockAudio();
      if (this.open) return this.close();
      if (this.o.cooldown() > 0) return;
      playSound('click');
      this.show();
    });
    this.rect = new Phaser.Geom.Rectangle(this.bx - s / 2 - 4, this.by - s / 2 - 4, s + 8, s + 8);

    // ---- Panel (verborgen)
    // Nur die ausgerüsteten Emotes (Slots) erscheinen im Panel
    const L = panelLayout({ emotes: equippedEmotes(cfg, o.slots), messages: cfg.messages });
    const top = o.panelBottom - L.h;
    const left = 12;
    this.panel = scene.add.container(0, 0).setDepth(o.depth + 1).setVisible(false);
    // Tippen daneben schließt
    const outside = scene.add.zone(360, 640, 720, 1280).setInteractive();
    outside.on('pointerup', () => this.close());
    this.panel.add(outside);
    const bg = scene.add.image(left + PANEL_W / 2, top + L.h / 2, glassTexture(scene, PANEL_W, L.h, '#7d6cd8')).setDisplaySize(PANEL_W, L.h);
    bg.setInteractive(); // Klicks auf das Panel schließen es nicht
    this.panel.add(bg);

    const tab = (label: string, x: number, key: 'emotes' | 'messages') => {
      const c = scene.add.container(left + x, top + 38);
      const im = scene.add.image(0, 2, buttonTexture(scene, 'ghost', 170, 46)).setDisplaySize(178, 56);
      c.add([im, txt(scene, 0, 0, label, 20, '#ffffff', { stroke: true })]);
      c.setSize(170, 46).setInteractive(new Phaser.Geom.Rectangle(0, 0, 170, 46), Phaser.Geom.Rectangle.Contains);
      c.on('pointerup', () => {
        playSound('click');
        this.setTab(key);
      });
      this.panel.add(c);
      return im;
    };
    this.tabBg = { emotes: tab('Emotes', 110, 'emotes'), messages: tab('Nachrichten', 290, 'messages') };

    // Stumm-Symbol: Gegner für dieses Match ausblenden
    const mute = scene.add.container(left + PANEL_W - 40, top + 38);
    this.muteBg = scene.add.image(0, 2, buttonTexture(scene, 'ghost', 50, 46)).setDisplaySize(58, 56);
    mute.add([this.muteBg, scene.add.image(0, 0, 'ui_mute').setDisplaySize(36, 36)]);
    mute.setSize(50, 46).setInteractive(new Phaser.Geom.Rectangle(0, 0, 50, 46), Phaser.Geom.Rectangle.Contains);
    mute.on('pointerup', () => {
      playSound('click');
      this.o.setMuted(!this.o.isMuted());
      this.refreshMute();
    });
    this.panel.add(mute);

    // Reiter "Emotes": Raster mit Stehen-Vorschau
    const emotes = scene.add.container(left, top);
    for (const cell of L.emotes) {
      const c = scene.add.container(cell.x, cell.y);
      c.add(scene.add.image(0, 2, buttonTexture(scene, 'secondary', cell.w, cell.h)).setDisplaySize(cell.w + 8, cell.h + 10));
      const p = o.preview(cell.id);
      if (p) c.add(scene.add.image(0, 0, p.key, p.frame).setDisplaySize(cell.w - 8, cell.h - 8));
      else c.add(txt(scene, 0, 0, cfg.emotes.find((e) => e.id === cell.id)?.label ?? cell.id, 12, '#ffffff', { wrap: cell.w - 8 }));
      this.pick(c, cell.w, cell.h, { kind: 'emote', id: cell.id });
      emotes.add(c);
    }
    // Reiter "Nachrichten": kleine, abgerundete Buttons
    const msgs = scene.add.container(left, top);
    for (const cell of L.messages) {
      const def = cfg.messages.find((m) => m.id === cell.id)!;
      const c = scene.add.container(cell.x, cell.y);
      c.add(scene.add.image(0, 2, buttonTexture(scene, 'secondary', cell.w, cell.h)).setDisplaySize(cell.w + 8, cell.h + 10));
      c.add(txt(scene, 0, 0, def.text, 20, def.color, { stroke: true }));
      this.pick(c, cell.w, cell.h, { kind: 'message', id: cell.id });
      msgs.add(c);
    }
    this.tabs = { emotes, messages: msgs };
    this.panel.add([emotes, msgs]);
    this.setTab('emotes');
  }

  private pick(c: Phaser.GameObjects.Container, w: number, h: number, item: ChatItem): void {
    c.setSize(w, h).setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
    c.on('pointerup', () => {
      if (this.o.onSend(item)) playSound('click');
      this.close();
    });
  }

  private setTab(key: 'emotes' | 'messages'): void {
    this.tabs.emotes.setVisible(key === 'emotes');
    this.tabs.messages.setVisible(key === 'messages');
    this.tabBg.emotes.setTexture(buttonTexture(this.scene, key === 'emotes' ? 'primary' : 'ghost', 170, 46));
    this.tabBg.messages.setTexture(buttonTexture(this.scene, key === 'messages' ? 'primary' : 'ghost', 170, 46));
  }

  private refreshMute(): void {
    this.muteBg.setTexture(buttonTexture(this.scene, this.o.isMuted() ? 'danger' : 'ghost', 50, 46));
  }

  get isOpen(): boolean {
    return this.open;
  }

  show(): void {
    this.o.onOpen?.();
    this.open = true;
    this.refreshMute();
    this.panel.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this.panel, alpha: 1, duration: 120 });
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.scene.tweens.killTweensOf(this.panel);
    this.panel.setVisible(false);
  }

  /** Ein-/ausblenden (Pause-Menü, Ergebnis, Einstellung "Chat-Button anzeigen"). */
  setShown(on: boolean): void {
    this.shown = on;
    this.button.setVisible(on);
    if (!on) this.close();
  }

  /** Abklingzeit-Anzeige aktualisieren (nur Skalierung einer Fläche). */
  update(): void {
    if (!this.shown) return;
    const p = this.o.cooldown();
    if (this.shadeBtn.scaleY !== p) this.shadeBtn.setScale(1, p);
    this.button.setAlpha(p > 0 ? 0.75 : 1);
  }

  /** Liegt ein Punkt auf Button oder offenem Panel? (Dann keine Karte ausspielen.) */
  blocks(x: number, y: number): boolean {
    return this.open || (this.shown && this.rect.contains(x, y));
  }
}
