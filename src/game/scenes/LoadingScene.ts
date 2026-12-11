// Ladescreen beim Start: Wappen mit Namen, echter Ladefortschritt, wechselnde Spieltipps.
import Phaser from 'phaser';
import tipsData from '../../config/tips.json';
import { backgroundTasks, canvasTexture, drawEmblem, iconTasks, M } from '../art';
import { textureTasks } from '../icons';
import { figureTasks } from '../figures/bake';
import { emoteTasks } from '../emotes/emoteBake';
import { loadSave } from '../storage';
import { introReady, musicLoadProgress, playStartSound, prepareMusic, pumpMusic, pumpSfx, renderIntro, sfxLoadProgress } from '../sound';
import { mtxt, setPageBackground } from '../menuUi';
import { H, RENDER_SCALE, W } from '../ui';

const MIN_SHOW_MS = 2200;
const TIP_MS = 3200;
/** Zeitbudget pro Bild, damit die Animation beim Laden flüssig bleibt. */
const FRAME_BUDGET_MS = 9;

export class LoadingScene extends Phaser.Scene {
  private tasks: (() => void)[] = [];
  private done = 0;
  private shown = 0;
  private startTime = 0;
  private finished = false;
  private bar!: Phaser.GameObjects.Graphics;
  private pct!: Phaser.GameObjects.Text;
  private tip!: Phaser.GameObjects.Text;
  private tipOrder: number[] = [];
  private tipIndex = 0;
  /** Startsound: angefragt, und bis wann der Ladebildschirm mindestens bleibt */
  private introAsked = false;
  private minUntil = 0;

  constructor() {
    super('Loading');
  }

