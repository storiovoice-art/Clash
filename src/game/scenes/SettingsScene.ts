// Einstellungen: Ton, Spiel, Grafik, Daten. Jede Änderung wirkt sofort und wird lokal gespeichert.
import Phaser from 'phaser';
import { getConfig } from '../../logic/config';
import type { Difficulty } from '../../logic/types';
import { M } from '../art';
import { confirmDialog, flash, inputBlocker, menuButton, menuPanel, MenuBase, mtxt, ScrollArea, segmented, slider, toggle } from '../menuUi';
import { applyVolumes, kitRenderProgress, musicPreviewing, playSound, previewMusicKit, setMusicKit, stopMusicPreview, unlockAudio } from '../sound';
import { getMusicConfig, KIT_OFF } from '../../logic/music/musicConfig';
import { progression } from '../progressStorage';
import { arena } from '../arenaStorage';
import { chatSettings, updateChatSettings } from '../chatStorage';
import { loadSave, persist, resetProgress, resetStats, type AttackSounds, type ControlMode, type EffectsQuality, type HpBarMode, type Settings } from '../storage';
import { getArenaConfig } from '../../logic/ladder/arenaConfig';
import { mapPrefs } from '../mapStorage';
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
      ry += ROW;
      label(ry, 'Angriffsgeräusche', 'Reduziert: halbe Stimmenzahl');
      segmented<AttackSounds>(
        this,
        ctrlX - 165,
        ry,
        330,
        [
          { value: 'all', label: 'Alle' },
          { value: 'reduced', label: 'Reduziert' },
          { value: 'off', label: 'Aus' },
        ],
        st.attackSounds,
        (v) => commit((s) => (s.attackSounds = v)),
      );
      ry += ROW;
      label(ry, 'Startsound', 'Kurzer Klang beim Spielstart');
      toggle(this, ctrlX - 46, ry, st.startSound, (v) => commit((s) => (s.startSound = v)));
      ry += ROW;
      label(ry, 'Audio-Diagnose anzeigen', 'Zustand, Stimmen, Spitzen, Aussetzer');
      toggle(this, ctrlX - 46, ry, st.audioDiagnostics, (v) => commit((s) => (s.audioDiagnostics = v)));
      return ry + 30 - top;
    });

    section('Musik-Kit', (top) => {
      const prog = progression();
      const kits = [...getMusicConfig().kits.map((k) => ({ id: k.id, name: k.name, desc: k.description })), { id: KIT_OFF, name: 'Aus', desc: 'Keine Hintergrundmusik.' }];
      const radios: { id: string; g: Phaser.GameObjects.Graphics }[] = [];
      const previewBtns: { id: string; b: ReturnType<typeof menuButton> }[] = [];
      const drawRadios = () => {
        for (const r of radios) {
          const on = (prog.data.musicKit || 'burghalle') === r.id;
          r.g.clear();
          r.g.lineStyle(3, on ? 0xf2c14e : 0x6a6fa6, 1);
          r.g.strokeCircle(0, 0, 14);
          if (on) {
            r.g.fillStyle(0xf2c14e, 1);
            r.g.fillCircle(0, 0, 8);
          }
        }
      };
      const refreshPreview = () => {
        const p = musicPreviewing();
        for (const pb of previewBtns) pb.b.setLabel(p === pb.id ? 'Stopp' : 'Anhören');
      };
      let ry = top + 10;
      for (const k of kits) {
        const rowY = ry + 38;
        const hit = this.add.zone(x0 + 20 + (w - 230) / 2, rowY, w - 230, 76).setInteractive();
        hit.on('pointerup', (ptr: Phaser.Input.Pointer) => {
          // Wischen zum Scrollen wählt nichts aus
          if (Math.abs(ptr.y - ptr.downY) > 14) return;
          unlockAudio();
          prog.setMusicKit(k.id);
          setMusicKit(k.id);
          playSound('click');
          drawRadios();
        });
        const g = this.add.graphics({ x: x0 + 44, y: rowY });
        radios.push({ id: k.id, g });
        mtxt(this, x0 + 70, rowY - 16, k.name, 22, M.text, { origin: [0, 0.5] });
        mtxt(this, x0 + 70, rowY + 2, k.desc, 14, M.textDim, { origin: [0, 0], bold: false, wrap: w - 270, align: 'left' });
        if (k.id !== KIT_OFF) {
          const b = menuButton(this, ctrlX - 70, rowY, 140, 52, 'Anhören', () => {
            unlockAudio();
            if (musicPreviewing() === k.id) stopMusicPreview();
            else previewMusicKit(k.id);
            refreshPreview();
          }, { size: 18 });
          previewBtns.push({ id: k.id, b });
        }
        ry += 84;
      }
      drawRadios();
      // Kit-Wechsel: Musik wird im Hintergrund gerendert, Fortschritt unter der Liste
      const status = mtxt(this, x0 + 24, ry + 14, '', 16, M.textDim, { origin: [0, 0.5], bold: false });
      const refreshStatus = () => {
        const id = prog.data.musicKit || 'burghalle';
        const p = loadSave().settings.musicVolume > 0 || musicPreviewing() ? kitRenderProgress(musicPreviewing() ?? id) : 1;
        status.setText(p < 1 ? `Musik wird vorbereitet … ${Math.round(p * 100)} %` : '');
      };
      ry += 20;
      // Vorhören endet nach einigen Sekunden von selbst
      this.time.addEvent({ delay: 500, loop: true, callback: () => {
        refreshPreview();
        refreshStatus();
      } });
      this.events.once('shutdown', () => stopMusicPreview());
      return ry + 4 - top;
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

    section('Emotes und Chat', (top) => {
      const cs = chatSettings();
      let ry = top + 26;
      label(ry, 'Emotes und Nachrichten des Gegners anzeigen');
      toggle(this, ctrlX - 46, ry, cs.showOpponent, (v) => updateChatSettings((c) => (c.showOpponent = v)));
      ry += ROW;
      label(ry, 'Bot-Reaktionen');
      toggle(this, ctrlX - 46, ry, cs.botReactions, (v) => updateChatSettings((c) => (c.botReactions = v)));
      ry += ROW;
      label(ry, 'Chat-Button im Match anzeigen');
      toggle(this, ctrlX - 46, ry, cs.showButton, (v) => updateChatSettings((c) => (c.showButton = v)));
      return ry + 30 - top;
    });

    section('Arenenmodus', (top) => {
      let ry = top + 26;
      label(ry, 'Zeitlimit im Map-Veto', `${getArenaConfig().mapVeto.turnSeconds} s pro Zug, danach zufällig`);
      toggle(this, ctrlX - 46, ry, mapPrefs().vetoTimer, (v) => mapPrefs().setVetoTimer(v));
      ry += ROW - 12;
      menuButton(this, W / 2, ry, w - 60, 72, 'Arena-Fortschritt zurücksetzen', () => this.askArena('progress'), { icon: 'ui_trash', size: 22 });
      ry += 92;
      menuButton(this, W / 2, ry, w - 60, 72, 'Trophäen löschen', () => this.askArena('trophies'), { icon: 'ui_trash', size: 22 });
      ry += 92;
      menuButton(this, W / 2, ry, w - 60, 72, 'Profil zurücksetzen', () => this.askArena('profile'), { icon: 'ui_trash', size: 22 });
      ry += 52;
      mtxt(this, W / 2, ry, 'Deck, Einstellungen und die übrigen Daten bleiben erhalten.', 15, M.textDim, { bold: false });
      return ry + 14 - top;
    });

    section('Daten', (top) => {
      let ry = top + 40;
      menuButton(this, W / 2, ry, w - 60, 72, 'Statistiken zurücksetzen', () => this.askResetStats(), { icon: 'ui_trash', size: 24 });
      ry += 92;
      menuButton(this, W / 2, ry, w - 60, 72, 'Münzen und Kartenlevel zurücksetzen', () => this.askResetEconomy(), { icon: 'ui_trash', size: 22 });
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

  /** Nur Münzen, Kartenlevel und Heldenstatus zurücksetzen (alles andere bleibt). */
  private askResetEconomy(): void {
    if (this.dialog) return;
    this.area.enabled = false;
    this.dialog = confirmDialog(
      this,
      'Münzen und Kartenlevel zurücksetzen?',
      'Alle Karten gehen auf Level 1, Helden werden wieder normale Karten und du startest mit den Startmünzen. Deck, Statistiken, ELO, Trophäen, Profil und Einstellungen bleiben.',
      'Zurücksetzen',
      () => {
        progression().resetEconomy();
        flash(this, W / 2, H - 80, 'Münzen und Kartenlevel zurückgesetzt');
      },
      () => this.closed(),
    );
  }

  /** Zurücksetzen im Arenenmodus (jeweils mit Bestätigung). */
  private askArena(what: 'progress' | 'trophies' | 'profile'): void {
    if (this.dialog) return;
    this.area.enabled = false;
    const t = {
      progress: [
        'Arena-Fortschritt zurücksetzen?',
        'ELO, Arena-Statistik, letzte Matches, das laufende Turnier und die Arena-Gegner werden zurückgesetzt. Trophäen und Profil bleiben.',
        'Arena-Fortschritt zurückgesetzt',
      ],
      trophies: ['Trophäen löschen?', 'Alle gewonnenen Trophäen werden aus dem Trophäenraum gelöscht.', 'Trophäen gelöscht'],
      profile: ['Profil zurücksetzen?', 'Name und Avatar werden gelöscht. Beim nächsten Öffnen richtest du sie neu ein.', 'Profil zurückgesetzt'],
    }[what];
    this.dialog = confirmDialog(
      this,
      t[0],
      t[1],
      'Zurücksetzen',
      () => {
        const svc = arena();
        if (what === 'progress') svc.resetProgress();
        else if (what === 'trophies') svc.clearTrophies();
        else svc.resetProfile();
        flash(this, W / 2, H - 80, t[2]);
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
