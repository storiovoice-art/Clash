import Phaser from 'phaser';
import { Bot } from '../../logic/bot';
import type { Entity } from '../../logic/combat';
import { placementOf } from '../../logic/arena';
import { Match, type MatchEvent } from '../../logic/match';
import type { Difficulty, ModeId } from '../../logic/types';
import { createCardView, type CardView } from '../cardView';
import { FigureLayer } from '../figureLayer';
import { setPageBackground } from '../menuUi';
import { keepScreenOn, vibrate } from '../native';
import type { SoundLookup } from '../../logic/audio/soundEvents';
import { getEffectsConfig } from '../../logic/fx/fireParticles';
import { kegFlightProgress } from '../../logic/dropFlight';
import { musicStinger, playMatchSounds, playSound, setMusicIntense, setMusicScene, stopMatchSounds, unlockAudio } from '../sound';
import { getMusicConfig } from '../../logic/music/musicConfig';
import { loadSave, persist, type EffectsQuality } from '../storage';
import { BaseScene, button, C, formatTime, H, panel, txt, W } from '../ui';
import type { ResultData } from './ResultScene';
import { botSetupForElo } from '../../logic/ladder/botStrength';
import type { Outcome } from '../../logic/ladder/arenaState';
import { abortMarkerFor, type ArenaMatchCtx, type Fighter } from '../arenaFlow';
import { getArenaConfig, hexColor } from '../../logic/ladder/arenaConfig';
import { seriesRow } from '../arenaUi';
import { avatarTexture, emblemTexture } from '../avatarArt';
import { embedTexture, glassTexture, type TimeState } from '../hudArt';
import { ChatSession } from '../../logic/chat/chatSession';
import { getChatConfig, type ChatItem } from '../../logic/chat/chatConfig';
import { HeroHud } from '../heroHud';
import { ChatUi } from '../chatUi';
import { ChatBubbles } from '../chatBubbles';
import { emotePreview, ensureEmotes } from '../emotes/emoteBake';
import { chatSettings, emoteSlots } from '../chatStorage';
import { arena } from '../arenaStorage';
import { mapPrefs, nextMapFor } from '../mapStorage';
import { CLASSIC, drawDeco, mapPalette, type FieldPalette } from '../mapArt';
import { arenaName } from '../../logic/ladder/elo';
import type { ArenaResultData } from './ArenaResultScene';
import { getConfig } from '../../logic/config';
import { Rng } from '../../logic/rng';
import { matchSetup, type MatchSetup } from '../../logic/progress/matchSetup';
import { averageLevel } from '../../logic/progress/botLevels';
import { computeReward, type Reward } from '../../logic/progress/rewards';
import { arenaOf } from '../../logic/ladder/elo';
import { progression } from '../progressStorage';

/** Trank-Flaschen der Zauber (nach Kartensymbol): Bild und Farbe des Effekts. */
const POTIONS: Record<string, { tex: string; color: number }> = {
  ragepotion: { tex: 'potion_rage', color: 0xff3a2a },
  lightningpotion: { tex: 'potion_lightning', color: 0xffe050 },
  icepotion: { tex: 'potion_ice', color: 0x7ad0ff },
  clonepotion: { tex: 'potion_clone', color: 0x3ad8c0 },
};

interface BattleData {
  mode: ModeId;
  difficulty: Difficulty;
  /** nur Arenenmodus und Turnier */
  arena?: ArenaMatchCtx;
  /** feste Map für normale Modi (sonst aus der Map-Auswahl) */
  map?: number;
}

interface TowerView {
  img: Phaser.GameObjects.Image;
  hpText: Phaser.GameObjects.Text;
  lastHp: number;
  destroyed: boolean;
  size: number;
  /** Eiskristalle, solange der Turm eingefroren ist */
  ice: Phaser.GameObjects.Image | null;
}

class ImagePool {
  private free: Phaser.GameObjects.Image[] = [];
  constructor(private scene: Phaser.Scene) {}
  get(tex: string): Phaser.GameObjects.Image {
    const img = this.free.pop() ?? this.scene.add.image(0, 0, tex);
    img.setTexture(tex).setVisible(true).setActive(true).setAlpha(1).setScale(1).setAngle(0).clearTint();
    img.setOrigin(0.5, 0.5).setBlendMode(Phaser.BlendModes.NORMAL);
    return img;
  }
  release(img: Phaser.GameObjects.Image): void {
    img.setVisible(false).setActive(false);
    this.free.push(img);
  }
}

/** Text auf eine Breite kürzen (mit "…"). */
function fitWidth(t: Phaser.GameObjects.Text, max: number): void {
  let s = t.text;
  while (s.length > 2 && t.width > max) {
    s = s.slice(0, -1);
    t.setText(s + '…');
  }
}

const LOGIC_DT = 1 / 60;
/** Obere Leiste: klassisch 56, im Arenenmodus/Turnier 86 (Namensschilder, Zeit- und Serien-Embed). */
const TOP_BAR = 56;
const TOP_BAR_ARENA = 86;
const PANEL_TOP = 1052;
const DEPTH_UI = 10000;

export class BattleScene extends BaseScene {
  private match!: Match;
  /** Für die Spielklänge: Einheit und Karte zu einem Ereignis nachschlagen (nur lesend) */
  private readonly soundLookup: SoundLookup = {
    unit: (id) => {
      const e = this.match.entities.find((u) => u.id === id);
      return e ? { defId: e.defId, x: e.x } : null;
    },
    card: (cardId) => {
      const c = this.match.card(cardId);
      return c ? { type: c.type, unit: c.unit } : null;
    },
  };
  private bot: Bot | null = null;
  private mode: ModeId = 'duel';
  private difficulty: Difficulty = 'medium';
  /** Arena- bzw. Turnier-Match (sonst null) */
  private actx: ArenaMatchCtx | null = null;
  private palette: FieldPalette = CLASSIC;
  /** Map (Arena-Thema 1..10) dieses Matches */
  private mapNo = 1;
  /** Emotes und Schnellchat (rein kosmetisch) */
  private chat!: ChatSession;
  private chatUi: ChatUi | null = null;
  private heroHud: HeroHud | null = null;
  private chatBubbles: ChatBubbles | null = null;
  /** Ereignisse seit dem letzten Bild (nur für die Bot-Reaktionen gelesen) */
  private chatEvents: MatchEvent[] = [];
  private topBar = TOP_BAR;
  /** Intro vor Arena-/Turnier-Matches (solange sichtbar, läuft das Match nicht) */
  private introLayer: Phaser.GameObjects.Container | null = null;
  private timeEmbed!: Phaser.GameObjects.Image;
  private timeEmbedSize: [number, number] = [210, 50];
  private timeState: TimeState = 'normal';
  private timePulse: Phaser.Tweens.Tween | null = null;
  private T = 33;
  private ox = 0;
  private oy = 0;
  private acc = 0;
  private paused = false;
  private ended = false;
  /** Kartenlevel und Helden beider Seiten */
  private setup!: MatchSetup;
  /** Kennung dieses Matches (Münzen genau einmal) */
  private matchToken = '';

  private figures!: FigureLayer;
  private fxPool!: ImagePool;
  private projPool!: ImagePool;
  private towerViews = new Map<number, TowerView>();
  private projViews = new Map<number, Phaser.GameObjects.Image>();
  private spellMarkers: { img: Phaser.GameObjects.Image; until: number }[] = [];
  /** Fässer im Flug: Position folgt der Spielzeit der Simulation (gleiche Landezeit wie die Logik) */
  private kegs: { img: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; fx: number; fy: number; tx: number; ty: number; t0: number; t1: number }[] = [];
  private bars!: Phaser.GameObjects.Graphics;
  private overlay!: Phaser.GameObjects.Graphics;
  private zoneFlash: { g: Phaser.GameObjects.Graphics; t: number } | null = null;
  private ghost!: Phaser.GameObjects.Image;
  private ghostRing!: Phaser.GameObjects.Graphics;

  private handViews: CardView[] = [];
  private nextView!: CardView;
  private manaG!: Phaser.GameObjects.Graphics;
  private manaText!: Phaser.GameObjects.Text;
  private manaMult!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private subText!: Phaser.GameObjects.Text;
  private crownTexts: Phaser.GameObjects.Text[] = [];
  private toastText!: Phaser.GameObjects.Text;
  private pauseLayer: Phaser.GameObjects.Container | null = null;

  private selected: number | null = null;
  // Darstellungs-Einstellungen (nur Anzeige und Eingabe, keine Spiellogik)
  private allowDrag = true;
  private allowTap = true;
  private hpAlways = true;
  private fx: EffectsQuality = 'high';
  private dmgNumbers = false;
  private dmgPool: { t: Phaser.GameObjects.Text; life: number }[] = [];
  private dmgNext = 0;
  private dragging = false;
  private dragStart = { x: 0, y: 0 };
  private reselect = false;
  private lastSecond = -1;

  constructor() {
    super('Battle');
  }

