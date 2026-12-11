// Map-Veto vor einer Turnierserie: Münzwurf, abwechselndes Sperren und Wählen, Decider-Map, Übersicht.
// Der Zustand liegt im Turnier und wird nach jedem Zug gespeichert (Fortsetzen nach App-Neustart).
import Phaser from 'phaser';
import { getArenaConfig } from '../../logic/ladder/arenaConfig';
import { arenaName } from '../../logic/ladder/elo';
import { opponentOf, playerSeries, playerSide, roundName, type BracketSeries, type Tournament } from '../../logic/ladder/tournament';
import {
  botMove,
  deciderMap,
  isVetoComplete,
  moveRng,
  nextStep,
  playOrder,
  randomMove,
  remainingMaps,
  vetoSteps,
  type VetoMove,
  type VetoState,
} from '../../logic/maps/veto';
import type { Team } from '../../logic/types';
import { tournamentMatch } from '../arenaFlow';
import { arena } from '../arenaStorage';
import { M } from '../art';
import { mapPreviewTexture } from '../mapArt';
import { mapPrefs } from '../mapStorage';
import { mapTile, type MapTile } from '../mapUi';
import { flash, menuButton, menuPanel, MenuBase, mtxt, pressable, type MenuButton } from '../menuUi';
import { W } from '../ui';

const GRID_TOP = 268;
const TILE_H = 146;
const GAP = 10;

