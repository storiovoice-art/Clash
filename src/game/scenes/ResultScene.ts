import type { MatchResult } from '../../logic/match';
import type { Difficulty, ModeId } from '../../logic/types';
import { getConfig } from '../../logic/config';
import { BaseScene, button, C, formatTime, H, panel, txt, W } from '../ui';

export interface ResultData {
  result: MatchResult;
  mode: ModeId;
  difficulty: Difficulty;
  newRecord?: boolean;
}

export class ResultScene extends BaseScene {
  constructor() {
    super('Result');
  }

  create(data: ResultData): void {
    this.setupCamera();
    this.drawBackdrop();
    const r = data.result;
    const cfg = getConfig();
    const modeName = cfg.balance.modes[data.mode].name;
    let title = 'Unentschieden';
    let color = C.text;
    if (data.mode === 'survival') {
      title = 'Wellen beendet';
      color = C.textGold;
    } else if (data.mode === 'practice') {
      title = 'Übung beendet';
      color = C.textGold;
    } else if (r.winner === 0) {
      title = 'Sieg!';
      color = '#7fe08a';
    } else if (r.winner === 1) {
      title = 'Niederlage';
      color = '#ff7a6a';
    }

    txt(this, W / 2, 200, title, 76, color, { title: true, stroke: true });
    txt(this, W / 2, 280, modeName + (cfg.balance.modes[data.mode].botActive ? ` · ${cfg.balance.bot[data.difficulty].name}` : ''), 26, C.textDim);

    panel(this, 80, 350, W - 160, 440, C.panel, 20);
    const reasonText: Record<string, string> = {
      throne: 'Thronturm zerstört',
      crowns: 'Mehr Türme zerstört',
      overtime: 'Entscheidung in der Verlängerung',
      towerHp: 'Mehr Turm-Lebenspunkte übrig',
      draw: 'Völliger Gleichstand',
      surrender: 'Aufgegeben',
      survival: 'Überlebens-Wellen',
      practice: 'Gegnerischer Thron zerstört',
    };
    let y = 410;
    const line = (label: string, value: string) => {
      txt(this, 120, y, label, 26, C.textDim, { origin: [0, 0.5], bold: false });
      txt(this, W - 120, y, value, 30, C.text, { origin: [1, 0.5], stroke: true });
      y += 72;
    };
    line('Spieldauer', formatTime(r.duration));
    if (data.mode === 'survival') {
      line('Überstandene Wellen', String(r.wavesSurvived ?? 0));
      if (data.newRecord) {
        txt(this, W / 2, y + 10, 'Neuer Rekord!', 36, C.textGold, { stroke: true, title: true });
        y += 72;
      }
    } else {
      line('Türme zerstört (Du)', String(r.crowns[0]));
      line('Türme zerstört (Bot)', String(r.crowns[1]));
      line('Turm-Leben übrig', `${Math.round(r.towerHp[0])} : ${Math.round(r.towerHp[1])}`);
    }
    txt(this, W / 2, 750, reasonText[r.reason] ?? '', 22, C.textDim, { bold: false });

    button(this, W / 2, 900, 400, 96, 'Nochmal', () => this.scene.start('Battle', { mode: data.mode, difficulty: data.difficulty }), { color: 0x7a3a2a, size: 36 });
    button(this, W / 2, 1020, 400, 86, 'Menü', () => this.onBack(), { size: 32 });
    void H;
  }

  onBack(): void {
    this.scene.start('Menu');
  }
}
