// Turnier: Vorschau (Teilnehmen / Neu würfeln), Bracket vor jeder Runde, Ausscheiden und Siegerehrung.
import { getArenaConfig, hexColor } from '../../logic/ladder/arenaConfig';
import { opponentOf, playerIndex, playerSeries, playerSide, playerScoreText, prestigeDef, roundBestOf, roundName, vetoPending, type Tournament } from '../../logic/ladder/tournament';
import { arena } from '../arenaStorage';
import { seriesRow } from '../arenaUi';
import { tournamentMatch } from '../arenaFlow';
import { arenaName } from '../../logic/ladder/elo';
import { M } from '../art';
import { mapPreviewTexture } from '../mapArt';
import { avatarTexture, emblemTexture } from '../avatarArt';
import { drawBracket } from '../bracketView';
import { confirmDialog, menuButton, menuPanel, MenuBase, mtxt } from '../menuUi';
import { trophyTexture } from '../trophyArt';
import { W } from '../ui';

export function prestigeLabel(p: number): string {
  const d = getArenaConfig().tournament.prestige[p - 1];
  return `${d.type} · ${d.tier}`;
}

export function formatsText(t: Tournament): string {
  return [0, 1, 2].map((r) => `${roundName(r)} Bo${roundBestOf(t.prestige, r)}`).join(' · ');
}

export class TournamentScene extends MenuBase {
  constructor() {
    super('Tournament');
  }

  create(): void {
    this.initMenu();
    const svc = arena();
    if (!svc.profile()) {
      this.time.delayedCall(10, () => this.go('AvatarEditor', { setup: true, returnTo: 'Tournament' }));
      return;
    }
    const t = svc.tournament() ?? svc.newTournament();
    if (t.status === 'preview') this.preview(t);
    else if (t.status === 'active') this.bracket(t);
    else this.finished(t);
  }

  // ---------------------------------------------------------------- Vorschau

  private preview(t: Tournament): void {
    const svc = arena();
    this.header('Turnier');
    const col = prestigeDef(t.prestige).color;
    menuPanel(this, 30, 116, W - 60, 230, true, 0.9);
    this.add.image(118, 230, trophyTexture(this, t.prestige, t.name)).setDisplaySize(120, 165);
    mtxt(this, 200, 168, t.name, 30, M.goldLight, { origin: [0, 0.5], title: true, wrap: W - 260, align: 'left' });
    mtxt(this, 200, 232, prestigeLabel(t.prestige), 22, col, { origin: [0, 0.5] });
    mtxt(this, 200, 292, formatsText(t), 16, M.textDim, { origin: [0, 0.5], bold: false, wrap: W - 260, align: 'left' });

    mtxt(this, 48, 382, 'Teilnehmer', 22, M.violetLight, { origin: [0, 0.5] });
    const cw = (W - 70) / 2;
    const ch = 118;
    t.participants.forEach((p, i) => {
      const x = 30 + (i % 2) * (cw + 10);
      const y = 404 + Math.floor(i / 2) * (ch + 10);
      menuPanel(this, x, y, cw, ch, p.isPlayer, 0.86);
      this.add.image(x + 58, y + ch / 2, avatarTexture(this, p.avatar)).setDisplaySize(90, 90);
      if (p.emblem) this.add.image(x + 92, y + ch / 2 + 32, emblemTexture(this, p.emblem)).setDisplaySize(32, 32);
      mtxt(this, x + 112, y + 44, p.name, 18, p.isPlayer ? M.goldLight : M.text, { origin: [0, 0.5], wrap: cw - 120, align: 'left' });
      mtxt(this, x + 112, y + 80, `${p.isPlayer ? svc.progress.stats.elo : p.elo} ELO`, 17, M.textDim, { origin: [0, 0.5], bold: false });
    });

    // Fester Map-Pool des Turniers (Grundlage für das Map-Veto vor jeder Serie)
    mtxt(this, 48, 944, `Map-Pool (${t.mapPool.length} Maps)`, 22, M.violetLight, { origin: [0, 0.5] });
    const step = (W - 60) / t.mapPool.length;
    t.mapPool.forEach((n, i) => {
      const x = 30 + step * (i + 0.5);
      const img = this.add.image(x, 1004, mapPreviewTexture(this, n, 96));
      img.setScale(Math.min((step - 26) / img.width, 76 / img.height));
      // Mehrteilige Namen zeilenweise, zu breite Namen verkleinert
      const words = arenaName(n).split(' ');
      const label = words.length > 1 ? `${words.slice(0, -1).join(' ')}\n${words[words.length - 1]}` : words[0];
      const lt = mtxt(this, x, 1052, label, 13, M.textDim, { bold: false, origin: [0.5, 0] });
      if (lt.width > step - 4) lt.setScale((step - 4) / lt.width);
    });

    menuButton(this, W / 2 - 150, 1170, 270, 92, 'Neu würfeln', () => {
      svc.newTournament();
      this.scene.restart();
    }, { icon: 'ui_dice', size: 24 });
    menuButton(this, W / 2 + 150, 1170, 270, 92, 'Teilnehmen', () => {
      svc.joinTournament();
      this.scene.restart();
    }, { style: 'primary', size: 28 });
  }

