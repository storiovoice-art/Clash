// Sprechblasen im Match (HUD-Ebene): je Seite eine, vorab gebaut und wiederverwendet.
// Liest nur den Zustand der ChatSession; Einblenden, Halten und Ausblenden werden pro Bild nur über Setter gesteuert.
import Phaser from 'phaser';
import type { ChatSession } from '../logic/chat/chatSession';
import type { BubbleAnchor } from '../logic/chat/chatConfig';
import { messageDef } from '../logic/chat/chatConfig';
import type { Team } from '../logic/types';
import type { EffectsQuality } from './storage';
import { emoteFrameName, emoteTextureKey, variantFor } from './emotes/emoteBake';
import { txt } from './ui';

interface Slot {
  c: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Sprite;
  label: Phaser.GameObjects.Text;
  serial: number;
  start: number;
}

export class ChatBubbles {
  private slots: Slot[];

  constructor(
    private scene: Phaser.Scene,
    private chat: ChatSession,
    private fx: EffectsQuality,
    depth: number,
    arena: boolean,
  ) {
    const b = chat.cfg.bubble;
    this.slots = ([0, 1] as Team[]).map((side) => this.build(side === 0 ? b.player : arena ? b.opponentArena : b.opponent, depth));
  }

  private build(a: BubbleAnchor, depth: number): Slot {
    const { w, h, emotePx, textSize } = this.chat.cfg.bubble;
    const g = this.scene.add.graphics();
    const l = -w / 2;
    const t = -h / 2;
    const tx = a.tip[0] - a.x;
    const ty = a.tip[1] - a.y;
    // Zeiger an der Kante, die der Spitze am nächsten liegt
    const below = ty > h / 2;
    const bx = Phaser.Math.Clamp(tx, l + 22, -l - 22);
    const by = below ? -t : t;
    const tri = [bx - 11, by, bx + 11, by, tx, ty] as const;
    g.fillStyle(0x101624, 1);
    g.lineStyle(3, 0xf0e6c8, 1);
    g.fillRoundedRect(l, t, w, h, 18);
    g.strokeRoundedRect(l, t, w, h, 18);
    g.fillTriangle(...tri);
    g.lineBetween(tri[0], tri[1], tri[4], tri[5]);
    g.lineBetween(tri[2], tri[3], tri[4], tri[5]);
    // Naht zwischen Zeiger und Blase überdecken
    g.fillRect(bx - 9, below ? by - 3 : by, 18, 3);
    const sprite = this.scene.add.sprite(0, 0, '__DEFAULT').setDisplaySize(emotePx, emotePx);
    const label = txt(this.scene, 0, 0, '', textSize, '#ffffff', { stroke: true, wrap: w - 16 });
    const c = this.scene.add.container(a.x, a.y, [g, sprite, label]).setDepth(depth).setVisible(false);
    return { c, sprite, label, serial: 0, start: 0 };
  }

  /** Jedes Bild: Blasen der Session anzeigen (neue ersetzt die alte), ein- und ausblenden. */
  update(t: number): void {
    const cfg = this.chat.cfg.bubble;
    for (const side of [0, 1] as Team[]) {
      const s = this.slots[side];
      const b = this.chat.bubbles.active(side, t);
      // ausgeblendeter Gegner (Einstellung oder Stumm): vorhandene Blase sofort weg
      if (!b || (side === 1 && !this.chat.opponentVisible)) {
        if (s.c.visible) this.hide(s);
        continue;
      }
      if (b.serial !== s.serial) this.fill(s, side, b.item.kind, b.item.id, b.t, b.serial);
      const age = t - s.start;
      const pop = Math.min(1, age / cfg.popIn);
      const fade = Math.min(1, Math.max(0, (cfg.duration - age) / cfg.fadeOut));
      s.c.setAlpha(cfg.alpha * fade).setScale(Phaser.Math.Easing.Back.Out(pop) * 0.4 + 0.6);
      if (this.fx === 'low' && s.sprite.visible) s.sprite.y = Math.sin(age * 6) * 3;
    }
  }

  private fill(s: Slot, side: Team, kind: 'emote' | 'message', id: string, start: number, serial: number): void {
    s.serial = serial;
    s.start = start;
    s.c.setVisible(true);
    if (kind === 'emote') {
      const key = emoteTextureKey(id, side, variantFor(this.fx));
      s.label.setVisible(false);
      s.sprite.setVisible(true).setY(0);
      if (this.fx === 'low' || !this.scene.anims.exists(key)) s.sprite.stop().setTexture(key, emoteFrameName(0));
      else s.sprite.play(key);
      s.sprite.setDisplaySize(this.chat.cfg.bubble.emotePx, this.chat.cfg.bubble.emotePx);
    } else {
      const m = messageDef(id, this.chat.cfg);
      s.sprite.stop().setVisible(false);
      s.label.setVisible(true).setText(m?.text ?? id).setColor(m?.color ?? '#ffffff');
    }
  }

  private hide(s: Slot): void {
    s.c.setVisible(false);
    s.sprite.stop();
    s.serial = 0;
  }

  hideAll(): void {
    for (const s of this.slots) this.hide(s);
  }
}