  create(data: BattleData): void {
    this.setupCamera();
    this.zoneFlash = null;
    setMusicScene('match');
    // Menü-Hintergrund läuft im Match nicht mit
    if (this.scene.isActive('Background') || this.scene.isPaused('Background')) this.scene.stop('Background');
    setPageBackground('battle');
    this.cameras.main.fadeIn(240, 4, 5, 14);
    const prefs = loadSave().settings;
    this.allowDrag = prefs.controls !== 'tap';
    this.allowTap = prefs.controls !== 'drag';
    this.hpAlways = prefs.hpBars === 'always';
    this.fx = prefs.effects;
    this.dmgNumbers = prefs.damageNumbers;
    this.dmgPool = [];
    this.dmgNext = 0;
    keepScreenOn(prefs.keepScreenOn);
    this.events.once('shutdown', () => {
      keepScreenOn(false);
      stopMatchSounds();
    });
    this.mode = data.mode ?? 'duel';
    this.difficulty = data.difficulty ?? 'medium';
    const save = loadSave();
    this.actx = data.arena ?? null;
    // Maps sind rein optisch: Arena/Turnier bringen ihre Map mit, normale Modi nutzen die Map-Auswahl
    this.mapNo = this.actx ? this.actx.map : (data.map ?? nextMapFor(this.mode));
    this.palette = mapPalette(this.mapNo);
    this.topBar = this.actx ? TOP_BAR_ARENA : TOP_BAR;
    this.introLayer = null;
    this.timeState = 'normal';
    this.timePulse = null;
    this.matchToken = `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
    const prog = progression();
    const allCards = getConfig().cards.map((c) => c.id);
    const levelRng = new Rng(Math.floor(Math.random() * 1e9));
    if (this.actx) {
      // Arenenmodus: Duell-Regeln, Deck des Gegners und Bot-Stärke aus seiner ELO
      this.mode = 'duel';
      const setup = botSetupForElo(this.actx.opponent.elo);
      this.difficulty = setup.difficulty;
      const botDeck = this.actx.opponent.deck.length ? this.actx.opponent.deck : allCards;
      this.setup = matchSetup(
        {
          mode: 'duel',
          difficulty: this.difficulty,
          playerLevels: prog.levels(),
          playerHeroes: [...prog.data.heroes],
          botDeck,
          allCardIds: allCards,
          arena: { botElo: this.actx.opponent.elo, prestige: this.actx.tournament?.prestige },
        },
        levelRng,
      );
      this.match = new Match({
        mode: 'duel',
        playerDeck: save.deck,
        botDeck: this.actx.opponent.deck.length ? this.actx.opponent.deck : undefined,
        levels: this.setup.levels,
        heroes: this.setup.heroes,
      });
      this.bot = new Bot(this.match, 1, setup.difficulty, undefined, { profile: setup.profile, tactics: setup.tactics });
      this.bot.heroSkill = this.setup.botHeroSkill;
      // Abbruch-Marker: wird die App mitten in der Map beendet, zählt sie beim nächsten Start als Niederlage
      arena().markStart(abortMarkerFor(this.actx));
    } else {
      this.setup = matchSetup(
        { mode: this.mode, difficulty: this.difficulty, playerLevels: prog.levels(), playerHeroes: [...prog.data.heroes], botDeck: allCards, allCardIds: allCards },
        levelRng,
      );
      this.match = new Match({ mode: this.mode, playerDeck: save.deck, levels: this.setup.levels, waveLevels: this.setup.waveLevels, heroes: this.setup.heroes });
      this.bot = this.match.modeDef.botActive ? new Bot(this.match, 1, this.difficulty) : null;
    }
    this.acc = 0;
    this.paused = false;
    this.ended = false;
    this.towerViews = new Map();
    this.projViews = new Map();
    this.spellMarkers = [];
    this.kegs = [];
    this.handViews = [];
    this.crownTexts = [];
    this.selected = null;
    this.dragging = false;
    this.pauseLayer = null;
    this.lastSecond = -1;

    const a = this.match.arena;
    this.T = Math.floor(Math.min(W / a.width, (PANEL_TOP - this.topBar - 6) / a.height));
    this.ox = Math.round((W - a.width * this.T) / 2);
    this.oy = this.topBar + Math.round((PANEL_TOP - this.topBar - a.height * this.T) / 2);

    this.fxPool = new ImagePool(this);
    this.projPool = new ImagePool(this);

    this.drawArena();
    this.overlay = this.add.graphics().setDepth(50);
    this.bars = this.add.graphics().setDepth(5000);
    const host = this;
    this.figures = new FigureLayer(
      this,
      {
        get T() {
          return host.T;
        },
        sx: (x) => this.sx(x),
        sy: (y) => this.sy(y),
        bars: this.bars,
      },
      this.fx,
      this.hpAlways,
      this.match,
    );
    this.ghost = this.add.image(0, 0, 'icon_skull').setDepth(6000).setAlpha(0.7).setVisible(false);
    this.ghostRing = this.add.graphics().setDepth(5990);
    this.createTowers();
    this.createHud();
    this.createHand();
    this.setupChat();
    this.setupInput();

    if (this.actx) this.playIntro();
    else if (this.mode === 'practice') this.toast('Übungsmodus: Probiere deine Karten aus!');
    else if (this.mode === 'survival') this.toast('Halte die Wellen auf!');
    else this.toast('Zerstöre die gegnerischen Türme!');
  }

  /** Match steht still (Pause oder Intro). */
  private get halted(): boolean {
    return this.paused || this.introLayer !== null;
  }

  // ---------- Koordinaten ----------

  private sx(x: number): number {
    return this.ox + x * this.T;
  }
  private sy(y: number): number {
    return this.oy + y * this.T;
  }
  private toWorld(px: number, py: number): { x: number; y: number } {
    const x = (px - this.ox) / this.T;
    const y = (py - this.oy) / this.T;
    return { x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2 };
  }

  // ---------- Aufbau ----------

  private drawArena(): void {
    const a = this.match.arena;
    const T = this.T;
    const P = this.palette;
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(P.bg, 1);
    g.fillRect(0, 0, W, H);
    // Steinrahmen
    g.fillStyle(P.frameOuter, 1);
    g.fillRoundedRect(this.ox - 12, this.oy - 12, a.width * T + 24, a.height * T + 24, 14);
    g.fillStyle(P.frameInner, 1);
    g.fillRoundedRect(this.ox - 6, this.oy - 6, a.width * T + 12, a.height * T + 12, 10);
    // Gras-Schachbrett
    for (let y = 0; y < a.height; y++) {
      for (let x = 0; x < a.width; x++) {
        const even = (x + y) % 2 === 0;
        const own = y >= a.riverBottom;
        const base = own ? (even ? P.own[0] : P.own[1]) : even ? P.enemy[0] : P.enemy[1];
        g.fillStyle(base, 1);
        g.fillRect(this.sx(x), this.sy(y), T, T);
      }
    }
    // Wege
    g.fillStyle(P.path, P.pathAlpha);
    for (const b of a.bridges) {
      g.fillRoundedRect(this.sx(b.x - 0.8), this.sy(5), 1.6 * T, (a.height - 10) * T, 10);
    }
    g.fillRoundedRect(this.sx(3.5), this.sy(2.4), 11 * T, 1.4 * T, 10);
    g.fillRoundedRect(this.sx(3.5), this.sy(a.height - 3.8), 11 * T, 1.4 * T, 10);
    // Fluss
    g.fillStyle(P.riverDeep, 1);
    g.fillRect(this.sx(0), this.sy(a.riverTop), a.width * T, (a.riverBottom - a.riverTop) * T);
    g.fillStyle(P.riverLight, 1);
    g.fillRect(this.sx(0), this.sy(a.riverTop) + 4, a.width * T, (a.riverBottom - a.riverTop) * T - 8);
    g.lineStyle(2, P.wave, 0.5);
    for (let i = 0; i < 9; i++) {
      const wx = this.sx(i * 2 + 0.5);
      const wy = this.sy(a.riverTop + 0.7 + (i % 2) * 0.6);
      g.beginPath();
      g.arc(wx, wy, T * 0.35, Math.PI * 1.1, Math.PI * 1.9);
      g.strokePath();
    }
    // Ufer
    g.fillStyle(P.bank, 1);
    g.fillRect(this.sx(0), this.sy(a.riverTop) - 3, a.width * T, 4);
    g.fillRect(this.sx(0), this.sy(a.riverBottom) - 1, a.width * T, 4);
    // Deko der Map (nur Arenenmodus/Turnier)
    drawDeco(g, P, (x) => this.sx(x), (y) => this.sy(y), T, a.height);
    // Brücken
    for (const b of a.bridges) {
      const x0 = this.sx(b.x - b.halfWidth);
      const y0 = this.sy(a.riverTop - 0.35);
      const bw = b.halfWidth * 2 * T;
      const bh = (a.riverBottom - a.riverTop + 0.7) * T;
      g.fillStyle(0x000000, 0.3);
      g.fillRect(x0 + 4, y0 + 4, bw, bh);
      g.fillStyle(P.bridge, 1);
      g.fillRect(x0, y0, bw, bh);
      g.lineStyle(2, P.bridgeDark, 1);
      for (let yy = y0 + 8; yy < y0 + bh; yy += 10) g.lineBetween(x0, yy, x0 + bw, yy);
      g.fillStyle(P.bridgeDark, 1);
      g.fillRect(x0 - 3, y0, 6, bh);
      g.fillRect(x0 + bw - 3, y0, 6, bh);
    }
    // Mittellinie der Spielerhälfte (Hinweis auf Platzierbereich)
    g.lineStyle(2, 0xffffff, 0.08);
    g.strokeRect(this.sx(a.margin), this.sy(a.riverBottom + a.margin), (a.width - 2 * a.margin) * T, (a.height - a.riverBottom - 2 * a.margin) * T);
  }

  private createTowers(): void {
    for (const e of this.match.entities) {
      if (e.kind !== 'tower') continue;
      const tex = `tower_${e.towerRole}_${e.team}`;
      const size = e.radius * 2 * this.T * (e.towerRole === 'throne' ? 1.35 : 1.5);
      const img = this.add.image(this.sx(e.x), this.sy(e.y), tex).setDisplaySize(size, size).setDepth(100 + this.sy(e.y));
      // Gegner-Türme (oben): Balken unter dem Turm, damit nichts von der Leiste verdeckt wird
      const textY = e.team === 0 ? this.sy(e.y) - size / 2 - 22 : this.sy(e.y) + size / 2 + 20;
      const hpText = txt(this, this.sx(e.x), textY, String(e.hp), 15, '#ffffff', { stroke: true }).setDepth(5001);
      this.towerViews.set(e.id, { img, hpText, lastHp: e.hp, destroyed: false, size, ice: null });
    }
  }

  private createHud(): void {
    const top = this.topBar;
    const g = this.add.graphics().setDepth(DEPTH_UI);
    g.fillStyle(0x0e0b12, 0.92);
    g.fillRect(0, 0, W, top);
    g.lineStyle(2, C.goldDark, 1);
    g.lineBetween(0, top, W, top);
    if (this.actx) this.createArenaHud();
    else {
      // Zeit-Embed oben in der Mitte (alle Modi)
      this.timeEmbedSize = [210, 50];
      this.timeEmbed = this.add.image(W / 2, 28, embedTexture(this, 210, 50, 'normal')).setDisplaySize(210, 50).setDepth(DEPTH_UI + 1);
      this.timerText = txt(this, W / 2, 21, '3:00', 27, C.text, { stroke: true }).setDepth(DEPTH_UI + 2);
      this.subText = txt(this, W / 2, 43, '', 12, C.textDim, { bold: false }).setDepth(DEPTH_UI + 2);
      if (this.mode !== 'survival' && this.mode !== 'practice') {
        this.add.image(28, 28, 'crown').setDisplaySize(30, 28).setTint(C.player).setDepth(DEPTH_UI + 1);
        this.crownTexts.push(txt(this, 50, 28, 'Du: 0', 22, '#9cc8ff', { origin: [0, 0.5], stroke: true }).setDepth(DEPTH_UI + 1));
        this.add.image(488, 28, 'crown').setDisplaySize(30, 28).setTint(C.enemy).setDepth(DEPTH_UI + 1);
        this.crownTexts.push(txt(this, 508, 28, 'Bot: 0', 22, '#ffaaa0', { origin: [0, 0.5], stroke: true }).setDepth(DEPTH_UI + 1));
      } else {
        this.crownTexts.push(txt(this, 20, 28, '', 20, C.textGold, { origin: [0, 0.5], stroke: true }).setDepth(DEPTH_UI + 1));
      }
    }
    const pb = button(this, W - 38, top / 2, 60, 44, 'II', () => this.togglePause(), { size: 22 });
    pb.setDepth(DEPTH_UI + 2);
    this.toastText = txt(this, W / 2, this.sy(this.match.arena.centerY), '', 30, C.textGold, { stroke: true, wrap: 600 }).setDepth(DEPTH_UI + 5).setAlpha(0);
  }

  /**
   * Arena/Turnier: links Namensschilder (Gegner oben, Spieler unten, mit Kronen), Mitte Zeit-Embed
   * (im Turnier nach oben erweitert: Name, Runde, Pokal in Prestige-Farbe), rechts Serien-Embed.
   * Alles liegt in der oberen Leiste und verdeckt weder Türme noch Hand, Mana-Leiste oder Spielfeld.
   */
  private createArenaHud(): void {
    const ctx = this.actx!;
    const D = DEPTH_UI + 1;
    const rows: [number, Fighter, number, string][] = [
      [22, ctx.opponent, C.enemy, '#ffaaa0'],
      [63, ctx.player, C.player, '#9cc8ff'],
    ];
    rows.forEach(([y, f, col, tcol], i) => {
      const ring = this.add.graphics().setDepth(D);
      ring.lineStyle(2, col, 1);
      ring.strokeCircle(24, y, 18);
      this.add.image(24, y, avatarTexture(this, f.avatar)).setDisplaySize(34, 34).setDepth(D);
      const t = txt(this, 48, y, f.name, 16, tcol, { origin: [0, 0.5], stroke: true }).setDepth(D);
      fitWidth(t, 150);
      this.add.image(214, y, 'crown').setDisplaySize(22, 20).setTint(col).setDepth(D);
      // Reihenfolge der Kronen-Texte wie bisher: [0] = Spieler, [1] = Gegner
      this.crownTexts[1 - i] = txt(this, 230, y, '0', 18, tcol, { origin: [0, 0.5], stroke: true }).setDepth(D);
    });
    const t = ctx.tournament;
    const prestigeCol = t ? getArenaConfig().tournament.prestige[t.prestige - 1].color : getArenaConfig().ladder.neutralColor;
    if (t) {
      this.timeEmbedSize = [200, 80];
      this.timeEmbed = this.add.image(W / 2, 43, embedTexture(this, 200, 80, 'normal')).setDisplaySize(200, 80).setDepth(D);
      const n = txt(this, W / 2, 15, t.name, 12, '#ffd877', { title: true }).setDepth(D + 1);
      fitWidth(n, 186);
      const r = txt(this, W / 2 + 10, 32, t.roundName, 12, C.textDim, { bold: false }).setDepth(D + 1);
      this.add.image(r.x - r.width / 2 - 12, 32, 'ui_trophy').setDisplaySize(16, 16).setTint(hexColor(prestigeCol)).setDepth(D + 1);
      this.timerText = txt(this, W / 2, 60, '3:00', 26, C.text, { stroke: true }).setDepth(D + 1);
      this.subText = txt(this, W / 2, -100, '', 1, C.textDim).setVisible(false);
    } else {
      this.timeEmbedSize = [180, 62];
      this.timeEmbed = this.add.image(W / 2, 43, embedTexture(this, 180, 62, 'normal')).setDisplaySize(180, 62).setDepth(D);
      this.timerText = txt(this, W / 2, 35, '3:00', 28, C.text, { stroke: true }).setDepth(D + 1);
      this.subText = txt(this, W / 2, 62, '', 12, C.textDim, { bold: false }).setDepth(D + 1);
    }
    // Serien-Embed: Prestige-Farbe (Arena: neutral blau-grau), Bo-Label und Map-Icons
    const sx = 556;
    this.add.image(sx, 43, embedTexture(this, 150, 72, prestigeCol)).setDisplaySize(150, 72).setDepth(D);
    txt(this, sx, 21, `Bo${ctx.bestOf}`, 15, prestigeCol, { stroke: true }).setDepth(D + 1);
    seriesRow(this, sx, 55, ctx.series, ctx.playerSide, 22, { pulse: this.fx !== 'low' }).setDepth(D + 1);
  }

  /** Farbe und Animation des Zeit-Embeds: normal, letzte 30 Sekunden, Verlängerung. */
  private setTimeState(st: TimeState): void {
    if (st === this.timeState) return;
    this.timeState = st;
    const [w, h] = this.timeEmbedSize;
    this.tweens.killTweensOf(this.timeEmbed);
    this.timeEmbed.setTexture(embedTexture(this, w, h, st)).setDisplaySize(w, h).setAlpha(1);
    this.timePulse?.stop();
    this.timePulse = null;
    this.timerText.setScale(1);
    if (st === 'normal' || this.fx === 'low') return;
    // Pulsieren: Uhrzeit (ab mittlerer Effektqualität), dazu die Fläche (hohe Qualität)
    const dur = st === 'warn' ? 500 : 800;
    this.timePulse = this.tweens.add({ targets: this.timerText, scale: st === 'warn' ? 1.08 : 1.05, duration: dur, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (this.fx === 'high') this.tweens.add({ targets: this.timeEmbed, alpha: 0.7, duration: dur, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // ---------- Intro (Arena und Turnier) ----------

  /** Ca. 2,5 s: Glas-Tafeln gleiten von den Seiten herein, "VS" in der Mitte; Antippen überspringt. */
  private playIntro(): void {
    const ctx = this.actx!;
    const c = this.add.container(0, 0).setDepth(DEPTH_UI + 60);
    this.introLayer = c;
    const quick = this.fx === 'low';
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x02030a, 0.62).setInteractive();
    c.add(shade);
    const t = ctx.tournament;
    const prestigeCol = t ? getArenaConfig().tournament.prestige[t.prestige - 1].color : getArenaConfig().ladder.neutralColor;
    // Kopfzeile
    if (t) {
      c.add(txt(this, W / 2, 300, t.name, 40, '#ffd877', { title: true, stroke: true, wrap: W - 60 }));
      c.add(txt(this, W / 2, 360, `${t.roundName} · Bo${ctx.bestOf} · Map ${ctx.series.winners.length + 1}`, 22, prestigeCol, { stroke: true }));
    } else {
      c.add(txt(this, W / 2, 330, `Arena ${ctx.map}: ${arenaName(ctx.map)}, Bo1`, 30, '#ffd877', { title: true, stroke: true, wrap: W - 60 }));
    }
    // Spieler links, Gegner rechts
    const pw = 300;
    const ph = 330;
    const side = (f: Fighter, left: boolean): Phaser.GameObjects.Container => {
      const p = this.add.container(left ? 30 + pw / 2 : W - 30 - pw / 2, 600);
      p.add(this.add.image(0, 0, glassTexture(this, pw, ph, left ? '#4a8fe0' : '#d9504a')).setDisplaySize(pw, ph));
      p.add(this.add.image(0, -50, avatarTexture(this, f.avatar)).setDisplaySize(170, 170));
      if (f.emblem) p.add(this.add.image(62, 10, emblemTexture(this, f.emblem)).setDisplaySize(60, 60));
      const n = txt(this, 0, 76, f.name, 24, C.text, { stroke: true });
      fitWidth(n, pw - 24);
      p.add(n);
      p.add(txt(this, 0, 112, `${f.elo} ELO`, 20, left ? '#9cc8ff' : '#ffaaa0', { stroke: true }));
      // durchschnittliches Kartenlevel des Decks
      const team = left ? 0 : 1;
      const avg = averageLevel(this.setup.levels[team], this.match.players[team].deckList);
      p.add(txt(this, 0, 142, `Ø Kartenlevel ${avg.toLocaleString('de-DE', { maximumFractionDigits: 1 })}`, 17, C.textDim, { stroke: true }));
      return p;
    };
    const lp = side(ctx.player, true);
    const rp = side(ctx.opponent, false);
    c.add([lp, rp]);
    const vs = txt(this, W / 2, 600, 'VS', 64, '#ffd877', { title: true, stroke: true });
    c.add(vs);
    if (t) c.add(seriesRow(this, W / 2, 870, ctx.series, ctx.playerSide, 54, { labels: true, pulse: !quick }));
    c.add(txt(this, W / 2, 1000, 'Tippen zum Überspringen', 18, C.textDim, { bold: false, stroke: true }));
    if (!quick) {
      const lx = lp.x;
      const rx = rp.x;
      lp.x = -pw;
      rp.x = W + pw;
      this.tweens.add({ targets: lp, x: lx, duration: 420, ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: rp, x: rx, duration: 420, ease: 'Cubic.easeOut' });
      vs.setScale(0);
      this.tweens.add({ targets: vs, scale: 1, duration: 360, delay: 380, ease: 'Back.easeOut' });
    }
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      this.tweens.add({
        targets: c,
        alpha: 0,
        duration: 220,
        onComplete: () => {
          c.destroy();
          this.introLayer = null;
          this.toast('Los!');
        },
      });
    };
    shade.on('pointerup', end);
    this.time.delayedCall(2500, end);
  }

  private createHand(): void {
    const g = this.add.graphics().setDepth(DEPTH_UI);
    g.fillStyle(0x0e0b12, 0.96);
    g.fillRect(0, PANEL_TOP, W, H - PANEL_TOP);
    g.lineStyle(2, C.goldDark, 1);
    g.lineBetween(0, PANEL_TOP, W, PANEL_TOP);
    const p = this.match.players[0];
    const cw = 148;
    const ch = 150;
    const cy = PANEL_TOP + 10 + ch / 2;
    for (let i = 0; i < 4; i++) {
      const x = 100 + i * (cw + 5) + cw / 2;
      const v = createCardView(this, x, cy, cw, ch, this.match.card(p.deck.hand[i]));
      v.setDepth(DEPTH_UI + 2);
      this.setHandLevel(v);
      v.setInteractive(new Phaser.Geom.Rectangle(0, 0, cw, ch), Phaser.Geom.Rectangle.Contains);
      v.on('pointerdown', (ptr: Phaser.Input.Pointer) => this.onCardDown(i, ptr));
      this.handViews.push(v);
    }
    txt(this, 48, PANEL_TOP + 20, 'Nächste', 14, C.textDim).setDepth(DEPTH_UI + 1);
    this.nextView = createCardView(this, 48, PANEL_TOP + 86, 78, 96, this.match.card(p.deck.next), { showName: false });
    this.nextView.setDepth(DEPTH_UI + 1).setAlpha(0.85);

    this.manaG = this.add.graphics().setDepth(DEPTH_UI + 1);
    this.add.image(48, H - 36, 'mana_drop').setDisplaySize(52, 52).setDepth(DEPTH_UI + 2);
    this.manaText = txt(this, 48, H - 32, '5', 24, '#ffffff', { stroke: true }).setDepth(DEPTH_UI + 3);
    this.manaMult = txt(this, W - 16, H - 62, '', 15, '#e0b0ff', { origin: [1, 0.5], stroke: true }).setDepth(DEPTH_UI + 3);
  }

  // ---------- Emotes und Schnellchat ----------

  /** Chat-Sitzung und Button/Panel. Rein kosmetisch: liest nur Ereignisse, verändert nichts am Match. */
  private setupChat(): void {
    const cs = chatSettings();
    ensureEmotes(this, this.fx);
    this.chat = new ChatSession({
      botOpponent: this.match.modeDef.botActive && this.mode !== 'practice' && this.mode !== 'survival',
      botReactions: cs.botReactions,
      showOpponent: cs.showOpponent,
      botId: this.actx ? this.actx.opponent.id : null,
    });
    this.chatUi = new ChatUi(this, {
      depth: DEPTH_UI + 20,
      panelBottom: getChatConfig().button.y - getChatConfig().button.size / 2 - 8,
      onSend: (item) => this.sendChat(item),
      cooldown: () => this.chat.player.progress(this.chatNow()),
      isMuted: () => this.chat.muted,
      setMuted: (on) => {
        this.chat.muted = on;
      },
      preview: (id) => emotePreview(this, id, this.fx),
      slots: emoteSlots(),
      onOpen: () => this.deselect(),
    });
    this.chatUi.setShown(cs.showButton);
    // Fähigkeitsknöpfe der Helden im rechten Rand (außerhalb von Feld, Türmen, Hand und Mana-Leiste)
    const margin = this.ox;
    this.heroHud = new HeroHud(this, {
      x: W - margin / 2,
      bottom: getChatConfig().button.y,
      radius: Math.max(18, Math.min(26, Math.floor(margin / 2) - 6)),
      depth: DEPTH_UI + 15,
      onUse: (id) => this.useHeroAbility(id),
    });
    this.chatBubbles = new ChatBubbles(this, this.chat, this.fx, DEPTH_UI + 10, !!this.actx);
  }

  /** Heldenfähigkeit des Spielers auslösen (kein Mana, keine Karte). */
  private useHeroAbility(id: number): boolean {
    if (this.halted || this.ended) return true;
    const r = this.match.useAbility(0, id);
    if (!r.ok) return false;
    vibrate('medium');
    return true;
  }

  /** Chat pro Bild: Bot-Reaktionen aus den Ereignissen, dann Blasen zeichnen. */
  private updateChat(): void {
    const t = this.chatNow();
    if (!this.ended && !this.halted) {
      const m = this.match;
      this.chat.update(t, this.chatEvents, {
        time: m.time,
        mana: [m.players[0].mana.value, m.players[1].mana.value],
        towerTeam: (id) => {
          const e = m.get(id);
          return e && e.kind === 'tower' ? e.team : null;
        },
      });
    }
    this.chatEvents.length = 0;
    this.chatBubbles?.update(t);
  }

  /** Uhr des Chats (Sekunden, läuft auch in der Pause weiter). */
  private chatNow(): number {
    return this.time.now / 1000;
  }

  private sendChat(item: ChatItem): boolean {
    if (this.ended) return false;
    const b = this.chat.send(item, this.chatNow());
    if (!b) return false;
    vibrate('light');
    return true;
  }

  // ---------- Eingabe ----------

  private setupInput(): void {
    this.input.on('pointermove', (ptr: Phaser.Input.Pointer) => {
      const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
      if (this.dragging) this.updateGhost(wp.x, wp.y);
    });
    this.input.on('pointerup', (ptr: Phaser.Input.Pointer) => {
      const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
      if (this.dragging && this.selected !== null) {
        this.dragging = false;
        if (this.chatUi?.blocks(wp.x, wp.y) || this.heroHud?.blocks(wp.x, wp.y)) {
          this.ghost.setVisible(false);
          this.ghostRing.clear();
        } else if (wp.y < PANEL_TOP && wp.y > this.topBar) {
          this.tryPlay(this.selected, wp.x, wp.y);
        } else if (this.reselect && Math.hypot(wp.x - this.dragStart.x, wp.y - this.dragStart.y) < 20) {
          // Gewählte Karte erneut angetippt: Auswahl aufheben.
          this.deselect();
        } else if (!this.allowTap) {
          // Nur Ziehen: außerhalb des Feldes losgelassen = abbrechen.
          this.deselect();
        } else {
          // Nur angetippt: Karte bleibt gewählt, nächstes Tippen aufs Feld spielt sie aus.
          this.ghost.setVisible(false);
          this.ghostRing.clear();
        }
      }
    });
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      unlockAudio();
      const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
      if (this.halted || this.ended || this.chatUi?.blocks(wp.x, wp.y) || this.heroHud?.blocks(wp.x, wp.y)) return;
      if (this.allowTap && !this.dragging && this.selected !== null && wp.y < PANEL_TOP && wp.y > this.topBar) {
        this.tryPlay(this.selected, wp.x, wp.y);
      }
    });
  }

  private onCardDown(i: number, ptr: Phaser.Input.Pointer): void {
    if (this.halted || this.ended) return;
    const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
    if (!this.allowDrag) {
      // Nur Tippen: Karte an-/abwählen, dann aufs Feld tippen.
      if (this.selected === i) return this.deselect();
      this.selected = i;
      this.dragging = false;
      playSound('click');
      this.refreshHandHighlight();
      return;
    }
    this.reselect = this.selected === i;
    this.selected = i;
    this.dragging = true;
    this.dragStart = { x: wp.x, y: wp.y };
    playSound('click');
    this.refreshHandHighlight();
  }

  private deselect(): void {
    this.selected = null;
    this.dragging = false;
    this.ghost.setVisible(false);
    this.ghostRing.clear();
    this.overlay.clear();
    this.refreshHandHighlight();
  }

  private refreshHandHighlight(): void {
    this.handViews.forEach((v, i) => {
      v.setHighlight(i === this.selected);
      v.y = PANEL_TOP + 10 + 75 - (i === this.selected ? 12 : 0);
    });
    this.drawPlacementOverlay();
  }

  private drawPlacementOverlay(): void {
    this.overlay.clear();
    if (this.selected === null) return;
    const card = this.match.card(this.match.players[0].deck.hand[this.selected]);
    const a = this.match.arena;
    const T = this.T;
    const rule = placementOf(card);
    if (rule === 'spell') {
      this.overlay.lineStyle(3, 0xf0a030, 0.6);
      this.overlay.strokeRect(this.sx(0), this.sy(0), a.width * T, a.height * T);
      return;
    }
    if (rule === 'anywhere') {
      // Ganzes Feld erlaubt, außer Fluss (Brücken gehen) und Türme
      const f = a.fieldRect();
      this.overlay.fillStyle(0x60ff80, 0.1);
      this.overlay.fillRect(this.sx(f.x0), this.sy(f.y0), (f.x1 - f.x0) * T, (f.y1 - f.y0) * T);
      this.overlay.fillStyle(0xd02020, 0.3);
      let x0 = 0;
      for (const b of [...a.bridges].sort((p, q) => p.x - q.x)) {
        this.overlay.fillRect(this.sx(x0), this.sy(a.riverTop), (b.x - b.halfWidth - x0) * T, (a.riverBottom - a.riverTop) * T);
        x0 = b.x + b.halfWidth;
      }
      this.overlay.fillRect(this.sx(x0), this.sy(a.riverTop), (a.width - x0) * T, (a.riverBottom - a.riverTop) * T);
      for (const t of this.match.entities) {
        if (t.kind !== 'tower' || !t.alive) continue;
        this.overlay.fillCircle(this.sx(t.x), this.sy(t.y), (t.radius + 0.35) * T);
      }
      this.overlay.lineStyle(3, 0x80ff9a, 0.7);
      this.overlay.strokeRect(this.sx(f.x0), this.sy(f.y0), (f.x1 - f.x0) * T, (f.y1 - f.y0) * T);
      return;
    }
    const r = a.placementRect(0);
    const zones = this.match.zoneAllowsCard(card) ? this.match.zoneRects(0) : [];
    // Gesperrt: Gegnerhälfte und Fluss, außer freigeschalteten Zonen
    this.overlay.fillStyle(0xd02020, 0.22);
    for (const lane of [0, 1] as const) {
      const cx0 = lane === 0 ? 0 : a.width / 2;
      const cw = a.width / 2;
      const z = zones.find((q) => q.lane === lane);
      if (!z) {
        this.overlay.fillRect(this.sx(cx0), this.sy(0), cw * T, r.y0 * T);
        continue;
      }
      this.overlay.fillRect(this.sx(cx0), this.sy(0), cw * T, z.y0 * T);
      this.overlay.fillRect(this.sx(cx0), this.sy(z.y1), cw * T, (r.y0 - z.y1) * T);
    }
    this.overlay.fillStyle(0x60ff80, 0.1);
    this.overlay.fillRect(this.sx(r.x0), this.sy(r.y0), (r.x1 - r.x0) * T, (r.y1 - r.y0) * T);
    this.overlay.lineStyle(3, 0x80ff9a, 0.7);
    this.overlay.strokeRect(this.sx(r.x0), this.sy(r.y0), (r.x1 - r.x0) * T, (r.y1 - r.y0) * T);
    if (zones.length) this.drawZones(this.overlay, zones, 0x60ff80, 0.12, 0x80ff9a, 0.7);
  }

  /** Zeichnet freigeschaltete Zonen samt Sperrbereichen (Thron und stehende Türme). */
  private drawZones(g: Phaser.GameObjects.Graphics, zones: { x0: number; x1: number; y0: number; y1: number }[], fill: number, fillA: number, line: number, lineA: number): void {
    const T = this.T;
    const b = this.match.config.balance;
    for (const z of zones) {
      g.fillStyle(fill, fillA);
      g.fillRect(this.sx(z.x0), this.sy(z.y0), (z.x1 - z.x0) * T, (z.y1 - z.y0) * T);
      g.lineStyle(3, line, lineA);
      g.strokeRect(this.sx(z.x0), this.sy(z.y0), (z.x1 - z.x0) * T, (z.y1 - z.y0) * T);
    }
    // Sperrbereich um den gegnerischen Thron (oben) und stehende Türme
    const th = b.towers.throne.position;
    g.fillStyle(0xd02020, 0.3);
    g.fillCircle(this.sx(th.x), this.sy(this.match.arena.mirrorY(th.y)), b.placementZone.throneKeepOut * T);
    for (const t of this.match.entities) {
      if (t.kind !== 'tower' || !t.alive || t.team === 0) continue;
      g.fillCircle(this.sx(t.x), this.sy(t.y), (t.radius + 0.35) * T);
    }
  }

  /** Kurzes Aufleuchten einer neuen Zone (blockiert das Spiel nicht). */
  private flashZone(lane: 0 | 1): void {
    const z = this.match.zoneRects(0).filter((q) => q.lane === lane);
    if (!z.length) return;
    this.zoneFlash?.g.destroy();
    const g = this.add.graphics().setDepth(49);
    this.drawZones(g, z, 0xffd36a, 0.28, 0xffe9a0, 0.95);
    g.setAlpha(0);
    this.zoneFlash = { g, t: this.time.now };
  }

  /** Ein-, Halte- und Ausblenden des Zonen-Aufleuchtens (ca. 1,5 s). */
  private updateZoneFlash(): void {
    const f = this.zoneFlash;
    if (!f) return;
    const t = (this.time.now - f.t) / 1000;
    const a = t < 0.25 ? t / 0.25 : t < 1.25 ? 1 : 1 - (t - 1.25) / 0.25;
    if (a <= 0 && t > 1) {
      f.g.destroy();
      this.zoneFlash = null;
      return;
    }
    // sanftes Pulsieren während des Haltens
    f.g.setAlpha(Math.max(0, a) * (0.85 + 0.15 * Math.sin(t * 12)));
  }

  private updateGhost(px: number, py: number): void {
    if (this.selected === null) return;
    this.ghostRing.clear();
    if (py >= PANEL_TOP || py <= this.topBar) {
      this.ghost.setVisible(false);
      return;
    }
    const card = this.match.card(this.match.players[0].deck.hand[this.selected]);
    const w = this.toWorld(px, py);
    const valid = this.match.isValidPlacement(0, card, w.x, w.y);
    const gx = this.sx(w.x);
    const gy = this.sy(w.y);
    if (card.type === 'spell') {
      this.ghost.setTexture(`icon_${card.icon}`).setDisplaySize(this.T * 1.6, this.T * 1.6);
      this.ghostRing.lineStyle(3, 0xffb040, 0.9);
      this.ghostRing.fillStyle(0xffb040, 0.15);
      this.ghostRing.fillCircle(gx, gy, card.spell!.radius * this.T);
      this.ghostRing.strokeCircle(gx, gy, card.spell!.radius * this.T);
    } else {
      const u = this.match.config.units[card.unit!];
      const size = this.unitSize(u.radius, !!u.building);
      if (!this.figures.applyGhost(this.ghost, u.id, size)) this.ghost.setTexture(`unit_${u.id}_0`).setDisplaySize(size, size);
      this.ghostRing.lineStyle(3, valid ? 0x80ff9a : 0xff5050, 0.9);
      this.ghostRing.strokeCircle(gx, gy, Math.max(size * 0.6, this.T * 0.8));
      if (u.range >= 2) {
        this.ghostRing.lineStyle(1, 0xffffff, 0.35);
        this.ghostRing.strokeCircle(gx, gy, (u.range + u.radius) * this.T);
      }
    }
    this.ghost.setPosition(gx, gy).setVisible(true);
    if (valid) this.ghost.clearTint();
    else this.ghost.setTint(0xff6060);
  }

  private tryPlay(index: number, px: number, py: number): void {
    const w = this.toWorld(px, py);
    const res = this.match.playCard(0, index, w.x, w.y);
    if (res.ok) {
      // Klang zum Platzieren kommt aus dem Ereignis 'cardPlayed' (ein Klang je Karte)
      vibrate('light');
      this.deselect();
      this.refreshHand();
      return;
    }
    playSound('error');
    if (res.reason === 'mana') this.toast('Zu wenig Mana!');
    else if (res.reason === 'placement') {
      const card = this.match.card(this.match.players[0].deck.hand[index]);
      this.toast(placementOf(card) === 'anywhere' ? 'Nicht auf Türme oder in den Fluss!' : 'Nur auf deiner Hälfte!');
    }
    else if (res.reason === 'limit') this.toast('Zu viele Einheiten auf dem Feld!');
    this.ghost.setVisible(false);
    this.ghostRing.clear();
    if (res.reason === 'mana') this.deselect();
  }

  /** Level-Abzeichen einer Handkarte (Level des Spielers in diesem Match). */
  private setHandLevel(v: CardView): void {
    v.setLevel(this.match.cardLevel(0, v.cardId), this.setup.heroes[0].includes(v.cardId));
  }

  private refreshHand(): void {
    const p = this.match.players[0];
    this.handViews.forEach((v, i) => {
      if (v.cardId !== p.deck.hand[i]) {
        v.setCard(this.match.card(p.deck.hand[i]));
        this.setHandLevel(v);
      }
    });
    if (this.nextView.cardId !== p.deck.next) this.nextView.setCard(this.match.card(p.deck.next));
  }

  // ---------- Pause ----------

  private togglePause(): void {
    if (this.ended) return;
    if (this.paused) return this.resume();
    this.paused = true;
    this.deselect();
    this.chatUi?.setShown(false);
    const c = this.add.container(0, 0).setDepth(DEPTH_UI + 50);
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.7).setInteractive();
    const p = panel(this, 110, 380, W - 220, 520, C.panel, 22);
    const t = txt(this, W / 2, 450, 'Pause', 52, C.textGold, { title: true, stroke: true });
    const b1 = button(this, W / 2, 570, 380, 88, 'Fortsetzen', () => this.resume(), { color: 0x2f6a3a, size: 32 });
    const b2 = button(this, W / 2, 685, 380, 80, this.mode === 'survival' ? 'Beenden' : 'Aufgeben', () => {
      this.resume();
      this.match.surrender(0);
    }, { color: 0x6a2420, size: 28 });
    c.add([shade, p, t, b1, b2]);
    // Im Arenenmodus kein Verlassen ohne Wertung: Aufgeben zählt als verlorene Map
    if (!this.actx) c.add(button(this, W / 2, 795, 380, 80, 'Menü', () => this.scene.start('Menu'), { size: 28 }));
    this.pauseLayer = c;
  }

  private resume(): void {
    this.paused = false;
    this.chatUi?.setShown(chatSettings().showButton && !this.ended);
    this.pauseLayer?.destroy();
    this.pauseLayer = null;
  }

  /** Von außen (App im Hintergrund): pausieren, falls noch nicht pausiert. */
  pauseFromSystem(): void {
    if (!this.paused && !this.ended) this.togglePause();
  }

  onBack(): void {
    if (this.ended || this.introLayer) return;
    if (this.selected !== null) return this.deselect();
    this.togglePause();
  }

  // ---------- Hauptschleife ----------

  update(_time: number, delta: number): void {
    if (!this.halted && !this.ended) {
      this.acc += Math.min(delta / 1000, 0.1);
      let steps = 0;
      while (this.acc >= LOGIC_DT && steps < 6) {
        this.bot?.update(LOGIC_DT);
        this.match.step(LOGIC_DT);
        const ev = this.match.drainEvents();
        this.bot?.onEvents(ev);
        this.handleEvents(ev);
        for (const e of ev) this.chatEvents.push(e);
        this.acc -= LOGIC_DT;
        steps++;
        if (this.match.result) break;
      }
    }
    this.render(delta / 1000);
    this.updateZoneFlash();
    if (!this.ended) this.heroHud?.update(this.match, this.time.now / 1000);
    this.chatUi?.update();
    this.updateChat();
    if (this.dmgNumbers) this.updateDamageNumbers(delta / 1000);
    if (this.match.result && !this.ended) this.finish();
  }

  private handleEvents(events: MatchEvent[]): void {
    // Klänge kommen aus den Ereignissen der Spiellogik (exakter Zeitpunkt des Schadens bzw. Abschusses)
    playMatchSounds(events, this.soundLookup, this.match.arena.width);
    for (const ev of events) {
      switch (ev.type) {
        case 'hit': {
          const tv = this.towerViews.get(ev.id);
          const sparkMul = this.fx === 'high' ? 1 : this.fx === 'medium' ? 0.5 : 0;
          if (tv) {
            if (Math.random() < 0.5 * sparkMul) this.spark(ev.x, ev.y, 0xfff0c0);
          } else if (Math.random() < 0.25 * sparkMul) {
            this.spark(ev.x, ev.y, 0xffffff);
          }
          if (this.dmgNumbers) this.damageNumber(ev.x, ev.y, ev.amount, !!tv);
          break;
        }
        case 'death': {
          if (ev.kind === 'tower') break;
          this.figures.handleEvent(ev);
          break;
        }
        case 'towerDestroyed': {
          vibrate('heavy');
          if (this.fx !== 'low') this.cameras.main.shake(220, this.fx === 'high' ? 0.006 : 0.003);
          for (let i = 0, n = this.fx === 'high' ? 6 : this.fx === 'medium' ? 3 : 1; i < n; i++) this.puff(ev.x + (Math.random() - 0.5) * 2, ev.y + (Math.random() - 0.5) * 2, 0x8a8496, false, 1.8);
          if (this.mode !== 'survival') this.toast(ev.team === 0 ? 'Dein Turm ist gefallen!' : 'Turm zerstört!');
          break;
        }
        case 'ability': {
          this.figures.handleEvent(ev);
          if (ev.ability === 'erdbeben' && this.fx !== 'low') this.cameras.main.shake(180, this.fx === 'high' ? 0.005 : 0.0025);
          break;
        }
        case 'zoneUnlocked': {
          if (ev.team !== 0) break;
          this.toast('Turm zerstört!\nNeue Platzierungszone!');
          this.flashZone(ev.lane);
          // Vorschau sofort mit der neuen Fläche aktualisieren
          if (this.selected !== null) this.drawPlacementOverlay();
          break;
        }
        case 'spellCast': {
          const ring = this.fxPool.get('fx_ring');
          const d = ev.radius * 2 * this.T;
          const potion = POTIONS[this.match.card(ev.cardId).icon];
          ring.setPosition(this.sx(ev.x), this.sy(ev.y)).setDisplaySize(d, d).setTint(potion?.color ?? 0xffa030).setAlpha(0.8).setDepth(60);
          this.spellMarkers.push({ img: ring, until: this.match.time + ev.delay });
          if (this.match.card(ev.cardId).icon === 'arrowrain') {
            // Pfeilhagel: Pfeile fallen gestaffelt vom Himmel
            this.figures.arrowVolley(ev.x, ev.y, ev.radius, ev.delay);
            break;
          }
          if (potion) {
            // Trank-Flasche fliegt im Bogen vom eigenen Thronturm
            const from = this.throneOf(ev.team);
            this.throwArc(potion.tex, from.x, from.y, ev.x, ev.y, ev.delay, this.T * 0.9, 2.2);
            break;
          }
          const pot = this.fxPool.get('icon_firepot');
          const startY = ev.team === 0 ? this.sy(this.match.arena.height - 2) : this.sy(2);
          pot.setPosition(this.sx(9), startY).setDisplaySize(this.T * 1.6, this.T * 1.6).setDepth(4500);
          this.tweens.add({
            targets: pot,
            x: this.sx(ev.x),
            y: this.sy(ev.y),
            angle: 360,
            duration: ev.delay * 1000,
            onComplete: () => this.fxPool.release(pot),
          });
          break;
        }
        case 'spellHit': {
          const potion = POTIONS[this.match.card(ev.cardId).icon];
          const arrows = this.match.card(ev.cardId).icon === 'arrowrain';
          const lightning = ev.cardId !== 'flammentopf' && !arrows && ev.effect === 'damage';
          if (this.fx !== 'low' && (ev.effect === 'damage' || ev.effect === 'freeze')) this.cameras.main.shake(120, this.fx === 'high' ? 0.004 : 0.002);
          const f = this.fxPool.get('fx_circle');
          const d = ev.radius * 2 * this.T;
          f.setPosition(this.sx(ev.x), this.sy(ev.y)).setDisplaySize(d * 0.5, d * 0.5).setTint(potion?.color ?? (arrows ? 0xc8a060 : 0xff8020)).setAlpha(0.85).setDepth(4400);
          this.tweens.add({ targets: f, displayWidth: d, displayHeight: d, alpha: 0, duration: 380, onComplete: () => this.fxPool.release(f) });
          if (lightning) this.lightning(ev.x, ev.y, ev.radius);
          if (arrows) this.figures.effect('arrows', ev.x, ev.y, ev.radius);
          if (ev.effect === 'freeze') this.figures.effect('ice', ev.x, ev.y, ev.radius);
          if (ev.effect === 'clone') this.figures.effect('clone', ev.x, ev.y, ev.radius);
          break;
        }
        case 'drop': {
          // Koboldfass fliegt im Bogen, Zielmarkierung bis zum Aufprall
          const ring = this.fxPool.get('fx_ring');
          const d = this.T * 2.2;
          ring.setPosition(this.sx(ev.x), this.sy(ev.y)).setDisplaySize(d, d).setTint(ev.team === 0 ? 0x5aa8ff : 0xff5a4a).setAlpha(0.8).setDepth(60);
          this.spellMarkers.push({ img: ring, until: ev.at + ev.delay });
          const img = this.fxPool.get('proj_keg');
          img.setDisplaySize(this.T * 1.15, this.T * 1.15 * (img.frame.height / img.frame.width)).setDepth(4500);
          const shadow = this.fxPool.get('fx_circle');
          shadow.setTint(0x000000).setAlpha(0.25).setDisplaySize(this.T * 0.8, this.T * 0.34).setDepth(95);
          this.kegs.push({ img, shadow, fx: ev.fromX, fy: ev.fromY, tx: ev.x, ty: ev.y, t0: ev.at, t1: ev.at + ev.delay });
          this.updateKegs(0);
          break;
        }
        case 'dropSpawn':
          this.figures.jumpOut(ev.ids, ev.x, ev.y);
          break;
        case 'crash': {
          // Heißluftballon schlägt auf
          if (this.fx !== 'low') this.cameras.main.shake(160, this.fx === 'high' ? 0.005 : 0.0025);
          this.puff(ev.x, ev.y, 0xff8a3a, false, 1.6, false);
          this.figures.effect('crash', ev.x, ev.y, ev.radius);
          break;
        }
        case 'dropLand':
          this.puff(ev.x, ev.y, 0x9a7a52, false, 1.2, false);
          this.figures.effect('keg', ev.x, ev.y);
          break;
        case 'emerge':
          this.figures.effect('emerge', ev.x, ev.y);
          break;
        case 'reveal': {
          const e = this.match.entities.find((u) => u.id === ev.id);
          if (e) this.figures.effect('reveal', e.x, e.y);
          break;
        }
        case 'clone': {
          const e = this.match.entities.find((u) => u.id === ev.id);
          if (e) this.figures.effect('clone', e.x, e.y);
          break;
        }
        case 'cardPlayed': {
          if (ev.team === 1) {
            const card = this.match.card(ev.cardId);
            const ic = this.fxPool.get(`icon_${card.icon}`);
            ic.setPosition(this.sx(ev.x), this.sy(ev.y) - this.T).setDisplaySize(this.T * 1.4, this.T * 1.4).setAlpha(0.9).setDepth(4600);
            this.tweens.add({ targets: ic, alpha: 0, y: ic.y - this.T, duration: 900, onComplete: () => this.fxPool.release(ic) });
          }
          break;
        }
        case 'overtime':
          this.toast('Verlängerung!\nDer erste zerstörte Turm gewinnt.');
          playSound('wave');
          break;
        case 'waveStart':
          this.toast(`Welle ${ev.wave}`);
          playSound('wave');
          vibrate('medium');
          break;
        default:
          break;
      }
    }
  }

  /** Schadenszahl über dem Ziel (Objekte werden wiederverwendet). */
  private damageNumber(x: number, y: number, amount: number, tower: boolean): void {
    const n = Math.round(amount);
    if (n <= 0) return;
    let d = this.dmgPool[this.dmgNext];
    if (!d) {
      const t = txt(this, 0, 0, '', 18, '#ffffff', { stroke: true }).setDepth(5500);
      d = { t, life: 0 };
      this.dmgPool[this.dmgNext] = d;
    }
    this.dmgNext = (this.dmgNext + 1) % 24;
    d.life = 0.7;
    d.t
      .setText(String(n))
      .setColor(tower ? '#ffd877' : '#ffffff')
      .setPosition(this.sx(x) + (Math.random() - 0.5) * 16, this.sy(y) - this.T * 0.6)
      .setAlpha(1)
      .setVisible(true);
  }

  private updateDamageNumbers(dt: number): void {
    const step = this.halted ? 0 : Math.min(dt, 0.1);
    for (const d of this.dmgPool) {
      if (d.life <= 0) continue;
      d.life -= step;
      if (d.life <= 0) {
        d.t.setVisible(false);
        continue;
      }
      d.t.y -= step * 40;
      d.t.setAlpha(Math.min(1, d.life / 0.35));
    }
  }

  private spark(x: number, y: number, tint: number): void {
    const s = this.fxPool.get('fx_star');
    s.setPosition(this.sx(x) + (Math.random() - 0.5) * 10, this.sy(y) + (Math.random() - 0.5) * 10)
      .setDisplaySize(this.T * 0.7, this.T * 0.7)
      .setTint(tint)
      .setDepth(4300);
    this.tweens.add({ targets: s, alpha: 0, scale: s.scale * 0.3, duration: 160, onComplete: () => this.fxPool.release(s) });
  }

  /** Thronturm eines Teams (Abwurfpunkt für Tränke und Fässer). */
  private throneOf(team: 0 | 1): { x: number; y: number } {
    const t = this.match.entities.find((e) => e.kind === 'tower' && e.team === team && e.towerRole === 'throne');
    return t ? { x: t.x, y: t.y } : { x: this.match.arena.width / 2, y: team === 0 ? this.match.arena.height - 2 : 2 };
  }

  /** Wurf im Bogen (Feldkoordinaten), Bild aus dem Pool. */
  /** Fässer im Flug: höherer Bogen, Drehung, Funkenschweif; landen exakt zur Landezeit der Simulation. */
  private updateKegs(dt: number): void {
    if (!this.kegs.length) return;
    const kc = getEffectsConfig().keg;
    const now = this.match.time;
    this.kegs = this.kegs.filter((k) => {
      const p = kegFlightProgress(k.t0, k.t1, now);
      if (p >= 1) {
        this.fxPool.release(k.img);
        this.fxPool.release(k.shadow);
        return false;
      }
      const wx = k.fx + (k.tx - k.fx) * p;
      const wy = k.fy + (k.ty - k.fy) * p;
      const h = Math.sin(Math.PI * p) * kc.arcHeight;
      k.img.setPosition(this.sx(wx), this.sy(wy) - h * this.T).setRotation(p * Math.PI * 2 * kc.spins);
      k.shadow.setPosition(this.sx(wx), this.sy(wy) + this.T * 0.3).setAlpha(0.12 + 0.18 * (1 - Math.sin(Math.PI * p)));
      if (dt > 0) this.figures.fire.sim.trail('keg', wx, wy, h, dt);
      return true;
    });
  }

  private throwArc(tex: string, fx: number, fy: number, tx: number, ty: number, dur: number, size: number, height: number): void {
    const img = this.fxPool.get(tex);
    img.setDisplaySize(size, size * (img.frame.height / img.frame.width)).setDepth(4500);
    const shadow = this.fxPool.get('fx_circle');
    shadow.setTint(0x000000).setAlpha(0.25).setDisplaySize(size * 0.7, size * 0.3).setDepth(95);
    const x0 = this.sx(fx);
    const y0 = this.sy(fy);
    const x1 = this.sx(tx);
    const y1 = this.sy(ty);
    const h = height * this.T;
    const place = (k: number) => {
      const gx = x0 + (x1 - x0) * k;
      const gy = y0 + (y1 - y0) * k;
      img.setPosition(gx, gy - Math.sin(Math.PI * k) * h).setRotation(k * Math.PI * 2);
      shadow.setPosition(gx, gy + size * 0.3);
    };
    place(0);
    const st = { k: 0 };
    this.tweens.add({
      targets: st,
      k: 1,
      duration: dur * 1000,
      onUpdate: () => place(st.k),
      onComplete: () => {
        this.fxPool.release(img);
        this.fxPool.release(shadow);
      },
    });
  }

  /** Blitztrank: einige Blitze schlagen im Wirkungsbereich ein. */
  private lightning(x: number, y: number, radius: number): void {
    const n = this.fx === 'high' ? 4 : this.fx === 'medium' ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random();
      const r = i === 0 ? 0 : radius * (0.35 + Math.random() * 0.4);
      const bx = this.sx(x + Math.cos(a) * r);
      const by = this.sy(y + Math.sin(a) * r);
      const b = this.fxPool.get('fx_bolt');
      const h = this.T * 4;
      b.setOrigin(0.5, 1).setDisplaySize(h * 0.38, h).setPosition(bx, by).setDepth(4450).setBlendMode(Phaser.BlendModes.ADD).setAlpha(1);
      this.tweens.add({ targets: b, alpha: 0, delay: i * 40, duration: 260, onComplete: () => this.fxPool.release(b) });
    }
    this.figures.effect('lightning', x, y, radius);
  }

  private puff(x: number, y: number, tint: number, flying: boolean, scale = 1, skull = true): void {
    const p = this.fxPool.get('fx_circle');
    const d = this.T * 0.8 * scale;
    p.setPosition(this.sx(x), this.sy(y) - (flying ? this.T * 0.5 : 0)).setDisplaySize(d, d).setTint(tint).setAlpha(0.8).setDepth(4200);
    this.tweens.add({ targets: p, displayWidth: d * 2.2, displayHeight: d * 2.2, alpha: 0, duration: 380, onComplete: () => this.fxPool.release(p) });
    if (this.fx === 'low' || !skull) return;
    const sk = this.fxPool.get('icon_skull');
    sk.setPosition(this.sx(x), this.sy(y)).setDisplaySize(this.T * 0.7 * scale, this.T * 0.7 * scale).setAlpha(0.9).setDepth(4210);
    this.tweens.add({ targets: sk, y: sk.y - this.T, alpha: 0, duration: 600, onComplete: () => this.fxPool.release(sk) });
  }

  private unitSize(radius: number, building: boolean): number {
    return building ? radius * 2 * this.T * 1.35 : Math.max(26, radius * 2 * this.T * 1.35);
  }

  // ---------- Darstellung ----------

  private render(realDt: number): void {
    const m = this.match;
    this.bars.clear();

    for (const e of m.entities) if (e.kind === 'tower') this.renderTower(e);
    this.figures.render(m, realDt);
    this.updateKegs(realDt);

    // Geschosse
    const liveP = new Set<number>();
    for (const p of m.projectiles) {
      if (!p.alive || this.figures.ownsProjectile(p)) continue;
      liveP.add(p.id);
      let img = this.projViews.get(p.id);
      if (!img) {
        let tex = 'proj_tower';
        if (p.visual === 'armbrustschuetzin' || p.visual === 'armbrustschuetze' || p.visual === 'knochenturm') tex = 'proj_bolt';
        else if (p.visual === 'bogenschuetzin') tex = 'proj_arrow';
        else if (p.visual === 'speerwerfer') tex = 'proj_spear';
        else if (p.visual === 'luftabwehrturm') tex = 'proj_flak';
        img = this.projPool.get(tex);
        const s = this.T * 0.5;
        if (tex === 'proj_spear') img.setDisplaySize(s * 1.6, s * 0.55).setDepth(4000);
        else img.setDisplaySize(s, s).setDepth(4000);
        if (tex === 'proj_flak') img.setBlendMode(Phaser.BlendModes.ADD);
        if (tex === 'proj_tower') img.setTint(p.team === 0 ? 0x9cd0ff : 0xffb0a0);
        this.projViews.set(p.id, img);
      }
      img.setPosition(this.sx(p.x), this.sy(p.y) - this.T * 0.3);
      img.setRotation(Math.atan2(p.ty - p.y, p.tx - p.x));
    }
    for (const [id, img] of this.projViews) {
      if (!liveP.has(id)) {
        this.projPool.release(img);
        this.projViews.delete(id);
      }
    }

    // Zauber-Markierungen
    this.spellMarkers = this.spellMarkers.filter((s) => {
      if (m.time >= s.until || m.result) {
        this.fxPool.release(s.img);
        return false;
      }
      s.img.setAlpha(0.5 + 0.4 * Math.sin(m.time * 20));
      return true;
    });

    this.renderHud();
  }

  private renderTower(e: Entity): void {
    const tv = this.towerViews.get(e.id);
    if (!tv) return;
    if (e.frozen > 0 && e.alive) {
      if (!tv.ice) tv.ice = this.fxPool.get('fx_icecrust');
      tv.ice.setPosition(tv.img.x, tv.img.y + tv.size * 0.1).setDisplaySize(tv.size * 0.9, tv.size * 0.9).setDepth(tv.img.depth + 1).setAlpha(0.85);
    } else if (tv.ice) {
      this.fxPool.release(tv.ice);
      tv.ice = null;
    }
    if (!e.alive) {
      if (!tv.destroyed) {
        tv.destroyed = true;
        tv.img.setTexture('rubble').setDisplaySize(tv.size * 0.9, tv.size * 0.9).clearTint();
        tv.hpText.setVisible(false);
      }
      return;
    }
    if (this.fx !== 'low' && this.match.time - e.lastHitAt < 0.07) tv.img.setTintFill(0xffffff);
    else if (e.frozen > 0) tv.img.setTint(0x86c4ff);
    else if (!e.active) tv.img.setTint(0xb0b0b0);
    else tv.img.clearTint();
    const x = this.sx(e.x);
    const by = e.team === 0 ? this.sy(e.y) - tv.size / 2 - 8 : this.sy(e.y) + tv.size / 2 + 2;
    const bw = tv.size * 0.9;
    if (this.hpAlways || e.hp < e.maxHp) {
      this.bars.fillStyle(0x000000, 0.75);
      this.bars.fillRect(x - bw / 2 - 2, by - 2, bw + 4, 10);
      this.bars.fillStyle(e.team === 0 ? 0x5aa8ff : 0xff5a4a, 1);
      this.bars.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 6);
    }
    const hp = Math.ceil(e.hp);
    if (hp !== tv.lastHp) {
      tv.lastHp = hp;
      tv.hpText.setText(String(hp));
    }
  }

  private renderHud(): void {
    const m = this.match;
    const p = m.players[0];
    // Mana-Leiste
    const g = this.manaG;
    g.clear();
    const x0 = 100;
    const x1 = W - 12;
    const y0 = H - 50;
    const bh = 30;
    const seg = (x1 - x0) / 10;
    g.fillStyle(C.manaDark, 1);
    g.fillRoundedRect(x0, y0, x1 - x0, bh, 8);
    const v = p.mana.value;
    g.fillStyle(C.mana, 1);
    if (v > 0) g.fillRoundedRect(x0, y0, Math.max(10, (x1 - x0) * (v / 10)), bh, 8);
    g.fillStyle(0xffffff, 0.18);
    if (v > 0) g.fillRect(x0 + 4, y0 + 3, Math.max(0, (x1 - x0) * (v / 10) - 8), 6);
    g.lineStyle(2, 0x000000, 0.6);
    for (let i = 1; i < 10; i++) g.lineBetween(x0 + i * seg, y0, x0 + i * seg, y0 + bh);
    g.lineStyle(2, 0xe0b0ff, 0.8);
    g.strokeRoundedRect(x0, y0, x1 - x0, bh, 8);
    this.manaText.setText(String(p.mana.whole));
    const mult = m.currentManaMultiplier;
    this.manaMult.setText(mult > 1.01 ? `Mana x${Math.round(mult * 10) / 10}` : '');

    // Handkarten: ausgegraut ohne genug Mana
    this.handViews.forEach((hv, i) => hv.setAffordable(p.mana.canAfford(m.card(p.deck.hand[i]).cost)));

    // Musik: Endphase in der letzten Minute (Doppel-Mana) und in der Verlängerung
    const timed = m.modeDef.timed && this.mode !== 'practice' && this.mode !== 'survival';
    setMusicIntense(!this.ended && (m.phase === 'overtime' || (timed && m.timeRemaining <= getMusicConfig().intenseFromSecondsLeft)));

    // Zeit und Kronen
    if (this.mode === 'survival') {
      const w = m.waves!;
      const sec = Math.ceil(w.nextWaveIn);
      if (sec !== this.lastSecond) {
        this.lastSecond = sec;
        this.timerText.setText(w.wave === 0 ? 'Vorbereitung' : `Welle ${w.wave}`);
        this.subText.setText(w.wave === 0 ? `Erste Welle in ${sec} s` : `Überstanden: ${w.cleared} · Rekord: ${loadSave().stats.survivalBest}`);
        this.crownTexts[0].setText(formatTime(m.time));
      }
    } else if (this.mode === 'practice') {
      const sec = Math.floor(m.time);
      if (sec !== this.lastSecond) {
        this.lastSecond = sec;
        this.timerText.setText('Übung');
        this.subText.setText('kein Zeitlimit');
        this.crownTexts[0].setText(formatTime(m.time));
      }
    } else {
      const rem = m.timeRemaining;
      const sec = Math.ceil(rem);
      if (sec !== this.lastSecond) {
        this.lastSecond = sec;
        this.timerText.setText(formatTime(rem));
        const ot = m.phase === 'overtime';
        this.setTimeState(ot ? 'ot' : rem <= 30 ? 'warn' : 'normal');
        this.timerText.setColor(ot ? '#ffa040' : rem <= 30 ? '#ff8a7a' : rem <= 60 ? '#ffd070' : C.text);
        this.subText.setText(ot ? 'Verlängerung' : rem <= 60 ? 'Doppeltes Mana!' : this.actx ? `Arena ${this.actx.map}: ${arenaName(this.actx.map)}` : `Bot: ${m.config.balance.bot[this.difficulty].name}`);
      }
      if (this.actx) {
        this.crownTexts[0].setText(String(m.players[0].crowns));
        this.crownTexts[1].setText(String(m.players[1].crowns));
      } else {
        this.crownTexts[0].setText(`Du: ${m.players[0].crowns}`);
        this.crownTexts[1].setText(`Bot: ${m.players[1].crowns}`);
      }
    }
  }

  private toast(msg: string): void {
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(msg).setAlpha(1).setScale(0.8);
    this.tweens.add({ targets: this.toastText, scale: 1, duration: 150 });
    this.tweens.add({ targets: this.toastText, alpha: 0, delay: 1300, duration: 500 });
  }

  // ---------- Ende ----------

  private finish(): void {
    this.ended = true;
    this.chatUi?.setShown(false);
    this.heroHud?.setShown(false);
    this.deselect();
    const r = this.match.result!;
    musicStinger(r.winner === 0 ? 'victory' : 'defeat');
    // Bot sagt am Ende meist "Good Game" oder "Well Played" (rein kosmetisch)
    this.chat.end(r.winner, this.chatNow());
    // Statistik pro Map (alle Modi zusammen): genau einmal je Match
    mapPrefs().record(this.mapNo, r.winner === 0, this.matchToken);
    if (this.actx) return this.finishArena();
    const save = loadSave();
    let newRecord = false;
    if (this.mode === 'survival') {
      const waves = r.wavesSurvived ?? 0;
      if (waves > save.stats.survivalBest) {
        save.stats.survivalBest = waves;
        newRecord = true;
      }
    } else if (this.mode !== 'practice') {
      save.stats.games++;
      if (r.winner === 0) save.stats.wins++;
      else if (r.winner === 1) save.stats.losses++;
      else save.stats.draws++;
    }
    persist();
    const win = r.winner === 0;
    let banner = 'Unentschieden';
    if (this.mode === 'survival') banner = `${r.wavesSurvived ?? 0} Wellen überstanden`;
    else if (r.winner === 0) banner = 'Sieg!';
    else if (r.winner === 1) banner = 'Niederlage';
    playSound(win || this.mode === 'survival' ? 'win' : r.winner === 1 ? 'lose' : 'click');
    vibrate(win ? 'success' : 'error');
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(banner).setAlpha(1).setScale(1.3).setFontSize(48);
    // Münzen: vor der Anzeige des Ergebnisses gutschreiben (genau einmal pro Match)
    const reward = this.payReward(
      computeReward({ mode: this.mode, difficulty: this.difficulty, winner: r.winner, surrendered: !!r.surrendered, wavesSurvived: r.wavesSurvived }),
    );
    const data: ResultData = { result: r, mode: this.mode, difficulty: this.difficulty, newRecord, reward };
    this.time.delayedCall(1800, () => this.scene.start('Result', data));
  }

  /** Münzen gutschreiben und speichern; liefert die tatsächlich vergebene Belohnung. */
  private payReward(r: Reward): Reward {
    const paid = progression().award(this.matchToken, r.total);
    return paid === r.total ? r : { total: paid, lines: paid > 0 ? r.lines : [] };
  }

  /** Ende einer Arena- oder Turnier-Map: Wertung eintragen, Marker löschen, Ergebnis zeigen. Alte Statistik bleibt unberührt. */
  private finishArena(): void {
    const ctx = this.actx!;
    const r = this.match.result!;
    const outcome: Outcome = r.winner === 0 ? 'win' : r.winner === 1 ? 'loss' : 'draw';
    const svc = arena();
    // Marker zuerst löschen, damit die Map niemals doppelt zählt
    svc.markEnd();
    const data: ArenaResultData = { ctx, outcome, rated: null, decided: true, seriesWon: false, champion: false, eliminated: false };
    if (ctx.kind === 'ladder') {
      data.rated = svc.recordLadder(ctx.opponent.id, ctx.opponent.name, ctx.opponent.elo, outcome);
      data.seriesWon = outcome === 'win';
    } else if (outcome !== 'draw') {
      // Unentschieden im Turnier: die Map wird wiederholt (keine Wertung)
      const res = svc.recordTournamentMap(outcome === 'win');
      data.rated = res.rated;
      data.decided = res.outcome.decided;
      data.seriesWon = res.outcome.won;
      data.champion = !!res.trophy;
      data.eliminated = res.outcome.decided && !res.outcome.won;
      data.series = { bestOf: res.outcome.series.bestOf, maps: [...res.outcome.series.maps], winners: [...res.outcome.series.winners] };
    } else data.decided = false;
    data.reward = this.payReward(
      computeReward({
        mode: 'duel',
        difficulty: this.difficulty,
        winner: r.winner,
        surrendered: !!r.surrendered,
        arena: {
          kind: ctx.kind,
          arena: arenaOf(ctx.player.elo),
          seriesWon: ctx.kind === 'tournament' && data.decided && data.seriesWon,
          champion: data.champion,
          prestige: ctx.tournament?.prestige,
        },
      }),
    );
    const win = outcome === 'win';
    playSound(win ? 'win' : outcome === 'loss' ? 'lose' : 'click');
    vibrate(win ? 'success' : 'error');
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(win ? 'Sieg!' : outcome === 'loss' ? 'Niederlage' : 'Unentschieden').setAlpha(1).setScale(1.3).setFontSize(48);
    this.time.delayedCall(1800, () => this.scene.start('ArenaResult', data));
  }
}