  // ---------------------------------------------------------------- Bracket vor jeder Runde

  private bracket(t: Tournament): void {
    const svc = arena();
    this.header('Turnier');
    const col = prestigeDef(t.prestige).color;
    mtxt(this, W / 2, 128, t.name, 26, M.goldLight, { title: true, wrap: W - 80 });
    mtxt(this, W / 2, 164, `${prestigeLabel(t.prestige)} · ${roundName(t.round)}`, 18, col);
    const s = playerSeries(t)!;
    const opp = opponentOf(t, s);
    const me = playerIndex(t);
    menuPanel(this, 14, 190, W - 28, 560, false, 0.6);
    drawBracket(this, 24, 196, W - 48, 548, t, { player: me, next: s.a === me ? s.b : s.a, mapsOnTap: true });

    // Nächstes Match: Gegner, Stand, Maps der Serie
    menuPanel(this, 30, 770, W - 60, 300, true, 0.9);
    mtxt(this, W / 2, 800, s.winners.length ? `${roundName(t.round)} · Stand ${playerScoreText(t, s)}` : `${roundName(t.round)} · Bo${s.bestOf}`, 21, M.violetLight);
    this.add.image(110, 880, avatarTexture(this, opp.avatar)).setDisplaySize(100, 100);
    if (opp.emblem) this.add.image(146, 916, emblemTexture(this, opp.emblem)).setDisplaySize(38, 38);
    mtxt(this, 180, 862, opp.name, 24, M.text, { origin: [0, 0.5] });
    mtxt(this, 180, 898, `${opp.elo} ELO · nächster Gegner`, 17, M.textDim, { origin: [0, 0.5], bold: false });
    if (vetoPending(s)) {
      mtxt(this, W / 2, 952, 'Maps dieser Serie', 17, M.textDim, { bold: false });
      mtxt(this, W / 2, 1000, s.veto!.moves.length ? 'Map-Veto läuft – setze es fort.' : 'Die Maps werden im Map-Veto bestimmt.', 20, M.violetLight, { wrap: W - 120 });
    } else {
      mtxt(this, W / 2, 952, 'Maps dieser Serie', 17, M.textDim, { bold: false });
      seriesRow(this, W / 2, 1000, s, playerSide(t, s), 50, { labels: true });
    }

    const veto = vetoPending(s);
    const playLabel = veto ? (s.veto!.moves.length ? 'Veto fortsetzen' : 'Zum Map-Veto') : s.winners.length ? 'Weiterspielen' : 'Spielen';
    menuButton(this, W / 2 + 120, 1172, 360, 92, playLabel, () => {
      if (vetoPending(s)) return this.go('MapVeto');
      const m = tournamentMatch();
      if (m) this.go('Battle', { mode: 'duel', difficulty: 'medium', arena: m });
    }, { style: 'primary', size: 30 });
    menuButton(this, 150, 1172, 230, 80, 'Verlassen', () => {
      confirmDialog(this, 'Turnier verlassen?', 'Das zählt als Ausscheiden. Eine angefangene Serie wird als verloren gewertet.', 'Verlassen', () => {
        svc.leaveTournament();
        this.go('Arena');
      });
    }, { style: 'danger', size: 22 });
  }