export class MapVetoScene extends MenuBase {
  private t!: Tournament;
  private s!: BracketSeries;
  private v!: VetoState;
  private me: Team = 0;
  private oppName = '';
  private tiles = new Map<number, MapTile>();
  private selected: number | null = null;
  private status!: Phaser.GameObjects.Text;
  private sub!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private timerBar!: Phaser.GameObjects.Graphics;
  private confirm!: MenuButton;
  private order!: Phaser.GameObjects.Container;
  private deadline = 0;
  private busy = false;
  private turnEvent: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super('MapVeto');
  }

  create(): void {
    this.initMenu();
    const svc = arena();
    const t = svc.tournament();
    const s = t ? playerSeries(t) : null;
    this.tiles.clear();
    this.selected = null;
    this.busy = false;
    this.turnEvent = null;
    this.deadline = 0;
    if (!t || !s || !s.veto) {
      this.time.delayedCall(10, () => this.go('Tournament'));
      return;
    }
    this.t = t;
    this.s = s;
    this.v = s.veto;
    this.me = playerSide(t, s);
    this.oppName = opponentOf(t, s).name;

    this.header('Map-Veto');
    mtxt(this, W / 2, 120, t.name, 22, M.goldLight, { title: true, wrap: W - 80 });
    mtxt(this, W / 2, 152, `${roundName(t.round)} · Bo${s.bestOf} · gegen ${this.oppName}`, 18, M.violetLight, { wrap: W - 60 });
    menuPanel(this, 30, 172, W - 60, 84, true, 0.9);
    this.status = mtxt(this, 56, 200, '', 24, M.goldLight, { origin: [0, 0.5] });
    this.sub = mtxt(this, 56, 232, '', 16, M.textDim, { origin: [0, 0.5], bold: false });
    this.timerText = mtxt(this, W - 56, 200, '', 24, M.text, { origin: [1, 0.5] });
    this.timerBar = this.add.graphics();

    const cols = 2;
    const w = (W - 40 - GAP) / cols;
    this.v.pool.forEach((n, i) => {
      const cx = 20 + w / 2 + (i % cols) * (w + GAP);
      const cy = GRID_TOP + TILE_H / 2 + Math.floor(i / cols) * (TILE_H + GAP);
      const tile = mapTile(this, cx, cy, w, TILE_H, n, mapPrefs().stat(n));
      this.tiles.set(n, tile);
      pressable(this, tile.cont, w, TILE_H, () => this.select(n), () => this.canChoose(n));
    });
    // Platz neben der letzten Kachel (7 Maps): Reihenfolge der Serie
    this.order = this.add.container(0, 0);

    this.confirm = menuButton(this, W / 2 + 120, 1172, 360, 92, 'Sperren', () => this.confirmMove(), { style: 'primary', size: 30 });
    menuButton(this, 150, 1172, 230, 80, 'Später', () => this.onBack(), { size: 22 });
    this.render();

    if (this.v.moves.length === 0) this.coin();
    else this.startTurn();
  }

  update(): void {
    if (!this.deadline || !this.timerText) return;
    const total = getArenaConfig().mapVeto.turnSeconds;
    const left = Math.max(0, (this.deadline - this.game.loop.time) / 1000);
    this.timerText.setText(`${Math.ceil(left)} s`).setColor(left <= 5 ? M.bad : M.text);
    this.timerBar.clear();
    this.timerBar.fillStyle(0x0a0d26, 0.8).fillRoundedRect(56, 248, W - 112, 6, 3);
    this.timerBar.fillStyle(left <= 5 ? 0xd9504a : 0xe8c060, 1).fillRoundedRect(56, 248, (W - 112) * (left / total), 6, 3);
    if (left <= 0 && !this.busy) this.timeout();
  }

  // ---------------------------------------------------------------- Ablauf

  /** Animierter Münzwurf: entscheidet, wer beginnt (Ergebnis steht per Seed fest). */
  private coin(): void {
    this.busy = true;
    const cfg = getArenaConfig().mapVeto;
    const shade = this.add.rectangle(W / 2, 640, W, 1280, 0x02030a, 0.6).setDepth(50).setInteractive();
    const c = this.add.container(W / 2, 620).setDepth(51);
    const g = this.add.graphics();
    g.fillStyle(0x8a6418, 1).fillCircle(0, 6, 96);
    g.fillStyle(0xe8c060, 1).fillCircle(0, 0, 96);
    g.lineStyle(6, 0xb8892a, 1).strokeCircle(0, 0, 78);
    const face = mtxt(this, 0, 0, 'Du', 40, '#5a3d0c', { title: true, shadow: false });
    c.add([g, face]);
    const caption = mtxt(this, W / 2, 780, 'Münzwurf: Wer beginnt?', 26, M.goldLight).setDepth(51);
    const flips = 9 + (this.v.first === this.me ? 0 : 1);
    const per = (cfg.coinSeconds * 1000) / flips;
    let n = 0;
    const flip = () => {
      this.tweens.add({
        targets: c,
        scaleY: 0,
        y: 620 - Math.sin((n / flips) * Math.PI) * 120,
        duration: per / 2,
        yoyo: true,
        onYoyo: () => face.setText(n % 2 === 0 ? 'Geg.' : 'Du'),
        onComplete: () => {
          n++;
          if (n < flips) flip();
          else {
            const iStart = this.v.first === this.me;
            face.setText(iStart ? 'Du' : 'Geg.');
            caption.setText(iStart ? 'Du beginnst!' : `${this.oppName} beginnt!`);
            this.tweens.add({ targets: c, scale: 1.15, duration: 180, yoyo: true });
            this.time.delayedCall(1100, () => {
              this.tweens.add({ targets: [c, caption, shade], alpha: 0, duration: 250, onComplete: () => [c, caption, shade].forEach((o) => o.destroy()) });
              this.busy = false;
              this.startTurn();
            });
          }
        },
      });
    };
    flip();
  }

  private startTurn(): void {
    this.turnEvent?.remove();
    this.turnEvent = null;
    this.deadline = 0;
    this.selected = null;
    this.render();
    const step = nextStep(this.v);
    if (!step) return this.summary();
    if (step.team === this.me) {
      if (mapPrefs().vetoTimer) this.deadline = this.game.loop.time + getArenaConfig().mapVeto.turnSeconds * 1000;
      return;
    }
    // Bot: Bedenkzeit (aus dem Veto-Seed), dann kurze Hervorhebung und Zug
    const [lo, hi] = getArenaConfig().mapVeto.botDelay;
    const delay = moveRng(this.v, 'pause').range(lo, hi) * 1000;
    const opp = opponentOf(this.t, this.s);
    this.busy = true;
    this.turnEvent = this.time.delayedCall(delay, () => {
      const map = botMove(this.v, { key: `${this.t.id}/${opp.id}`, elo: opp.elo }, mapPrefs().allStats());
      this.highlight(map, () => this.commit(map, step.team, false));
    });
  }

  private canChoose(n: number): boolean {
    if (this.busy || this.leaving) return false;
    const step = nextStep(this.v);
    return !!step && step.team === this.me && remainingMaps(this.v).includes(n);
  }

  private select(n: number): void {
    if (!this.canChoose(n)) return;
    this.selected = n;
    this.render();
  }

  private confirmMove(): void {
    const step = nextStep(this.v);
    if (this.selected === null || !step || step.team !== this.me || this.busy) return;
    this.commit(this.selected, this.me, false);
  }

  private timeout(): void {
    const step = nextStep(this.v);
    if (!step || step.team !== this.me) return;
    const map = randomMove(this.v);
    flash(this, W / 2, 1080, 'Zeit abgelaufen – zufällig gewählt', M.bad);
    this.highlight(map, () => this.commit(map, this.me, true));
  }

  /** Kurzes Aufleuchten der gewählten Map (Bot-Zug oder Zeitlimit). */
  private highlight(map: number, done: () => void): void {
    this.busy = true;
    this.deadline = 0;
    const tile = this.tiles.get(map);
    if (!tile) return done();
    tile.setSelected(true);
    this.tweens.add({ targets: tile.cont, scale: 1.06, duration: 160, yoyo: true, repeat: 1, onComplete: done });
  }

  private commit(map: number, team: Team, auto: boolean): void {
    if (this.leaving) return;
    arena().vetoMove(map, team, auto);
    this.busy = false;
    const tile = this.tiles.get(map);
    if (tile) this.tweens.add({ targets: tile.cont, scale: { from: 0.92, to: 1 }, duration: 220, ease: 'Back.easeOut' });
    this.startTurn();
  }

  // ---------------------------------------------------------------- Darstellung

  private who(team: Team): string {
    return team === this.me ? 'dir' : this.oppName;
  }

  private render(): void {
    const step = nextStep(this.v);
    const done = isVetoComplete(this.v);
    if (done) {
      this.status.setText('Veto beendet');
      this.sub.setText('Die Reihenfolge der Maps steht fest.');
    } else if (step) {
      const mine = step.team === this.me;
      const verb = step.action === 'ban' ? (mine ? 'sperrst' : 'sperrt') : mine ? 'wählst' : 'wählt';
      this.status.setText(mine ? `Du ${verb} eine Map` : `Gegner ${verb} …`).setColor(mine ? M.goldLight : M.violetLight);
      const total = vetoSteps(this.v.bestOf).length;
      const sideTxt = (step.team === this.v.first ? 'Seite A' : 'Seite B') + (mine ? ' (du)' : ` (${this.oppName})`);
      this.sub.setText(`Zug ${step.index + 1} von ${total} · ${sideTxt}`);
    }
    if (!this.deadline) {
      this.timerText.setText('');
      this.timerBar.clear();
    }

    const decider = deciderMap(this.v);
    const picks = this.v.moves.filter((m) => m.action === 'pick');
    for (const [n, tile] of this.tiles) {
      tile.marks.removeAll(true);
      const mv = this.v.moves.find((m) => m.map === n);
      const w = (W - 40 - GAP) / 2;
      const h = TILE_H;
      tile.setSelected(this.selected === n || n === decider || mv?.action === 'pick');
      tile.cont.setAlpha(mv?.action === 'ban' ? 0.62 : 1);
      const tx = -w / 2 + Math.min(Math.round(h * 0.52), 92) + 24;
      if (mv?.action === 'ban') this.banMark(tile, w, h, tx, mv);
      else if (mv?.action === 'pick') this.pickMark(tile, w, h, tx, picks.indexOf(mv) + 1, `gewählt von ${this.who(mv.team)}`, M.goldLight);
      else if (n === decider) this.pickMark(tile, w, h, tx, this.s.bestOf, 'Decider-Map', M.violetLight);
      else if (this.selected === n) tile.marks.add(mtxt(this, tx, 6, step?.action === 'ban' ? 'Zum Sperren bestätigen' : 'Zum Wählen bestätigen', 15, M.good, { origin: [0, 0.5] }));
    }

    const mine = !!step && step.team === this.me && !this.busy;
    this.confirm.setLabel(step?.action === 'pick' ? 'Wählen' : 'Sperren');
    this.confirm.setEnabled(mine && this.selected !== null);
    this.confirm.setVisible(!done);
    this.renderOrder();
  }

  private banMark(tile: MapTile, w: number, h: number, tx: number, mv: VetoMove): void {
    const pw = Math.min(Math.round(h * 0.52), 92);
    const cx = -w / 2 + 12 + pw / 2;
    const g = this.add.graphics();
    g.lineStyle(9, 0x2a0606, 0.9);
    g.lineBetween(cx - pw * 0.42, -h * 0.36, cx + pw * 0.42, h * 0.36);
    g.lineBetween(cx + pw * 0.42, -h * 0.36, cx - pw * 0.42, h * 0.36);
    g.lineStyle(6, 0xe04848, 1);
    g.lineBetween(cx - pw * 0.42, -h * 0.36, cx + pw * 0.42, h * 0.36);
    g.lineBetween(cx + pw * 0.42, -h * 0.36, cx - pw * 0.42, h * 0.36);
    tile.marks.add(g);
    tile.marks.add(mtxt(this, tx, 6, `Gesperrt von ${this.who(mv.team)}${mv.auto ? ' (Zeit)' : ''}`, 15, M.bad, { origin: [0, 0.5] }));
  }

  private pickMark(tile: MapTile, w: number, h: number, tx: number, no: number, label: string, color: string): void {
    const g = this.add.graphics();
    // Nummer oben links auf dem Vorschaubild
    const bx = -w / 2 + 22;
    const by = -h / 2 + 22;
    g.fillStyle(color === M.goldLight ? 0xb8892a : 0x6a4ab8, 1).fillCircle(bx, by, 20);
    g.lineStyle(3, 0xfff1c0, 0.9).strokeCircle(bx, by, 20);
    tile.marks.add(g);
    tile.marks.add(mtxt(this, bx, by, String(no), 22, '#ffffff', { title: true }));
    tile.marks.add(mtxt(this, tx, 6, `Map ${no} · ${label}`, 15, color, { origin: [0, 0.5], wrap: w / 2 - tx - 10, align: 'left' }));
  }

  /** Reihenfolge der Serie rechts unten neben dem Raster (Map 1 … Map n). */
  private renderOrder(): void {
    this.order.removeAll(true);
    const w = (W - 40 - GAP) / 2;
    const x0 = 20 + w + GAP;
    const y0 = GRID_TOP + 3 * (TILE_H + GAP);
    this.order.add(menuPanel(this, x0, y0, w, TILE_H, false, 0.6));
    this.order.add(mtxt(this, x0 + w / 2, y0 + 22, 'Reihenfolge', 16, M.textDim));
    const picks = this.v.moves.filter((m) => m.action === 'pick').map((m) => m.map);
    const d = deciderMap(this.v);
    const slots = this.s.bestOf;
    const sw = Math.min(56, (w - 20) / slots - 6);
    for (let i = 0; i < slots; i++) {
      const map = i < slots - 1 ? picks[i] : d;
      const x = x0 + w / 2 + (i - (slots - 1) / 2) * (sw + 6);
      const y = y0 + 82;
      if (map !== undefined && map !== null) {
        const img = this.add.image(x, y, mapPreviewTexture(this, map, 96));
        img.setScale(Math.min(sw / img.width, 70 / img.height));
        this.order.add(img);
      } else {
        const g = this.add.graphics();
        g.fillStyle(0x0a0d26, 0.8).fillRoundedRect(x - sw / 2, y - 34, sw, 68, 6);
        g.lineStyle(2, 0x5a4a8a, 0.8).strokeRoundedRect(x - sw / 2, y - 34, sw, 68, 6);
        this.order.add(g);
        this.order.add(mtxt(this, x, y, '?', 22, M.textDim));
      }
      this.order.add(mtxt(this, x, y0 + TILE_H - 16, i === slots - 1 ? 'D' : String(i + 1), 14, i === slots - 1 ? M.violetLight : M.goldLight));
    }
  }

  /** Ergebnis der Phase: Übersicht der Reihenfolge, danach das Match-Intro. */
  private summary(): void {
    this.busy = true;
    this.deadline = 0;
    this.confirm.setVisible(false);
    const order = playOrder(this.v);
    const picks = this.v.moves.filter((m) => m.action === 'pick');
    const c = this.add.container(0, 0).setDepth(60);
    c.add(this.add.rectangle(W / 2, 640, W, 1280, 0x02030a, 0.72).setInteractive());
    const ph = 150 + order.length * 64;
    const top = 600 - ph / 2;
    c.add(menuPanel(this, 50, top, W - 100, ph, true, 0.97));
    c.add(mtxt(this, W / 2, top + 50, 'Maps der Serie', 30, M.goldLight, { title: true }));
    order.forEach((map, i) => {
      const y = top + 112 + i * 64;
      const img = this.add.image(104, y, mapPreviewTexture(this, map, 96));
      img.setScale(Math.min(40 / img.width, 54 / img.height));
      const by = i < picks.length ? `gewählt von ${this.who(picks[i].team)}` : 'Decider-Map';
      c.add(img);
      c.add(mtxt(this, 140, y - 11, `Map ${i + 1}: ${arenaName(map)}`, 21, M.text, { origin: [0, 0.5] }));
      c.add(mtxt(this, 140, y + 14, by, 16, i < picks.length ? M.textDim : M.violetLight, { origin: [0, 0.5], bold: false }));
    });
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 260 });
    const btn = menuButton(this, W / 2, top + ph + 70, 420, 96, 'Zum Match', () => this.toMatch(), { style: 'primary', size: 30 });
    btn.setDepth(61);
    btn.setEnabled(false);
    btn.setAlpha(0);
    this.time.delayedCall(getArenaConfig().mapVeto.summarySeconds * 1000, () => {
      btn.setEnabled(true);
      btn.setAlpha(0);
      this.tweens.add({ targets: btn, alpha: 1, duration: 200 });
    });
  }

  private toMatch(): void {
    const m = tournamentMatch();
    if (m) this.go('Battle', { mode: 'duel', difficulty: 'medium', arena: m });
    else this.go('Tournament');
  }

  onBack(): void {
    // Der Zustand ist nach jedem Zug gespeichert und wird beim nächsten Öffnen fortgesetzt
    this.go('Tournament');
  }
}
