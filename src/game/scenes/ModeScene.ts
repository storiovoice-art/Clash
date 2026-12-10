import { getConfig } from '../../logic/config';
import type { Difficulty, ModeId } from '../../logic/types';
import { loadSave } from '../storage';
import { BaseScene, button, C, panel, txt, W, type Button } from '../ui';

const MODES: ModeId[] = ['duel', 'doubleMana', 'randomDeck', 'survival', 'practice'];

export class ModeScene extends BaseScene {
  private difficulty: Difficulty = 'medium';

  constructor() {
    super('Mode');
  }

  create(): void {
    this.setupCamera();
    this.drawBackdrop();
    const cfg = getConfig();
    this.difficulty = loadSave().settings.difficulty;

    txt(this, W / 2, 64, 'Modus wählen', 44, C.textGold, { title: true, stroke: true });

    // Schwierigkeit
    txt(this, W / 2, 128, 'Bot-Schwierigkeit', 20, C.textDim);
    const diffs: Difficulty[] = ['easy', 'medium', 'hard'];
    const diffButtons: Button[] = [];
    const refresh = () => diffs.forEach((d, i) => diffButtons[i].setColor(d === this.difficulty ? 0x7a3a2a : C.panelLight));
    diffs.forEach((d, i) => {
      const b = button(this, W / 2 + (i - 1) * 200, 176, 186, 60, cfg.balance.bot[d].name, () => {
        this.difficulty = d;
        refresh();
      }, { size: 24 });
      diffButtons.push(b);
    });
    refresh();

    const top = 236;
    const h = 170;
    MODES.forEach((id, i) => {
      const m = cfg.balance.modes[id];
      const y = top + i * (h + 14);
      panel(this, 30, y, W - 60, h, C.panel, 18);
      txt(this, 56, y + 32, m.name, 30, C.textGold, { origin: [0, 0.5], stroke: true });
      txt(this, 56, y + 66, m.description, 19, C.text, { origin: [0, 0], wrap: 430, align: 'left', bold: false });
      if (id === 'survival') {
        txt(this, 56, y + h - 22, `Rekord: ${loadSave().stats.survivalBest} Wellen`, 17, C.textDim, { origin: [0, 0.5], bold: false });
      } else if (m.botActive) {
        txt(this, 56, y + h - 22, 'Schwierigkeit wie oben gewählt', 17, C.textDim, { origin: [0, 0.5], bold: false });
      }
      button(this, W - 130, y + h / 2, 150, 76, 'Los!', () => this.start(id), { color: 0x2f6a3a, size: 30 });
    });

    button(this, W / 2, 1222, 300, 70, 'Zurück', () => this.onBack(), { size: 26 });
  }

  private start(mode: ModeId): void {
    this.scene.start('Battle', { mode, difficulty: this.difficulty });
  }

  onBack(): void {
    this.scene.start('Menu');
  }
}