  // ---------------------------------------------------------------- Ende

  private finished(t: Tournament): void {
    const svc = arena();
    this.header('Turnier');
    const me = playerIndex(t);
    if (t.status === 'champion') return this.ceremony(t);
    mtxt(this, W / 2, 140, `Ausgeschieden im ${roundName(t.eliminatedIn ?? 0)}`, 32, M.bad, { title: true, wrap: W - 80 });
    mtxt(this, W / 2, 182, t.name, 20, M.textDim);
    menuPanel(this, 14, 214, W - 28, 600, false, 0.6);
    drawBracket(this, 24, 220, W - 48, 588, t, { player: me, mapsOnTap: true });
    menuButton(this, W / 2, 1170, 420, 96, 'Neues Turnier', () => {
      svc.clearTournament();
      svc.newTournament();
      this.scene.restart();
    }, { style: 'primary', size: 30 });
  }

  /** Siegerehrung: Trophäe erscheint mit Strahlen und Funken. */
  private ceremony(t: Tournament): void {
    const svc = arena();
    const col = hexColor(prestigeDef(t.prestige).color);
    const rays = this.add.graphics().setPosition(W / 2, 470);
    rays.fillStyle(col, 0.16);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      rays.fillTriangle(0, 0, Math.cos(a - 0.12) * 420, Math.sin(a - 0.12) * 420, Math.cos(a + 0.12) * 420, Math.sin(a + 0.12) * 420);
    }
    rays.setScale(0).setAlpha(0);
    this.tweens.add({ targets: rays, scale: 1, alpha: 1, duration: 700, delay: 200, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: rays, angle: 360, duration: 24000, repeat: -1 });
    const trophy = this.add.image(W / 2, 470, trophyTexture(this, t.prestige, t.name)).setDisplaySize(240, 330);
    const sx = trophy.scaleX;
    trophy.setScale(0).setAngle(-12);
    this.tweens.add({ targets: trophy, scaleX: sx, scaleY: sx, angle: 0, duration: 900, delay: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: trophy, y: 456, duration: 1600, delay: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // Funken
    for (let i = 0; i < 26; i++) {
      const p = this.add.rectangle(W / 2, 470, 8, 8, i % 2 ? col : 0xffd877).setAngle(i * 30).setAlpha(0);
      const a = Math.random() * Math.PI * 2;
      const d = 160 + Math.random() * 220;
      this.tweens.add({
        targets: p,
        x: W / 2 + Math.cos(a) * d,
        y: 470 + Math.sin(a) * d,
        angle: 360,
        alpha: { from: 1, to: 0 },
        duration: 1300,
        delay: 500 + Math.random() * 300,
        ease: 'Cubic.easeOut',
      });
    }
    const head = mtxt(this, W / 2, 160, 'Turniersieg!', 64, M.goldLight, { title: true }).setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: head, scale: 1, alpha: 1, duration: 500, delay: 900, ease: 'Back.easeOut' });
    mtxt(this, W / 2, 230, t.name, 26, M.text, { wrap: W - 80 });
    const sub = mtxt(this, W / 2, 720, `${prestigeLabel(t.prestige)} – Trophäe erhalten`, 24, prestigeDef(t.prestige).color).setAlpha(0);
    this.tweens.add({ targets: sub, alpha: 1, duration: 400, delay: 1300 });
    menuButton(this, W / 2, 1000, 420, 88, 'Trophäenraum', () => this.go('TrophyRoom', { returnTo: 'Tournament' }), { icon: 'ui_trophy', size: 28 });
    menuButton(this, W / 2, 1120, 420, 96, 'Neues Turnier', () => {
      svc.clearTournament();
      svc.newTournament();
      this.scene.restart();
    }, { style: 'primary', size: 30 });
  }

  onBack(): void {
    this.go('Arena');
  }
}