  create(): void {
    setPageBackground('menu');
    const cam = this.cameras.main;
    cam.setZoom(RENDER_SCALE);
    cam.centerOn(W / 2, H / 2);
    cam.setBackgroundColor('#070b1f');
    this.startTime = performance.now();
    this.finished = false;
    this.done = 0;
    this.shown = 0;
    this.introAsked = false;
    this.minUntil = this.startTime + MIN_SHOW_MS;

    // Hintergrund: schlichter Verlauf (sofort verfügbar)
    const g = this.add.graphics();
    g.fillGradientStyle(0x050817, 0x050817, 0x1c1748, 0x1c1748, 1);
    g.fillRect(0, 0, W, H * 0.6);
    g.fillGradientStyle(0x1c1748, 0x1c1748, 0x040309, 0x040309, 1);
    g.fillRect(0, H * 0.6, W, H * 0.4);

    // Wappen zuerst erzeugen, damit es sofort sichtbar ist
    canvasTexture(this, 'logo_emblem', 256, 256, 2, (c) => drawEmblem(c, 256));
    const glow = this.add.graphics();
    for (let i = 10; i > 0; i--) {
      glow.fillStyle(0x8a6cff, 0.035);
      glow.fillCircle(W / 2, 470, 90 + i * 14);
    }
    const emblem = this.add.image(W / 2, 470, 'logo_emblem').setDisplaySize(300, 300);
    this.tweens.add({ targets: emblem, y: 452, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: emblem, scale: emblem.scale * 1.04, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: glow, alpha: 0.55, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    mtxt(this, W / 2, 690, 'Knochenkrone', 66, M.goldLight, { title: true });
    mtxt(this, W / 2, 752, 'A R E N A', 30, M.violetLight, { title: true });

    this.bar = this.add.graphics();
    this.pct = mtxt(this, W / 2, 900, 'Lädt … 0 %', 20, M.textDim, { bold: false });

    mtxt(this, W / 2, 990, 'TIPP', 18, M.gold);
    this.tip = mtxt(this, W / 2, 1050, '', 23, M.text, { bold: false, wrap: W - 140 });
    const tips = tipsData.tips;
    this.tipOrder = Phaser.Utils.Array.Shuffle(tips.map((_, i) => i));
    this.tipIndex = 0;
    this.tip.setText(tips[this.tipOrder[0]] ?? '');
    this.time.addEvent({ delay: TIP_MS, loop: true, callback: () => this.nextTip() });

    // Musik des gewählten Kits: Startsound und Menü werden während des Ladens gerendert
    prepareMusic();
    this.tasks = [...textureTasks(this), ...backgroundTasks(this), ...iconTasks(this), ...figureTasks(this), ...emoteTasks(this, loadSave().settings.effects)];
    this.drawBar(0);
  }

  private nextTip(): void {
    const tips = tipsData.tips;
    if (tips.length < 2) return;
    this.tweens.add({
      targets: this.tip,
      alpha: 0,
      duration: 220,
      onComplete: () => {
        this.tipIndex = (this.tipIndex + 1) % this.tipOrder.length;
        this.tip.setText(tips[this.tipOrder[this.tipIndex]]);
        this.tweens.add({ targets: this.tip, alpha: 1, duration: 260 });
      },
    });
  }

  private drawBar(p: number): void {
    const x = 120;
    const y = 856;
    const w = W - 240;
    const h = 18;
    const g = this.bar;
    g.clear();
    g.fillStyle(0x0a0d26, 1);
    g.fillRoundedRect(x, y, w, h, 9);
    if (p > 0) {
      g.fillGradientStyle(0x5b3fb0, 0xe8b64a, 0x5b3fb0, 0xe8b64a, 1);
      g.fillRect(x + 3, y + 3, Math.max(4, (w - 6) * p), h - 6);
    }
    g.lineStyle(2, M.nGold, 0.85);
    g.strokeRoundedRect(x, y, w, h, 9);
  }

  update(): void {
    const t0 = performance.now();
    // Zuerst nur den Startsound rendern und sofort abspielen; der Ladebildschirm bleibt mindestens so lange
    if (!this.introAsked) {
      renderIntro(FRAME_BUDGET_MS);
      if (!introReady()) return;
      this.introAsked = true;
      void playStartSound().then((secs) => {
        if (secs > 0) this.minUntil = Math.max(this.minUntil, performance.now() + secs * 1000);
      });
    }
    // Echte Arbeit portionsweise erledigen
    while (this.done < this.tasks.length && performance.now() - t0 < FRAME_BUDGET_MS) {
      this.tasks[this.done]();
      this.done++;
    }
    // Spielklänge und Musik rendern, sobald die Grafik fertig ist (bzw. mit dem Restbudget)
    const gfxDone = this.done >= this.tasks.length;
    const sfxDone = pumpSfx(gfxDone ? FRAME_BUDGET_MS : Math.max(1, FRAME_BUDGET_MS - (performance.now() - t0)));
    const left = FRAME_BUDGET_MS - (performance.now() - t0);
    const musicDone = pumpMusic(gfxDone && sfxDone ? Math.max(1, left) : 1);
    const gfx = this.tasks.length ? this.done / this.tasks.length : 1;
    const real = musicDone && sfxDone ? gfx : gfx * 0.65 + sfxLoadProgress() * 0.1 + musicLoadProgress() * 0.25;
    // Anzeige folgt dem echten Fortschritt weich, eilt ihm aber nie voraus
    this.shown = Math.min(real, this.shown + Math.max(0.02, (real - this.shown) * 0.25));
    this.drawBar(this.shown);
    this.pct.setText(this.shown >= 1 ? 'Bereit' : `Lädt … ${Math.round(this.shown * 100)} %`);

    if (!this.finished && this.introAsked && this.shown >= 1 && performance.now() >= this.minUntil) {
      this.finished = true;
      const cam = this.cameras.main;
      cam.fadeOut(380, 5, 8, 23);
      cam.once('camerafadeoutcomplete', () => {
        this.scene.launch('Overlay');
        this.scene.launch('Background');
        this.scene.start('Menu');
      });
    }
  }
}
