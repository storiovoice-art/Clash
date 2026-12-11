// Ergebnis eines Arena-Kampfs bzw. Zwischenbildschirm nach jeder Turnier-Map.
import { arenaChangeText, arenaOf, arenaProgress } from '../../logic/ladder/elo';
import type { Outcome, RatedResult } from '../../logic/ladder/arenaState';
import { seriesScore, type SeriesState } from '../../logic/ladder/series';
import { arenaColor, countUp, progressBar, progressLabel, seriesRow } from '../arenaUi';
import { arenaIconTexture } from '../arenaArt';
import { tournamentMatch, mapLabel, type ArenaMatchCtx } from '../arenaFlow';
import { M } from '../art';
import { avatarTexture, emblemTexture } from '../avatarArt';
import { menuButton, menuPanel, MenuBase, mtxt } from '../menuUi';
import { keepScreenOn } from '../native';
import { W } from '../ui';

import { rewardBlock } from '../coinUi';
import type { Reward } from '../../logic/progress/rewards';

export interface ArenaResultData {
  ctx: ArenaMatchCtx;
  outcome: Outcome;
  /** ELO-Wertung (Ladder-Match oder entschiedene Serie), sonst null */
  rated: RatedResult | null;
  /** Serie entschieden (Bo1 immer) */
  decided: boolean;
  seriesWon: boolean;
  champion: boolean;
  eliminated: boolean;
  /** Serienstand nach der Map (nur Turnier) */
  series?: SeriesState;
  /** Münz-Belohnung dieses Matches */
  reward?: Reward;
}

export class ArenaResultScene extends MenuBase {
  protected keepMusic = true;
  private res!: ArenaResultData;

  constructor() {
    super('ArenaResult');
  }

  create(data: ArenaResultData): void {
    this.initMenu();
    keepScreenOn(false);
    this.res = data;
    const { ctx, outcome } = data;
    const title = outcome === 'win' ? 'Sieg!' : outcome === 'loss' ? 'Niederlage' : 'Unentschieden';
    const color = outcome === 'win' ? M.good : outcome === 'loss' ? M.bad : M.text;
    const head = mtxt(this, W / 2, 130, title, 72, color, { title: true }).setScale(0.7);
    this.tweens.add({ targets: head, scale: 1, duration: 420, ease: 'Back.easeOut' });
    const where = ctx.tournament ? `${ctx.tournament.name} · ${ctx.tournament.roundName}` : `Arena-Kampf · Bo1`;
    mtxt(this, W / 2, 196, where, 22, M.violetLight, { wrap: W - 80 });

    // Gegenüberstellung
    menuPanel(this, 40, 236, W - 80, 200, false, 0.88);
    this.add.image(130, 310, avatarTexture(this, ctx.player.avatar)).setDisplaySize(110, 110);
    mtxt(this, 130, 386, ctx.player.name, 20, M.text);
    mtxt(this, 130, 412, `${ctx.player.elo} ELO`, 15, M.textDim, { bold: false });
    this.add.image(W - 130, 310, avatarTexture(this, ctx.opponent.avatar)).setDisplaySize(110, 110);
    if (ctx.opponent.emblem) this.add.image(W - 88, 352, emblemTexture(this, ctx.opponent.emblem)).setDisplaySize(40, 40);
    mtxt(this, W - 130, 386, ctx.opponent.name, 20, M.text);
    mtxt(this, W - 130, 412, `${ctx.opponent.elo} ELO`, 15, M.textDim, { bold: false });

    const series = data.series ?? ctx.series;
    if (ctx.kind === 'tournament') {
      const [a, b] = seriesScore(series);
      const mine = ctx.playerSide === 0 ? a : b;
      const theirs = ctx.playerSide === 0 ? b : a;
      mtxt(this, W / 2, 318, `${mine} : ${theirs}`, 46, M.goldLight, { title: true });
      mtxt(this, W / 2, 368, `Bo${series.bestOf}`, 17, M.textDim, { bold: false });
    } else {
      mtxt(this, W / 2, 318, 'VS', 40, M.goldLight, { title: true });
    }

    let y = 476;
    if (ctx.kind === 'tournament') {
      mtxt(this, W / 2, y, `Map ${ctx.series.winners.length + 1}: ${mapLabel(ctx.map)}`, 22, M.text);
      seriesRow(this, W / 2, y + 66, series, ctx.playerSide, 64, { labels: true });
      y += 160;
      if (outcome === 'draw') {
        mtxt(this, W / 2, y, 'Unentschieden – die Map wird wiederholt.', 21, M.textDim, { bold: false });
        y += 50;
      } else if (!data.decided) {
        const next = series.maps[series.winners.length];
        this.add.image(W / 2 - 150, y, arenaIconTexture(this, next)).setDisplaySize(52, 52);
        mtxt(this, W / 2 - 112, y, `Nächste Map: ${mapLabel(next)}`, 22, M.violetLight, { origin: [0, 0.5] });
        y += 60;
      } else {
        const msg = data.champion ? 'Turniersieg!' : data.seriesWon ? 'Serie gewonnen – nächste Runde!' : `Ausgeschieden im ${ctx.tournament!.roundName}`;
        mtxt(this, W / 2, y, msg, 28, data.seriesWon ? M.goldLight : M.bad, { title: true });
        y += 60;
      }
    }

    if (data.rated) {
      this.showElo(data.rated, y);
      y += 300;
    }
    // Münzen: Arena-Sieg bzw. Serienbonus und Turnierbonus in eigenen Zeilen
    if (data.reward && data.reward.total > 0) rewardBlock(this, W / 2, y + 40, data.reward, null, 44);
    else if (outcome === 'loss') mtxt(this, W / 2, y + 36, 'Münzen gibt es nur für Siege.', 18, M.textDim, { bold: false });
    else if (ctx.kind === 'tournament' && outcome === 'win' && !data.decided) mtxt(this, W / 2, y + 36, 'Münzen gibt es für die gewonnene Serie.', 18, M.textDim, { bold: false });

    const label = ctx.kind === 'ladder' ? 'Weiter' : outcome === 'draw' ? 'Map wiederholen' : data.decided ? 'Weiter' : 'Nächste Map';
    menuButton(this, W / 2, 1150, 420, 96, label, () => this.next(), { style: 'primary', size: 32 });
  }

