import { getConfig } from '../../logic/config';
import type { Difficulty } from '../../logic/types';
import { loadSave, persist, resetProgress } from '../storage';
import { BaseScene, button, C, H, panel, txt, W, type Button } from '../ui';
import Phaser from 'phaser';

export class SettingsScene extends BaseScene {
  private dialog: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('Settings');
  }

  create(): void {
    this.setupCamera();
    this.drawBackdrop();
    this.dialog = null;
    const save = loadSave();
    const cfg = getConfig();
    txt(this, W / 2, 80, 'Einstellungen', 46, C.textGold, { title: true, stroke: true });

    panel(this, 40, 160, W - 80, 520, C.panel, 18);
    const row = (y: number, label: string) => txt(this, 80, y, label, 28, C.text, { origin: [0, 0.5] });

    row(230, 'Sound');
    const soundBtn = button(this, W - 170, 230, 180, 64, '', () => {
      save.settings.sound = !save.settings.sound;
      persist();
      upd();
    }, { size: 26 });
    row(330, 'Vibration');
    const vibBtn = button(this, W - 170, 330, 180, 64, '', () => {
      save.settings.vibration = !save.settings.vibration;
      persist();
      upd();
    }, { size: 26 });
    const upd = () => {
      soundBtn.setLabel(save.settings.sound ? 'An' : 'Aus');
      soundBtn.setColor(save.settings.sound ? 0x2f6a3a : 0x5a2a2a);
      vibBtn.setLabel(save.settings.vibration ? 'An' : 'Aus');
      vibBtn.setColor(save.settings.vibration ? 0x2f6a3a : 0x5a2a2a);
    };
    upd();

    row(430, 'Standard-Schwierigkeit');
    const diffs: Difficulty[] = ['easy', 'medium', 'hard'];
    const dbs: Button[] = [];
    const refresh = () => diffs.forEach((d, i) => dbs[i].setColor(d === save.settings.difficulty ? 0x7a3a2a : C.panelLight));
    diffs.forEach((d, i) => {
      dbs.push(
        button(this, W / 2 + (i - 1) * 200, 510, 186, 64, cfg.balance.bot[d].name, () => {
          save.settings.difficulty = d;
          persist();
          refresh();
        }, { size: 24 }),
      );
    });
    refresh();

    button(this, W / 2, 620, 440, 70, 'Fortschritt zurücksetzen', () => this.confirmReset(), { color: 0x6a2420, size: 26 });

    const s = save.stats;
    txt(this, W / 2, 760, 'Statistik', 30, C.textGold, { stroke: true });
    txt(this, W / 2, 820, `Spiele: ${s.games}\nSiege: ${s.wins}   Niederlagen: ${s.losses}   Unentschieden: ${s.draws}\nRekord Überlebens-Wellen: ${s.survivalBest}`, 22, C.text, { bold: false, origin: [0.5, 0] });

    button(this, W / 2, H - 100, 300, 74, 'Zurück', () => this.onBack(), { size: 28 });
  }

  private confirmReset(): void {
    if (this.dialog) return;
    const c = this.add.container(0, 0);
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.7).setInteractive();
    const p = panel(this, 70, 420, W - 140, 400, C.panel, 20);
    const t1 = txt(this, W / 2, 490, 'Wirklich zurücksetzen?', 34, C.textGold, { stroke: true });
    const t2 = txt(this, W / 2, 580, 'Dein Deck, alle Einstellungen,\nStatistiken und der Rekord\nwerden gelöscht.', 22, C.text, { bold: false });
    const yes = button(this, W / 2 - 130, 730, 220, 76, 'Ja, löschen', () => {
      resetProgress();
      this.scene.restart();
    }, { color: 0x6a2420, size: 26 });
    const no = button(this, W / 2 + 130, 730, 220, 76, 'Abbrechen', () => this.closeDialog(), { size: 26 });
    c.add([shade, p, t1, t2, yes, no]);
    this.dialog = c;
  }

  private closeDialog(): void {
    this.dialog?.destroy();
    this.dialog = null;
  }

  onBack(): void {
    if (this.dialog) return this.closeDialog();
    this.scene.start('Menu');
  }
}
