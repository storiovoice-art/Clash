// Einstellungen: Ton, Spiel, Grafik, Daten. Jede Änderung wirkt sofort und wird lokal gespeichert.
import Phaser from 'phaser';
import { getConfig } from '../../logic/config';
import type { Difficulty } from '../../logic/types';
import { M } from '../art';
import { confirmDialog, flash, inputBlocker, menuButton, menuPanel, MenuBase, mtxt, ScrollArea, segmented, slider, toggle } from '../menuUi';
import { applyVolumes, playSound } from '../sound';
import { loadSave, persist, resetProgress, resetStats, type ControlMode, type EffectsQuality, type HpBarMode, type Settings } from '../storage';
import { H, W } from '../ui';

const TOP = 124;

export class SettingsScene extends MenuBase {
  private dialog: Phaser.GameObjects.Container | null = null;
  private area!: ScrollArea;

  constructor() {
    super('Settings');
  }

  create(): void {
    this.initMenu();
    this.dialog = null;
    const save = loadSave();
    const st = save.settings;
    const cfg = getConfig();
    const area = new ScrollArea(this, 0, TOP, W, H - TOP);
    this.area = area;
    const x0 = 30;
    const w = W - 60;
    const ctrlX = W - 60; // rechter Rand der Bedienelemente
    let y = 6;

    const commit = (change: (s: Settings) => void) => {
      change(st);
      persist();
      applyVolumes();
      this.game.events.emit('settings-changed');
    };

    // Abschnitt mit Rahmen; rows liefert die Höhe des Inhalts
    const section = (title: string, build: (top: number) => number) => {
      const objsBefore = this.children.list.length;
      const head = mtxt(this, x0 + 24, y + 30, title, 26, M.goldLight, { origin: [0, 0.5], title: true });
      const innerH = build(y + 64);
      const h = 64 + innerH + 10;
      const bg = menuPanel(this, x0, y, w, h, false, 0.88);
      // alle neu erzeugten Objekte in den Scrollbereich übernehmen, Hintergrund zuunterst
      const created = this.children.list.slice(objsBefore).filter((o) => o !== bg);
      area.add(bg);
      area.add(head);
      area.add(created.filter((o) => o !== head) as Phaser.GameObjects.GameObject[]);
      y += h + 18;
    };
    const label = (ly: number, text: string, sub?: string) => {
      mtxt(this, x0 + 24, sub ? ly - 11 : ly, text, 22, M.text, { origin: [0, 0.5], wrap: 280, align: 'left' });
      if (sub) mtxt(this, x0 + 24, ly + 15, sub, 15, M.textDim, { origin: [0, 0.5], bold: false });
    };
    const ROW = 78;

    section('Ton', (top) => {
      let ry = top + 26;
      label(ry, 'Musik');
      slider(this, ctrlX - 300 - 70, ry, 300, st.musicVolume, (v) => {
        st.musicVolume = v;
        applyVolumes();
      }, (v) => commit((s) => (s.musicVolume = v)));
      ry += ROW;
      label(ry, 'Effekte');
      slider(this, ctrlX - 300 - 70, ry, 300, st.sfxVolume, (v) => {
        st.sfxVolume = v;
        applyVolumes();
      }, (v) => {
        commit((s) => (s.sfxVolume = v));
        playSound('card');
      });
      ry += ROW;
      label(ry, 'Vibration');
      toggle(this, ctrlX - 46, ry, st.vibration, (v) => commit((s) => (s.vibration = v)));
      return ry + 30 - top;
    });

    section('Spiel', (top) => {
      let ry = top + 26;
      const segW = 330;
      const segX = ctrlX - segW / 2;
      const diffs: Difficulty[] = ['easy', 'medium', 'hard'];
      label(ry, 'Standard-Schwierigkeit');
      segmented(this, segX, ry, segW, diffs.map((d) => ({ value: d, label: cfg.balance.bot[d].name })), st.difficulty, (d) => commit((s) => (s.difficulty = d)));
      ry += ROW;
      label(ry, 'Karten ausspielen');
      segmented<ControlMode>(
        this,
        segX,
        ry,
        segW,
        [
          { value: 'both', label: 'Beides' },
          { value: 'drag', label: 'Ziehen' },
          { value: 'tap', label: 'Tippen' },
        ],
        st.controls,
        (v) => commit((s) => (s.controls = v)),
      );
      ry += ROW;
      label(ry, 'Lebensbalken');
      segmented<HpBarMode>(
        this,
        segX,
        ry,
        segW,
        [
          { value: 'always', label: 'Immer' },
          { value: 'damaged', label: 'Bei Schaden' },
        ],
        st.hpBars,
        (v) => commit((s) => (s.hpBars = v)),
      );
      ry += ROW;
      label(ry, 'Schadenszahlen');
      toggle(this, ctrlX - 46, ry, st.damageNumbers, (v) => commit((s) => (s.damageNumbers = v)));
      ry += ROW;
      label(ry, 'Bildschirm bleibt an', 'während eines Matches');
      toggle(this, ctrlX - 46, ry, st.keepScreenOn, (v) => commit((s) => (s.keepScreenOn = v)));
      return ry + 30 - top;
    });

    section('Grafik', (top) => {
      let ry = top + 26;
      label(ry, 'Effekte-Qualität', 'Partikel, Treffer, Hintergrund');
      segmented<EffectsQuality>(
        this,
        ctrlX - 165,
        ry,
        330,
        [
          { value: 'low', label: 'Niedrig' },
          { value: 'medium', label: 'Mittel' },
          { value: 'high', label: 'Hoch' },
        ],
        st.effects,
        (v) => commit((s) => (s.effects = v)),
      );
      ry += ROW;
      label(ry, 'FPS-Anzeige');
      toggle(this, ctrlX - 46, ry, st.showFps, (v) => commit((s) => (s.showFps = v)));
      return ry + 30 - top;
    });

    section('Daten', (top) => {
      let ry = top + 40;
      menuButton(this, W / 2, ry, w - 60, 72, 'Statistiken zurücksetzen', () => this.askResetStats(), { icon: 'ui_trash', size: 24 });
      ry += 92;
      menuButton(this, W / 2, ry, w - 60, 72, 'Fortschritt zurücksetzen', () => this.askResetAll(), { style: 'danger', icon: 'ui_trash', size: 24 });
      ry += 52;
      mtxt(this, W / 2, ry, 'Alles wird nur auf diesem Gerät gespeichert.', 15, M.textDim, { bold: false });
      return ry + 14 - top;
    });

    area.setContentHeight(y + 30);

    // Kopfbereich über dem Scrollinhalt; fängt Berührungen ab
    const topG = this.add.graphics();
    topG.fillGradientStyle(0x050817, 0x050817, 0x050817, 0x050817, 0.92, 0.92, 0, 0);
    topG.fillRect(0, 0, W, TOP);
    inputBlocker(this, 0, 0, W, TOP);
    this.header('Einstellungen');
  }

  private closed(): void {
    this.dialog = null;
    this.area.enabled = true;
  }

  private askResetStats(): void {
    if (this.dialog) return;
    this.area.enabled = false;
    this.dialog = confirmDialog(
      this,
      'Statistiken zurücksetzen?',
      'Siege, Niederlagen, Unentschieden, gespielte Matches und der Rekord der Überlebens-Wellen werden auf 0 gesetzt.',
      'Zurücksetzen',
      () => {
        resetStats();
        flash(this, W / 2, H - 80, 'Statistiken zurückgesetzt');
      },
      () => this.closed(),
    );
  }

  private askResetAll(): void {
    if (this.dialog) return;
    this.area.enabled = false;
    this.dialog = confirmDialog(
      this,
      'Alles zurücksetzen?',
      'Dein Deck, alle Einstellungen, die Statistiken und der Rekord werden gelöscht.',
      'Ja, löschen',
      () => {
        resetProgress();
        applyVolumes();
        this.game.events.emit('settings-changed');
        this.scene.restart();
      },
      () => this.closed(),
    );
  }

  onBack(): void {
    if (this.dialog) {
      this.dialog.destroy();
      this.closed();
      return;
    }
    this.go('Menu');
  }
}