  /** ELO-Änderung mit Hochzählen, neuer ELO, Fortschrittsbalken und Arena-Meldung. */
  private showElo(r: RatedResult, y: number): void {
    menuPanel(this, 70, y, W - 140, 300, r.change !== null, 0.9);
    const d = mtxt(this, W / 2, y + 62, '', 60, r.delta > 0 ? M.good : r.delta < 0 ? M.bad : M.textDim, { title: true });
    countUp(this, d, 0, r.delta, (v) => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : '±0'), 900, 250);
    const e = mtxt(this, W / 2, y + 128, '', 30, M.text);
    countUp(this, e, r.before, r.after, (v) => `${v} ELO`, 900, 250);
    const n = arenaOf(r.after);
    this.add.image(118, y + 192, arenaIconTexture(this, n)).setDisplaySize(52, 52);
    const draw = progressBar(this, 158, y + 180, W - 300, 26, arenaProgress(r.before).ratio, arenaColor(r.after));
    const o = { v: r.before };
    this.tweens.add({ targets: o, v: r.after, duration: 900, delay: 250, ease: 'Cubic.easeOut', onUpdate: () => draw(arenaProgress(o.v).ratio) });
    mtxt(this, W / 2 + 20, y + 226, progressLabel(r.after), 17, M.textDim, { bold: false });
    if (r.change) {
      const msg = mtxt(this, W / 2, y + 268, arenaChangeText(r.change), 24, r.change.kind === 'up' ? M.goldLight : M.bad, { wrap: W - 180 }).setAlpha(0);
      this.tweens.add({ targets: msg, alpha: 1, delay: 1200, duration: 300 });
    }
  }

  private next(): void {
    const { ctx, outcome, decided } = this.res;
    if (ctx.kind === 'ladder') return this.go('Arena');
    if (outcome === 'draw' || !decided) {
      const m = tournamentMatch();
      if (m) return this.go('Battle', { mode: 'duel', difficulty: 'medium', arena: m });
    }
    this.go('Tournament');
  }

  onBack(): void {
    this.next();
  }
}
