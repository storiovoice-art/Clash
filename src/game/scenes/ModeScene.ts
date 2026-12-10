import { getConfig } from '../../logic/config';
import type { Difficulty, ModeId } from '../../logic/types';
import { M, panelTexture } from '../art';
import { MenuBase, mtxt, pressable, segmented } from '../menuUi';
import { loadSave } from '../storage';
import { W } from '../ui';

const MODES: ModeId[] = ['duel', 'doubleMana', 'randomDeck', 'survival', 'practice'];

export class ModeScene extends MenuBase {
  private difficulty: Difficulty = 'medium';

  constructor() {
    super('Mode');
  }

  create(): void {
    this.initMenu();
    const cfg = getConfig();
    const save = loadSave();
    this.difficulty = save.settings.difficulty;

    this.header('Modus wählen');

    mtxt(this, W / 2, 132, 'Bot-Schwierigkeit', 19, M.textDim);
    const diffs: Difficulty[] = ['easy', 'medium', 'hard'];
    segmented(
      this,
      W / 2,
      180,
      W - 120,
      diffs.map((d) => ({ value: d, label: cfg.balance.bot[d].name })),
      this.difficulty,
      (d) => (this.difficulty = d),
      56,
    );

    const top = 232;
    const h = 176;
    const w = W - 60;
    MODES.forEach((id, i) => {
      const m = cfg.balance.modes[id];
      const y = top + i * (h + 14);
      const card = this.add.container(W / 2, y + h / 2);
      const bg = this.add.image(0, 3, panelTexture(this, w, h, id === 'duel', 0.88)).setDisplaySize(w + 8, h + 10);
      const iconBg = this.add.graphics();
      iconBg.fillStyle(0x0a0d26, 0.7);
      iconBg.fillCircle(-w / 2 + 74, 0, 56);
      iconBg.lineStyle(2, M.nGold, 0.7);
      iconBg.strokeCircle(-w / 2 + 74, 0, 56);
      const icon = this.add.image(-w / 2 + 74, 0, `mode_${id}`).setDisplaySize(88, 88);
      const tx = -w / 2 + 148;
      const name = mtxt(this, tx, -h / 2 + 32, m.name, 28, M.goldLight, { origin: [0, 0.5] });
      const desc = mtxt(this, tx, -h / 2 + 56, m.description, 18, M.text, { origin: [0, 0], wrap: w - 220, align: 'left', bold: false });
      let footText = 'Ohne Bot-Gegner';
      if (id === 'survival') footText = `Rekord: ${save.stats.survivalBest} Wellen`;
      else if (m.botActive) footText = 'Bot-Schwierigkeit wie oben gewählt';
      const foot = mtxt(this, tx, h / 2 - 22, footText, 16, M.violetLight, { origin: [0, 0.5], bold: false });
      const chev = this.add.image(w / 2 - 32, 0, 'ui_chevron').setDisplaySize(40, 40);
      card.add([bg, iconBg, icon, name, desc, foot, chev]);
      pressable(this, card, w, h, () => this.go('Battle', { mode: id, difficulty: this.difficulty }), () => true);
      // Karten nacheinander einschweben lassen
      card.setAlpha(0);
      card.x = W / 2 + 40;
      this.tweens.add({ targets: card, alpha: 1, x: W / 2, delay: 60 + i * 50, duration: 260, ease: 'Cubic.easeOut' });
    });
  }

  onBack(): void {
    this.go('Menu');
  }
}
