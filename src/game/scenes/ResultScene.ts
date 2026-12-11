import type { MatchResult } from '../../logic/match';
import type { Difficulty, ModeId } from '../../logic/types';
import { getConfig } from '../../logic/config';
import { M } from '../art';
import { menuButton, menuPanel, MenuBase, mtxt } from '../menuUi';
import { keepScreenOn } from '../native';
import { formatTime, W } from '../ui';

import { rewardBlock } from '../coinUi';
import type { Reward } from '../../logic/progress/rewards';

export interface ResultData {
  result: MatchResult;
  mode: ModeId;
  difficulty: Difficulty;
  newRecord?: boolean;
  /** Münz-Belohnung dieses Matches */
  reward?: Reward;
}

export class ResultScene extends MenuBase {
  protected keepMusic = true;
  constructor() {
    super('Result');
  }

  create(data: ResultData): void {
    this.initMenu();
    keepScreenOn(false);
    const r = data.result;
    const cfg = getConfig();
    const modeName = cfg.balance.modes[data.mode].name;
    let title = 'Unentschieden';
    let color = M.text;
    if (data.mode === 'survival') {
      title = 'Wellen beendet';
      color = M.goldLight;
    } else if (data.mode === 'practice') {
      title = 'Übung beendet';
      color = M.goldLight;
    } else if (r.winner === 0) {
      title = 'Sieg!';
      color = M.good;
    } else if (r.winner === 1) {
      title = 'Niederlage';
      color = M.bad;
    }

    const head = mtxt(this, W / 2, 212, title, 78, color, { title: true });
    head.setScale(0.7);
    this.tweens.add({ targets: head, scale: 1, duration: 420, ease: 'Back.easeOut' });
    mtxt(this, W / 2, 290, modeName + (cfg.balance.modes[data.mode].botActive ? ` · ${cfg.balance.bot[data.difficulty].name}` : ''), 24, M.violetLight);

    menuPanel(this, 70, 340, W - 140, 450, data.newRecord === true, 0.9);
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
      mtxt(this, 112, y, label, 24, M.textDim, { origin: [0, 0.5], bold: false });
      mtxt(this, W - 112, y, value, 30, M.text, { origin: [1, 0.5] });
      y += 72;
    };
    line('Spieldauer', formatTime(r.duration));
    if (data.mode === 'survival') {
      line('Überstandene Wellen', String(r.wavesSurvived ?? 0));
      if (data.newRecord) {
        mtxt(this, W / 2, y + 10, 'Neuer Rekord!', 38, M.goldLight, { title: true });
        y += 72;
      }
    } else {
      line('Türme zerstört (Du)', String(r.crowns[0]));
      line('Türme zerstört (Bot)', String(r.crowns[1]));
      line('Turm-Leben übrig', `${Math.round(r.towerHp[0])} : ${Math.round(r.towerHp[1])}`);
    }
    mtxt(this, W / 2, 750, reasonText[r.reason] ?? '', 21, M.textDim, { bold: false });
    // Münzen (nur für Siege; Überleben: pro Welle)
    rewardBlock(this, W / 2, 820, data.reward, data.mode === 'practice' ? null : 'Münzen gibt es nur für Siege.');

    menuButton(this, W / 2, 900, 420, 100, 'Nochmal', () => this.go('Battle', { mode: data.mode, difficulty: data.difficulty }), {
      style: 'primary',
      icon: 'ui_play',
      size: 36,
    });
    menuButton(this, W / 2, 1022, 420, 84, 'Menü', () => this.onBack(), { size: 30 });
  }

  onBack(): void {
    this.go('Menu');
  }
}
