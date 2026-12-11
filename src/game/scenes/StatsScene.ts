// Statistiken: Siege, Niederlagen, Siegesquote, Rekord der Überlebens-Wellen, gespielte Matches.
// Zweiter Reiter: Arenenmodus (ELO, Arena, Bilanz, Turniere).
import { winRate } from '../../logic/ladder/arenaState';
import { arenaName, arenaOf, arenaProgress } from '../../logic/ladder/elo';
import { arenaIconTexture } from '../arenaArt';
import { arena } from '../arenaStorage';
import { arenaColor, progressBar, progressLabel } from '../arenaUi';
import { M } from '../art';
import { menuPanel, MenuBase, mtxt, segmented } from '../menuUi';
import { loadSave } from '../storage';
import { formatCoins } from '../coinUi';
import { progression } from '../progressStorage';
import { W } from '../ui';
import Phaser from 'phaser';

export class StatsScene extends MenuBase {
  constructor() {
    super('Stats');
  }

  private tab: 'classic' | 'arena' = 'classic';

  create(): void {
    this.initMenu();
    this.header('Statistiken');
    const groups: Phaser.GameObjects.GameObject[][] = [];
    for (const build of [() => this.classic(), () => this.arenaStats()]) {
      const before = this.children.list.length;
      build();
      groups.push(this.children.list.slice(before));
    }
    const show = (t: 'classic' | 'arena') => {
      this.tab = t;
      groups[0].forEach((o) => (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(t === 'classic'));
      groups[1].forEach((o) => (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(t === 'arena'));
    };
    segmented(this, W / 2, 140, W - 120, [
      { value: 'classic', label: 'Klassisch' },
      { value: 'arena', label: 'Arenenmodus' },
    ], this.tab, show);
    show(this.tab);
  }

  /** Arena-Statistik (wie im Profil). */
  private arenaStats(): void {
    const s = arena().progress.stats;
    const n = arenaOf(s.elo);
    menuPanel(this, 36, 190, W - 72, 190, true, 0.88);
    this.add.image(120, 285, arenaIconTexture(this, n)).setDisplaySize(110, 110);
    mtxt(this, 200, 240, `Arena ${n}: ${arenaName(n)}`, 24, M.goldLight, { origin: [0, 0.5], wrap: W - 260, align: 'left' });
    mtxt(this, 200, 284, `${s.elo} ELO`, 28, M.text, { origin: [0, 0.5] });
    progressBar(this, 200, 312, W - 260, 22, arenaProgress(s.elo).ratio, arenaColor(s.elo));
    mtxt(this, 200 + (W - 260) / 2, 352, progressLabel(s.elo), 16, M.textDim, { bold: false });
    const rate = winRate(s);
    const tiles: [string, string, string][] = [
      ['Siege', String(s.wins), M.good],
      ['Niederlagen', String(s.losses), M.bad],
      ['Siegesquote', rate === null ? '–' : `${rate} %`, M.goldLight],
      ['Längste Siegesserie', String(s.bestStreak), M.text],
      ['Rekord-ELO', String(s.recordElo), M.goldLight],
      ['Höchste Arena', String(s.highestArena), M.goldLight],
      ['Turniere gespielt', String(s.tournamentsPlayed), M.text],
      ['Turniere gewonnen', String(s.tournamentsWon), M.goldLight],
    ];
    const tw = 315;
    const th = 140;
    tiles.forEach(([label, value, color], i) => {
      const x = 36 + (i % 2) * (tw + 18);
      const y = 400 + Math.floor(i / 2) * (th + 16);
      menuPanel(this, x, y, tw, th, false, 0.88);
      mtxt(this, x + tw / 2, y + 58, value, 48, color, { title: true });
      mtxt(this, x + tw / 2, y + 112, label, 18, M.textDim, { bold: false, wrap: tw - 20 });
    });
    mtxt(this, W / 2, 1050, `Trophäen: ${arena().trophyCount()} · Arena-Matches zählen nicht in die klassische Statistik.`, 16, M.textDim, { bold: false, wrap: W - 80 });
  }

  /** Bisherige Statistik (Duell, Doppel-Mana, Zufalls-Deck, Überleben). */
  private classic(): void {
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
      const y = 200 + row * (th + 18);
      menuPanel(this, x, y, tw, th, i >= 4, 0.88);
      const v = mtxt(this, x + tw / 2, y + 70, value, 58, color, { title: true });
      v.setScale(0.6);
      this.tweens.add({ targets: v, scale: 1, duration: 380, delay: 80 + i * 60, ease: 'Back.easeOut' });
      mtxt(this, x + tw / 2, y + 136, label, 19, M.textDim, { bold: false, wrap: tw - 20 });
    });

    // Verhältnis Siege / Unentschieden / Niederlagen
    const by = 810;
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
    // Münzen und Kartenlevel (gilt für alle Modi)
    const prog = progression();
    const cy = 1000;
    menuPanel(this, 36, cy, W - 72, 140, false, 0.88);
    const cols: [string, string, string][] = [
      ['Münzen verdient', formatCoins(prog.data.stats.coinsEarned), M.goldLight],
      ['Karten auf MAX', String(prog.maxLevelCount()), M.text],
      ['Helden', String(prog.heroCount()), M.goldLight],
    ];
    const cw = (W - 72) / 3;
    cols.forEach(([label, value, color], i) => {
      const x = 36 + cw * i + cw / 2;
      mtxt(this, x, cy + 56, value, 40, color, { title: true });
      mtxt(this, x, cy + 108, label, 17, M.textDim, { bold: false });
    });
    mtxt(this, W / 2, 1190, 'Gezählt werden Duell, Doppel-Mana und Zufalls-Deck.\nÜberlebens-Wellen zählen nur für den Rekord.', 16, M.textDim, { bold: false });
  }

  onBack(): void {
    this.go('Menu');
  }
}
