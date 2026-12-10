// Avatar-Editor mit Live-Vorschau und Spielername. Erscheint auch als Einrichtung beim ersten Öffnen.
import Phaser from 'phaser';
import { getArenaConfig } from '../../logic/ladder/arenaConfig';
import { avatarPartCounts, randomAvatar, type AvatarData } from '../../logic/ladder/identity';
import { NAME_MAX, validateName, type PlayerProfile } from '../../logic/ladder/profile';
import { Rng } from '../../logic/rng';
import { arena } from '../arenaStorage';
import { M } from '../art';
import { avatarTexture } from '../avatarArt';
import { flash, menuButton, menuPanel, MenuBase, mtxt, pressable, textInput } from '../menuUi';
import { H, W } from '../ui';

export interface AvatarEditorData {
  /** Einrichtung beim ersten Öffnen */
  setup?: boolean;
  /** Ziel nach dem Speichern (und bei Zurück) */
  returnTo?: string;
}

type Part = keyof AvatarData;

export class AvatarEditorScene extends MenuBase {
  private draft!: PlayerProfile;
  private preview!: Phaser.GameObjects.Image;
  private values = new Map<Part, Phaser.GameObjects.Text>();
  private swatchRing!: Phaser.GameObjects.Graphics;
  private error!: Phaser.GameObjects.Text;
  private nameField!: HTMLInputElement;
  private returnTo = 'Profile';
  private setup = false;

  constructor() {
    super('AvatarEditor');
  }

  create(data: AvatarEditorData): void {
    this.initMenu();
    this.values = new Map();
    this.setup = !!data?.setup;
    this.returnTo = data?.returnTo ?? 'Profile';
    const svc = arena();
    const existing = svc.profile();
    this.draft = existing ? { ...existing, avatar: { ...existing.avatar } } : svc.suggestProfile();

    this.header(this.setup ? 'Willkommen!' : 'Avatar & Name');
    if (this.setup) mtxt(this, W / 2, 116, 'Lege deinen Namen und deinen Avatar fest.', 19, M.textDim, { bold: false });

    // Vorschau
    const glow = this.add.image(W / 2, 262, 'logo_glow').setDisplaySize(330, 330).setAlpha(0.55);
    this.tweens.add({ targets: glow, alpha: 0.3, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.preview = this.add.image(W / 2, 262, avatarTexture(this, this.draft.avatar)).setDisplaySize(220, 220);

    // Name
    mtxt(this, W / 2, 404, 'Spielername', 20, M.violetLight);
    this.nameField = textInput(this, W / 2, 452, 440, 64, this.draft.name, NAME_MAX, (v) => {
      this.draft.name = v;
      this.error.setText(validateName(v) ?? '');
    });
    this.error = mtxt(this, W / 2, 502, '', 17, M.bad, { bold: false });

    // Bausteine
    const cfg = getArenaConfig().avatar;
    menuPanel(this, 30, 528, W - 60, 452, false, 0.86);
    const rows: [Part, string, (i: number) => string][] = [
      ['head', 'Kopf', (i) => cfg.heads[i]],
      ['headwear', 'Kopfschmuck', (i) => cfg.headwear[i]],
      ['accessory', 'Accessoire', (i) => cfg.accessories[i]],
      ['frame', 'Rahmen', (i) => cfg.frames[i].name],
    ];
    rows.forEach(([part, label, nameOf], r) => {
      const y = 576 + r * 84;
      mtxt(this, 62, y, label, 22, M.text, { origin: [0, 0.5] });
      const val = mtxt(this, 494, y, nameOf(this.draft.avatar[part]), 20, M.goldLight, { bold: true });
      this.values.set(part, val);
      const step = (d: number) => {
        const n = avatarPartCounts()[part];
        this.draft.avatar[part] = (this.draft.avatar[part] + d + n) % n;
        val.setText(nameOf(this.draft.avatar[part]));
        this.refresh();
      };
      menuButton(this, 330, y, 64, 58, '‹', () => step(-1), { size: 34 });
      menuButton(this, 658, y, 64, 58, '›', () => step(1), { size: 34 });
    });
    // Hintergrundfarben als Farbfelder
    const by = 576 + 4 * 84 + 6;
    mtxt(this, 62, by, 'Hintergrund', 22, M.text, { origin: [0, 0.5] });
    this.swatchRing = this.add.graphics().setDepth(2);
    cfg.backgrounds.forEach((col, i) => {
      const x = 300 + i * 52;
      const sw = this.add.container(x, by);
      const g = this.add.graphics();
      g.fillStyle(parseInt(col.slice(1), 16), 1);
      g.fillCircle(0, 0, 19);
      g.lineStyle(2, 0x000000, 0.6);
      g.strokeCircle(0, 0, 19);
      sw.add(g);
      pressable(this, sw, 46, 46, () => {
        this.draft.avatar.bg = i;
        this.refresh();
      }, () => true);
    });

    menuButton(this, 196, 1048, 300, 92, 'Zufall', () => this.randomize(), { icon: 'ui_dice', size: 30 });
    menuButton(this, 524, 1048, 300, 92, 'Speichern', () => this.save(), { style: 'primary', size: 32 });
    mtxt(this, W / 2, 1150, 'Alle Bausteine sind frei wählbar. Name und Avatar kannst du jederzeit ändern.', 16, M.textDim, { bold: false, wrap: W - 120 });
    this.refresh();
  }

  private refresh(): void {
    this.preview.setTexture(avatarTexture(this, this.draft.avatar)).setDisplaySize(220, 220);
    const cfg = getArenaConfig().avatar;
    this.values.get('head')?.setText(cfg.heads[this.draft.avatar.head]);
    this.values.get('headwear')?.setText(cfg.headwear[this.draft.avatar.headwear]);
    this.values.get('accessory')?.setText(cfg.accessories[this.draft.avatar.accessory]);
    this.values.get('frame')?.setText(cfg.frames[this.draft.avatar.frame].name);
    const by = 576 + 4 * 84 + 6;
    this.swatchRing.clear();
    this.swatchRing.lineStyle(4, M.nGold, 1);
    this.swatchRing.strokeCircle(300 + this.draft.avatar.bg * 52, by, 24);
  }

  private randomize(): void {
    this.draft.avatar = randomAvatar(new Rng(Math.floor(Math.random() * 1e9)));
    this.refresh();
    this.tweens.add({ targets: this.preview, scale: this.preview.scale * 1.08, duration: 90, yoyo: true });
  }

  private save(): void {
    const err = validateName(this.draft.name);
    if (err) {
      this.error.setText(err);
      flash(this, W / 2, H - 80, 'Name ungültig', M.bad);
      return;
    }
    arena().saveProfile(this.draft);
    this.nameField.blur();
    flash(this, W / 2, H - 80, 'Gespeichert');
    this.time.delayedCall(250, () => this.go(this.returnTo));
  }

  onBack(): void {
    this.go(this.setup ? 'Menu' : this.returnTo);
  }
}
