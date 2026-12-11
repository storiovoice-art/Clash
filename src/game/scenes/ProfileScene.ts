// Profil: Avatar, Name, ELO, Arena, Arena-Statistiken und die letzten 20 Matches.
import { arenaName, arenaOf, arenaProgress } from '../../logic/ladder/elo';
import { winRate } from '../../logic/ladder/arenaState';
import { arena } from '../arenaStorage';
import { arenaColor, deltaText, progressBar, progressLabel } from '../arenaUi';
import { arenaIconTexture } from '../arenaArt';
import { M } from '../art';
import { avatarTexture } from '../avatarArt';
import { menuButton, menuPanel, MenuBase, mtxt, ScrollArea } from '../menuUi';
import { H, W } from '../ui';
import { formatCoins } from '../coinUi';
import { progression } from '../progressStorage';

const LIST_TOP = 812;

export class ProfileScene extends MenuBase {
  /** Zurück zum Hauptmenü oder zum Arenenmodus (bleibt über den Avatar-Editor hinweg erhalten) */
  private returnTo = 'Menu';

  constructor() {
    super('Profile');
  }

  create(data?: { returnTo?: string }): void {
    this.initMenu();
    if (data?.returnTo) this.returnTo = data.returnTo;
    const svc = arena();
    const profile = svc.profile();
    if (!profile) {
      // Erste Einrichtung
      this.time.delayedCall(10, () => this.go('AvatarEditor', { setup: true, returnTo: 'Profile' }));
      return;
    }
    const s = svc.progress.stats;
    const n = arenaOf(s.elo);

    // Kopf: Avatar, Name, ELO, Arena
    menuPanel(this, 30, 118, W - 60, 268, true, 0.88);
    this.add.image(140, 228, avatarTexture(this, profile.avatar)).setDisplaySize(170, 170);
    menuButton(this, 140, 346, 170, 52, 'Ändern', () => this.go('AvatarEditor', { returnTo: 'Profile' }), { size: 21 });
    mtxt(this, 250, 160, profile.name, 34, M.goldLight, { origin: [0, 0.5], title: true });
    mtxt(this, 250, 212, `${s.elo} ELO`, 30, M.text, { origin: [0, 0.5] });
    this.add.image(274, 264, arenaIconTexture(this, n)).setDisplaySize(52, 52);
    mtxt(this, 308, 264, `Arena ${n}: ${arenaName(n)}`, 21, M.violetLight, { origin: [0, 0.5], wrap: 360, align: 'left' });
    progressBar(this, 250, 304, 410, 24, arenaProgress(s.elo).ratio, arenaColor(s.elo));
    mtxt(this, 455, 344, progressLabel(s.elo), 17, M.textDim, { bold: false });

    // Statistik-Kacheln
    const rate = winRate(s);
    const tiles: [string, string, string][] = [
      ['Rekord-ELO', String(s.recordElo), M.goldLight],
      ['Höchste Arena', String(s.highestArena), M.goldLight],
      ['Siege', String(s.wins), M.good],
      ['Niederlagen', String(s.losses), M.bad],
      ['Siegesquote', rate === null ? '–' : `${rate} %`, M.text],
      ['Längste Serie', String(s.bestStreak), M.text],
      ['Turniere', String(s.tournamentsPlayed), M.text],
      ['Turniersiege', String(s.tournamentsWon), M.goldLight],
    ];
    const tw = 157;
    const th = 104;
    tiles.forEach(([label, value, color], i) => {
      const x = 30 + (i % 4) * (tw + 10);
      const y = 404 + Math.floor(i / 4) * (th + 10);
      menuPanel(this, x, y, tw, th, false, 0.86);
      mtxt(this, x + tw / 2, y + 42, value, 32, color, { title: true });
      mtxt(this, x + tw / 2, y + 82, label, 16, M.textDim, { bold: false });
    });

    // Trophäen
    menuPanel(this, 30, 642, W - 60, 110, false, 0.86);
    this.add.image(92, 697, 'ui_trophy').setDisplaySize(64, 64);
    const count = svc.trophyCount();
    mtxt(this, 140, 680, `Trophäen: ${count}`, 26, M.goldLight, { origin: [0, 0.5] });
    // Münzen und Kartenlevel
    const prog = progression();
    mtxt(this, 140, 718, `${formatCoins(prog.data.stats.coinsEarned)} Münzen verdient · ${prog.maxLevelCount()} MAX · ${prog.heroCount()} Helden`, 15, M.textDim, { origin: [0, 0.5], bold: false });
    menuButton(this, W - 160, 697, 220, 70, 'Trophäenraum', () => this.go('TrophyRoom', { returnTo: 'Profile' }), { size: 22 });

    // Letzte Matches
    mtxt(this, 48, LIST_TOP - 28, 'Letzte Matches', 22, M.violetLight, { origin: [0, 0.5] });
    const area = new ScrollArea(this, 30, LIST_TOP, W - 60, H - LIST_TOP - 20);
    const hist = svc.progress.history;
    if (!hist.length) area.add(mtxt(this, (W - 60) / 2, 60, 'Noch keine Arena-Matches gespielt.', 19, M.textDim, { bold: false }));
    hist.forEach((h, i) => {
      const y = i * 62;
      const row = menuPanel(this, 0, y + 2, W - 60, 56, false, 0.7);
      const res = h.outcome === 'win' ? 'Sieg' : h.outcome === 'loss' ? 'Niederlage' : 'Remis';
      const resCol = h.outcome === 'win' ? M.good : h.outcome === 'loss' ? M.bad : M.textDim;
      const t1 = mtxt(this, 18, y + 21, `${h.opponent}`, 19, M.text, { origin: [0, 0.5] });
      const t2 = mtxt(this, 18, y + 44, `${h.kind === 'ladder' ? 'Arena-Kampf' : 'Turnier'}${h.label ? ' · ' + h.label : ''} · ${h.oppElo} ELO`, 14, M.textDim, { origin: [0, 0.5], bold: false });
      const t3 = mtxt(this, 470, y + 30, res, 18, resCol);
      const t4 = deltaText(this, W - 60 - 50, y + 30, h.delta, 22);
      area.add([row, t1, t2, t3, t4]);
    });
    area.setContentHeight(hist.length * 62 + 10);
    this.header('Profil');
  }

  onBack(): void {
    this.go(this.returnTo);
  }
}
