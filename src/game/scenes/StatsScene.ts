// Statistiken: Siege, Niederlagen, Siegesquote, Rekord der Überlebens-Wellen, gespielte Matches.
import { M } from '../art';
import { menuPanel, MenuBase, mtxt } from '../menuUi';
import { loadSave } from '../storage';
import { W } from '../ui';

export class StatsScene extends MenuBase {
  constructor() {
    super('Stats');
  }

  create(): void {
    this.initMenu();
    this.header('Statistiken');
    const s = loadSave().stats;
    const played = s.wins + s.losses + s.draws;
    const quote = played > 0 ? `${Math.round((s.wins / played) * 100)} %` : '–';

    const tiles: [string, string, string][] = [
      ['Siege', String(s.wins), M.good],
      ['Niederlagen', String(s.losses), M.bad],
      ['Unentschieden', String(s.draws), M.text],
      ['Gespielte Matches', String(s.games), M.text],
      ['Siegesquote', quote, M.goldLight],
      ['Rekord Überlebens-Wellen', String(s.survivalBest), M.goldLight],
    ];
    const tw = 315;
    const th = 170;
    tiles.forEach(([label, value, color], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 36 + col * (tw + 18);
      const y = 150 + row * (th + 18);
      menuPanel(this, x, y, tw, th, i >= 4, 0.88);
      const v = mtxt(this, x + tw / 2, y + 70, value, 58, color, { title: true });
      v.setScale(0.6);
      this.tweens.add({ targets: v, scale: 1, duration: 380, delay: 80 + i * 60, ease: 'Back.easeOut' });
      mtxt(this, x + tw / 2, y + 136, label, 19, M.textDim, { bold: false, wrap: tw - 20 });
    });

    // Verhältnis Siege / Unentschieden / Niederlagen
    const by = 760;
    menuPanel(this, 36, by, W - 72, 170, false, 0.88);
    mtxt(this, W / 2, by + 36, 'Bilanz gegen den Bot', 22, M.text);
    const bx = 76;
    const bw = W - 152;
    const g = this.add.graphics();
    g.fillStyle(0x0a0d26, 1);
    g.fillRoundedRect(bx, by + 72, bw, 30, 15);
    if (played > 0) {
      const parts: [number, number][] = [
        [s.wins, 0x5cc46a],
        [s.draws, 0x8a86b0],
        [s.losses, 0xd9584a],
      ];
      let px = bx;
      for (const [n, c] of parts) {
        const pw = (n / played) * bw;
        if (pw <= 0) continue;
        g.fillStyle(c, 1);
        g.fillRect(px, by + 76, pw, 22);
        px += pw;
      }
    }
    g.lineStyle(2, M.nGold, 0.8);
    g.strokeRoundedRect(bx, by + 72, bw, 30, 15);
    mtxt(
      this,
      W / 2,
      by + 134,
      played > 0 ? `${s.wins} Siege · ${s.draws} Unentschieden · ${s.losses} Niederlagen` : 'Noch keine Matches gegen den Bot gespielt.',
      17,
      M.textDim,
      { bold: false },
    );
    mtxt(this, W / 2, 980, 'Gezählt werden Duell, Doppel-Mana und Zufalls-Deck.\nÜberlebens-Wellen zählen nur für den Rekord.', 16, M.textDim, { bold: false });
  }

  onBack(): void {
    this.go('Menu');
  }
}
