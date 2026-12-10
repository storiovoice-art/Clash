import Phaser from 'phaser';
// Kartensammlung: alle Karten mit ihren Werten (nur ansehen).
// Einheiten-Karten zeigen ihre animierte Figur; Antippen öffnet die Figuren-Vorschau.
import { getConfig } from '../../logic/config';
import type { CardDef } from '../../logic/types';
import { M } from '../art';
import { createFilterBar, defaultFilterState, FILTER_BAR_HEIGHT, type FilterState } from '../cardFilterBar';
import { cardStatRows, cardTypeName, filterCards } from '../cardInfo';
import { createCardView, type CardView } from '../cardView';
import { FigurePlayer, type PreviewMode } from '../figurePreview';
import { FIGURES } from '../figures';
import { bakeFigure, figureFrameName } from '../figures/bake';
import { phaseOffset } from '../figures/timing';
import { menuButton, menuPanel, MenuBase, mtxt, ScrollArea, type MenuButton } from '../menuUi';
import { loadSave } from '../storage';
import { H, RENDER_SCALE, W } from '../ui';
import { coinChip, formatCoins, type CoinChip } from '../coinUi';
import { progression } from '../progressStorage';
import { getProgressionConfig, heroDef } from '../../logic/progress/progressionConfig';
import { cardStatsAt } from '../../logic/progress/levels';
import { playSound } from '../sound';
import { vibrate } from '../native';

/** Figurengröße (px für 100 Figuren-Einheiten) auf der Karte und in der Detailansicht. */
const CARD_FIG = 78;
const DETAIL_FIG = 150;
/** Oberkante des Scrollbereichs (darüber: Überschrift und Filterleisten). */
const TOP = 134 + FILTER_BAR_HEIGHT;

interface Row {
  card: CardDef;
  y0: number;
  y1: number;
  h: number;
  cont: Phaser.GameObjects.Container;
  view: CardView;
  typ: Phaser.GameObjects.Text;
  /** Wert-Texte der Werte-Zeilen (werden nach einem Upgrade aktualisiert) */
  values: Phaser.GameObjects.Text[];
}

interface Detail {
  root: Phaser.GameObjects.Container;
  players: FigurePlayer[];
  stars: Phaser.GameObjects.Image[];
  starLife: number[];
  keys: string[];
  opened: number;
  buttons: Partial<Record<PreviewMode, MenuButton>>;
  info: Phaser.GameObjects.Text | null;
  card: CardDef;
  /** Level-Bereich (wird nach einem Upgrade neu aufgebaut) */
  levelBox: Phaser.GameObjects.Container;
  levelTop: number;
  changed: boolean;
  /** Bodenpunkte der beiden Vorschau-Figuren (für Heldenkrone und Fähigkeits-Vorschau) */
  figSpots: { x: number; y: number; img: Phaser.GameObjects.Image }[];
  heroDecor: Phaser.GameObjects.Container;
  /** Aura unter den Figuren */
  heroUnder: Phaser.GameObjects.Container;
}

function listKey(unitId: string): string {
  return `figp_${unitId}`;
}

export class CollectionScene extends MenuBase {
  private area!: ScrollArea;
  private rows: Row[] = [];
  private listPlayers: FigurePlayer[] = [];
  private bakeQueue: Row[] = [];
  private detail: Detail | null = null;
  private low = false;
  private filter: FilterState = defaultFilterState();
  private coins!: CoinChip;

  constructor() {
    super('Collection');
  }

  create(): void {
    this.initMenu();
    const cfg = getConfig();
    this.low = loadSave().settings.effects === 'low';
    this.rows = [];
    this.listPlayers = [];
    this.bakeQueue = [];
    this.detail = null;
    const area = new ScrollArea(this, 0, TOP, W, H - TOP);
    this.area = area;
    const x0 = 30;
    const w = W - 60;
    for (const card of cfg.cards) {
      const y = 0;
      const items: Phaser.GameObjects.GameObject[] = [];
      const name = mtxt(this, x0 + 170, y + 30, card.name, 28, M.goldLight, { origin: [0, 0.5] });
      const typ = mtxt(this, x0 + 170, y + 64, this.typeLine(card), 18, M.violetLight, { origin: [0, 0.5] });
      const desc = mtxt(this, x0 + 170, y + 86, card.description, 17, M.text, { origin: [0, 0], wrap: w - 196, align: 'left', bold: false });
      const view = createCardView(this, x0 + 84, y + 96, 128, 148, card);
      view.setLevel(progression().level(card.id), progression().isHero(card.id));
      let sy = Math.max(y + 204, desc.y + desc.height + 14);
      const rows = cardStatRows(card, progression().level(card.id));
      const statObjs: Phaser.GameObjects.GameObject[] = [];
      const values: Phaser.GameObjects.Text[] = [];
      rows.forEach(([k, v], i) => {
        const col = i % 2;
        const r = Math.floor(i / 2);
        const sx = x0 + 24 + col * 316;
        const yy = sy + r * 32;
        statObjs.push(mtxt(this, sx, yy, k, 17, M.textDim, { origin: [0, 0.5], bold: false }));
        const vt = mtxt(this, sx + 290, yy, v, 18, M.text, { origin: [1, 0.5] });
        statObjs.push(vt);
        values.push(vt);
      });
      sy += Math.ceil(rows.length / 2) * 32;
      const h = sy - y + 2;
      const bg = menuPanel(this, x0, y, w, h, false, 0.86);
      items.push(bg, view, name, typ, desc, ...statObjs);
      const cont = this.add.container(0, 0, items);
      area.add(cont);
      const row = { card, y0: 0, y1: h, h, cont, view, typ, values };
      this.rows.push(row);
      if (card.unit && FIGURES[card.unit]) this.bakeQueue.push(row);
    }
    this.layout();

    // Überschrift und Filterleiste liegen über dem Scrollbereich
    const top = this.add.graphics();
    top.fillStyle(0x050817, 0.94);
    top.fillRect(0, 0, W, TOP - 8);
    top.fillGradientStyle(0x050817, 0x050817, 0x050817, 0x050817, 0.94, 0.94, 0, 0);
    top.fillRect(0, TOP - 8, W, 14);
    this.header('Kartensammlung');
    mtxt(this, W / 2, 104, `${cfg.cards.length} Karten · Antippen für Vorschau und Verbessern`, 16, M.textDim, { bold: false });
    createFilterBar(this, 150, this.filter, () => this.layout());
    this.coins = coinChip(this, W - 18, 66);

    this.events.once('shutdown', () => this.closeDetail());

    // Antippen einer Einheiten-Karte (nicht beim Wischen)
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.detail || this.leaving || !this.area.enabled) return;
      if (Phaser.Math.Distance.Between(p.downX, p.downY, p.upX, p.upY) > 14 * RENDER_SCALE) return;
      const wp = this.cameras.main.getWorldPoint(p.x, p.y);
      if (wp.y < TOP) return;
      const ly = wp.y - this.area.content.y;
      const row = this.rows.find((r) => r.cont.visible && ly >= r.y0 && ly <= r.y1);
      if (row) this.openDetail(row.card);
    });
  }

  /** Sichtbare Karten nach Filter und Sortierung untereinander anordnen. */
  private layout(): void {
    const cfg = getConfig();
    const prog = progression();
    const shown = filterCards(cfg.cards, this.filter.filter, this.filter.byCost, {
      levelOf: (id) => prog.level(id),
      levelFilter: this.filter.levelFilter,
      byLevel: this.filter.byLevel,
    });
    const byId = new Map(this.rows.map((r) => [r.card.id, r]));
    for (const r of this.rows) r.cont.setVisible(false);
    let y = 6;
    for (const card of shown) {
      const r = byId.get(card.id)!;
      r.cont.setVisible(true).setY(y);
      r.y0 = y;
      r.y1 = y + r.h;
      y += r.h + 16;
    }
    this.area.setContentHeight(y + 20);
    this.area.scrollToTop();
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(0.1, delta / 1000);
    // Figuren der Karten nach und nach vorzeichnen (eine pro Bild, damit nichts ruckelt)
    const next = this.bakeQueue.shift();
    if (next) this.addCardFigures(next);
    if (!this.detail) for (const p of this.listPlayers) p.update(dt);
    else this.updateDetail(dt);
  }

  private addCardFigures(row: Row): void {
    const cfg = getConfig();
    const unitId = row.card.unit!;
    const def = FIGURES[unitId];
    const unit = cfg.units[unitId];
    const key = listKey(unitId);
    // Vorderansicht in Spielerfarbe, nur Stehen
    bakeFigure(this, def, { key, team: 0, view: 'front', cellPx: Math.ceil(CARD_FIG * def.cell * RENDER_SCALE), anims: ['idle'] });
    if (!this.textures.exists(key)) return;
    const count = Math.max(1, Math.min(3, row.card.count ?? 1));
    // Aufstellung: hinten zuerst
    const spots: [number, number, number][] =
      count === 1 ? [[0, 6, 1]] : count === 2 ? [[-22, 2, 0.78], [22, 10, 0.78]] : [[0, -10, 0.64], [-26, 12, 0.64], [26, 14, 0.64]];
    const fhd = cfg.balance.match.firstHitDelayFactor;
    spots.forEach(([dx, dy, s], i) => {
      const img = this.add.image(dx, -148 * 0.06 + dy, key, figureFrameName('idle', 0));
      img.setScale((CARD_FIG * s * def.cell) / img.frame.width);
      row.view.addAt(img, 2 + i);
      this.listPlayers.push(new FigurePlayer(img, def, unit, fhd, phaseOffset(i * 31 + unitId.length), this.low));
    });
    row.view.setIconVisible(false);
  }

  // ---------- Figuren-Vorschau ----------

  private typeLine(card: CardDef): string {
    const p = progression();
    const hero = p.isHero(card.id) ? ' · Held' : '';
    return `${cardTypeName(card)} · ${card.cost} Mana · Level ${p.level(card.id)}${hero}`;
  }

  private openDetail(card: CardDef): void {
    const cfg = getConfig();
    const unitId = card.unit ?? null;
    const def = unitId ? FIGURES[unitId] : undefined;
    const unit = unitId ? cfg.units[unitId] : undefined;
    const fhd = cfg.balance.match.firstHitDelayFactor;
    this.area.enabled = false;

    const root = this.add.container(0, 0).setDepth(9000);
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x02030a, 0.8).setInteractive();
    shade.on('pointerup', () => {
      if (this.detail && performance.now() - this.detail.opened > 250) this.closeDetail();
    });
    const px = 30;
    const py = 100;
    const pw = W - 60;
    const ph = 1140;
    const panel = menuPanel(this, px, py, pw, ph, true, 0.97);
    const block = this.add.zone(px + pw / 2, py + ph / 2, pw, ph).setInteractive();
    const heroUnder = this.add.container(0, 0);
    root.add([shade, panel, block, heroUnder]);
    root.add(mtxt(this, W / 2, py + 46, card.name, 34, M.goldLight, { title: true }));
    root.add(mtxt(this, W / 2, py + 84, `${cardTypeName(card)} · ${card.cost} Mana`, 18, M.textDim, { bold: false }));
    // Münzstand bleibt über dem Panel sichtbar
    const chip = this.coins;
    chip.setDepth(9001);

    const players: FigurePlayer[] = [];
    const stars: Phaser.GameObjects.Image[] = [];
    const keys: string[] = [];
    const figSpots: Detail['figSpots'] = [];
    const buttons: Partial<Record<PreviewMode, MenuButton>> = {};
    let info: Phaser.GameObjects.Text | null = null;
    if (def && unit && unitId) {
      const groundY = py + 230;
      const cellPx = Math.ceil(DETAIL_FIG * def.cell * 1.15);
      const sides: { team: 0 | 1; view: 'front' | 'back'; x: number; label: string; color: string; flip: boolean }[] = [
        { team: 0, view: 'back', x: W / 2 - 150, label: 'Du (blau)', color: '#9cc8ff', flip: false },
        { team: 1, view: 'front', x: W / 2 + 150, label: 'Gegner (rot)', color: '#ffb0a6', flip: true },
      ];
      for (const s of sides) {
        const key = `figd_${unitId}_${s.team}`;
        bakeFigure(this, def, { key, team: s.team, view: s.view, cellPx });
        keys.push(key);
        const lift = unit.flying ? DETAIL_FIG * 0.35 : 0;
        const base = this.add.image(s.x, groundY + DETAIL_FIG * (unit.flying ? 0.22 : 0.36) + lift, `fig_base_${s.team}`);
        base.setDisplaySize(DETAIL_FIG * (unit.flying ? 0.85 : 1.05), DETAIL_FIG * (unit.flying ? 0.38 : 0.48));
        const img = this.add.image(s.x, groundY, key, figureFrameName('idle', 0));
        img.setScale((DETAIL_FIG * def.cell) / img.frame.width).setFlipX(s.flip);
        const star = this.add.image(0, 0, 'fx_star').setVisible(false).setTint(0xfff2c0).setBlendMode(Phaser.BlendModes.ADD);
        root.add([base, img, star]);
        root.add(mtxt(this, s.x, groundY + DETAIL_FIG * 0.72 + lift, s.label, 20, s.color));
        players.push(new FigurePlayer(img, def, unit, fhd, s.team * 0.37, this.low));
        stars.push(star);
        figSpots.push({ x: s.x, y: groundY + lift * 0, img });
      }
      const labels: [PreviewMode, string][] = [
        ['idle', 'Stehen'],
        ['walk', 'Laufen'],
        ['attack', 'Angriff'],
        ['death', 'Tod'],
      ];
      const bw = 138;
      const gap = 14;
      const bx0 = W / 2 - (labels.length * bw + (labels.length - 1) * gap) / 2 + bw / 2;
      labels.forEach(([mode, label], i) => {
        const b = menuButton(this, bx0 + i * (bw + gap), py + 410, bw, 60, label, () => this.setDetailMode(mode), { size: 21 });
        if (mode === 'walk' && !def.anims.walk) b.setEnabled(false);
        buttons[mode] = b;
        root.add(b);
      });
      info = mtxt(this, W / 2, py + 466, '', 17, M.textDim, { bold: false, wrap: pw - 60 });
      root.add(info);
    } else {
      // Zauber und Karten ohne Figur: großes Kartensymbol und Beschreibung
      const icon = this.add.image(W / 2, py + 240, `icon_${card.icon}`).setDisplaySize(220, 220);
      root.add(icon);
      this.tweens.add({ targets: icon, y: py + 230, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      root.add(mtxt(this, W / 2, py + 420, card.description, 18, M.text, { bold: false, wrap: pw - 80 }));
    }

    const levelTop = py + 510;
    // Heldenschmuck (Aura unter, Krone über den Figuren) liegt in einem eigenen Container
    const heroDecor = this.add.container(0, 0);
    root.add(heroDecor);
    const levelBox = this.add.container(0, 0);
    root.add(levelBox);
    root.add(menuButton(this, W / 2, py + ph - 56, 260, 72, 'Schließen', () => this.closeDetail(), { size: 24 }));

    this.detail = { root, players, stars, starLife: [0, 0], keys, opened: performance.now(), buttons, info, card, levelBox, levelTop, changed: false, figSpots, heroDecor, heroUnder };
    this.refreshHeroDecor();
    this.buildLevelBox(chip, false);
    if (players.length) this.setDetailMode('idle');
    root.setAlpha(0);
    this.tweens.add({ targets: root, alpha: 1, duration: 160 });
  }

  /** Level-Bereich: Stufenleiste, Vergleich aktuell → nächste Stufe, Kosten und "Verbessern". */
  private buildLevelBox(chip: CoinChip, justUpgraded: boolean): void {
    const d = this.detail!;
    const box = d.levelBox;
    box.removeAll(true);
    const cfg = getConfig();
    const pc = getProgressionConfig();
    const prog = progression();
    const card = d.card;
    const lv = prog.level(card.id);
    const max = pc.levels.max;
    const top = d.levelTop;
    const x0 = 70;
    const x1 = W - 70;

    const lvText = mtxt(this, x0, top + 10, `Level ${lv}`, 30, lv >= max ? M.goldLight : M.text, { origin: [0, 0.5], title: true });
    box.add(lvText);
    box.add(mtxt(this, x1, top + 10, `von ${max}`, 18, M.textDim, { origin: [1, 0.5], bold: false }));
    // Stufenleiste
    const g = this.add.graphics();
    const segW = (x1 - x0 - (max - 1) * 6) / max;
    for (let i = 0; i < max; i++) {
      const sx = x0 + i * (segW + 6);
      const on = i < lv;
      g.fillStyle(on ? (lv >= max ? 0xf2c14e : 0x7d5ce0) : 0x1a1f45, 1);
      g.fillRoundedRect(sx, top + 38, segW, 16, 5);
      g.lineStyle(2, on ? 0xffffff : 0x4a4f86, on ? 0.5 : 0.8);
      g.strokeRoundedRect(sx, top + 38, segW, 16, 5);
    }
    box.add(g);

    // Vergleich aktuell → nächste Stufe
    const now = cardStatsAt(card, lv, cfg);
    const next = lv < max ? cardStatsAt(card, lv + 1, cfg) : null;
    const rows: [string, number | null, number | null, string][] = [
      ['Leben', now.hp, next?.hp ?? null, ''],
      ['Schaden', now.damage, next?.damage ?? null, ''],
      ['Dauer', now.duration, next?.duration ?? null, ' s'],
    ];
    let ry = top + 88;
    const fmt = (v: number, unitS: string) => `${v.toLocaleString('de-DE')}${unitS}`;
    for (const [label, a, b, u] of rows) {
      if (a === null) continue;
      box.add(mtxt(this, x0, ry, label, 20, M.textDim, { origin: [0, 0.5], bold: false }));
      box.add(mtxt(this, W / 2 + 40, ry, fmt(a, u), 22, M.text, { origin: [1, 0.5] }));
      if (b !== null) {
        box.add(mtxt(this, W / 2 + 70, ry, '→', 22, M.textDim, { origin: [0.5, 0.5] }));
        box.add(mtxt(this, W / 2 + 100, ry, fmt(b, u), 22, M.good, { origin: [0, 0.5] }));
      }
      ry += 36;
    }
    if (ry === top + 88) {
      box.add(mtxt(this, W / 2, ry, 'Verbessert die Stärke der Wirkung.', 18, M.textDim, { bold: false }));
      ry += 36;
    }

    // Kosten und Verbessern
    const by = Math.max(ry + 40, top + 236);
    const chk = prog.checkUpgrade(card.id);
    if (!chk.ok && chk.reason === 'max') {
      const maxT = mtxt(this, W / 2, by, 'MAX', 52, M.goldLight, { title: true, shadow: true });
      box.add(maxT);
      box.add(mtxt(this, W / 2, by + 44, 'Höchste Stufe erreicht', 18, M.textDim, { bold: false }));
    } else {
      const cost = chk.cost ?? 0;
      const btn = menuButton(this, W / 2, by, 440, 80, `Verbessern  ${formatCoins(cost)}`, () => this.doUpgrade(chip), { style: 'primary', icon: 'ui_coin', size: 28 });
      btn.setEnabled(chk.ok);
      box.add(btn);
      if (!chk.ok) box.add(mtxt(this, W / 2, by + 56, `Es fehlen ${formatCoins(chk.missing)} Münzen`, 19, M.bad));
      else box.add(mtxt(this, W / 2, by + 56, `Level ${lv} → ${lv + 1}`, 18, M.textDim, { bold: false }));
    }

    if (heroDef(card.id)) this.buildHeroBox(chip, by + 92);

    if (justUpgraded) {
      // Aufwertung: Glanz über der Leiste, Zahl springt hoch
      lvText.setScale(1.6);
      this.tweens.add({ targets: lvText, scale: 1, duration: 420, ease: 'Back.easeOut' });
      const glint = this.add.image(x0 + (lv - 0.5) * (segW + 6), top + 46, 'fx_star').setTint(0xfff2c0).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(30, 30);
      box.add(glint);
      this.tweens.add({ targets: glint, displayWidth: 140, displayHeight: 140, alpha: 0, angle: 90, duration: 600, ease: 'Quad.easeOut' });
      const sweep = this.add.rectangle(x0 - 60, top + 46, 40, 26, 0xffffff, 0.55).setBlendMode(Phaser.BlendModes.ADD);
      box.add(sweep);
      this.tweens.add({ targets: sweep, x: x1 + 60, alpha: 0, duration: 520, ease: 'Sine.easeInOut' });
    }
  }

  /** Heldenbereich: Aufwerten (ab Mindestlevel, kostet Münzen) bzw. Fähigkeit mit Vorschau. */
  private buildHeroBox(chip: CoinChip, top: number): void {
    const d = this.detail!;
    const box = d.levelBox;
    const hd = heroDef(d.card.id)!;
    const pc = getProgressionConfig();
    const prog = progression();
    const isHero = prog.isHero(d.card.id);
    const g = this.add.graphics();
    g.lineStyle(2, 0xb08a3a, 0.6);
    g.lineBetween(70, top - 22, W - 70, top - 22);
    box.add(g);
    box.add(this.add.image(84, top + 8, 'ui_heroStar').setDisplaySize(30, 30));
    box.add(mtxt(this, 106, top + 8, isHero ? `Held: ${hd.name}` : `Heldenstufe: ${hd.name}`, 24, M.goldLight, { origin: [0, 0.5], title: true }));
    const cd = `${hd.cooldown.toLocaleString('de-DE')} s`;
    box.add(mtxt(this, W - 70, top + 8, `Abklingzeit ${cd}`, 17, M.textDim, { origin: [1, 0.5], bold: false }));
    box.add(mtxt(this, 70, top + 46, `Fähigkeit „${hd.abilityName}“: ${hd.description}`, 17, M.text, { origin: [0, 0], bold: false, wrap: W - 140, align: 'left' }));
    const by = top + 140;
    if (isHero) {
      const b = menuButton(this, W / 2, by, 330, 62, 'Fähigkeit ansehen', () => this.previewAbility(), { size: 22 });
      box.add(b);
      return;
    }
    const chk = prog.checkHero(d.card.id);
    const b = menuButton(this, W / 2 - 92, by, 360, 62, `Zum Helden  ${formatCoins(pc.heroes.cost)}`, () => this.doHeroUnlock(chip), { style: 'primary', icon: 'ui_coin', size: 22 });
    b.setEnabled(chk.ok);
    box.add(b);
    box.add(menuButton(this, W / 2 + 196, by, 190, 62, 'Ansehen', () => this.previewAbility(), { size: 20 }));
    let hint = 'Einmalig und dauerhaft. Mana und Werte bleiben gleich.';
    if (!chk.ok && chk.reason === 'level') hint = `Erst ab Level ${pc.heroes.minLevel} möglich.`;
    else if (!chk.ok && chk.reason === 'coins') hint = `Es fehlen ${formatCoins(chk.missing ?? 0)} Münzen.`;
    box.add(mtxt(this, W / 2, by + 46, hint, 16, chk.ok ? M.textDim : M.bad, { bold: false }));
  }

  private doHeroUnlock(chip: CoinChip): void {
    const d = this.detail;
    if (!d) return;
    if (!progression().unlockHero(d.card.id)) {
      playSound('error');
      return;
    }
    playSound('win');
    vibrate('success');
    d.changed = true;
    chip.refresh(true);
    this.refreshHeroDecor(true);
    this.buildLevelBox(chip, false);
    this.previewAbility();
  }

  /** Krone und Aura über den Vorschau-Figuren, sobald die Karte ein Held ist. */
  private refreshHeroDecor(celebrate = false): void {
    const d = this.detail!;
    d.heroDecor.removeAll(true);
    d.heroUnder.removeAll(true);
    if (!progression().isHero(d.card.id)) return;
    for (const f of d.figSpots) {
      const aura = this.add.image(f.x, f.y + DETAIL_FIG * 0.36, 'fx_circle').setTint(0xf2c14e).setAlpha(0.4);
      aura.setDisplaySize(DETAIL_FIG * 1.5, DETAIL_FIG * 0.62);
      const crown = this.add.image(f.x, f.y - DETAIL_FIG * 0.66, 'fx_herocrown').setDisplaySize(DETAIL_FIG * 0.4, DETAIL_FIG * 0.3);
      d.heroUnder.add(aura);
      d.heroDecor.add(crown);
      this.tweens.add({ targets: crown, y: crown.y - 5, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: aura, alpha: 0.25, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      if (celebrate) {
        crown.setScale(crown.scaleX * 2.2).setAlpha(0);
        this.tweens.add({ targets: crown, scaleX: crown.scaleX / 2.2, scaleY: crown.scaleY / 2.2, alpha: 1, duration: 500, ease: 'Back.easeOut' });
      }
    }
  }

  /** Vorschau der Fähigkeit an der eigenen Figur (Effekt je Fähigkeit, nur Darstellung). */
  private previewAbility(): void {
    const d = this.detail;
    if (!d) return;
    const hd = heroDef(d.card.id);
    if (!hd) return;
    const spot = d.figSpots[0] ?? { x: W / 2, y: 330, img: null as unknown as Phaser.GameObjects.Image };
    const x = spot.x;
    const y = spot.y + DETAIL_FIG * 0.3;
    if (d.players.length) this.setDetailMode('attack');
    const colors: Record<string, [number, number]> = {
      flammenring: [0xff7a20, 0xffc040],
      schildwall: [0xf2c14e, 0xfff0b0],
      erdbeben: [0x9a7a52, 0xd8c8a0],
      totenruf: [0x9a5ce6, 0xd0b0ff],
      feuerraserei: [0xff4a18, 0xffd040],
      schleimflut: [0x5fd05a, 0xb4f08c],
    };
    const [c1, c2] = colors[hd.ability];
    const fx = (tex: string, x0: number, y0: number, d0: number, d1: number, ms: number, a0: number, tint: number, add = false, delay = 0) => {
      const img = this.add.image(x0, y0, tex).setTint(tint).setDisplaySize(d0, d0 * 0.6).setAlpha(a0);
      if (add) img.setBlendMode(Phaser.BlendModes.ADD);
      d.root.add(img);
      this.tweens.add({ targets: img, displayWidth: d1, displayHeight: d1 * 0.6, alpha: 0, duration: ms, delay, ease: 'Quad.easeOut', onComplete: () => img.destroy() });
    };
    const R = DETAIL_FIG * 1.6;
    playSound('spell');
    switch (hd.ability) {
      case 'flammenring':
        fx('fx_circle', x, y, R * 0.2, R * 1.4, 600, 0.6, c1, true);
        fx('fx_ring', x, y, R * 0.3, R * 1.5, 650, 1, c2);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const p = this.add.image(x, y, 'fx_circle').setTint(c2).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(22, 22);
          d.root.add(p);
          this.tweens.add({ targets: p, x: x + Math.cos(a) * R * 0.7, y: y + Math.sin(a) * R * 0.4, alpha: 0, duration: 600, onComplete: () => p.destroy() });
        }
        break;
      case 'schildwall':
        fx('fx_ring', x, y, R * 1.4, R * 0.5, 600, 1, c1);
        for (let i = 0; i < 3; i++) fx('fx_circle', x, spot.y, DETAIL_FIG * 1.5, DETAIL_FIG * 1.1, 900, 0.45, c2, true, i * 350);
        break;
      case 'erdbeben':
        fx('fx_ring', x, y, R * 0.2, R * 1.5, 500, 1, c1);
        fx('fx_ring', x, y, R * 0.1, R * 1.2, 700, 0.7, c2, false, 120);
        this.cameras.main.shake(260, 0.006);
        break;
      case 'totenruf':
        fx('fx_circle', x, y, R * 0.4, R * 1.4, 800, 0.5, c1, true);
        for (let i = 0; i < 4; i++) {
          const sk = this.add.image(x - 90 + i * 60, y + 10, 'icon_skull').setDisplaySize(40, 40).setAlpha(0);
          d.root.add(sk);
          this.tweens.add({ targets: sk, alpha: 1, y: y - 10, duration: 300, delay: 200 + i * 90, yoyo: true, hold: 600, onComplete: () => sk.destroy() });
        }
        break;
      case 'feuerraserei':
        for (let i = 0; i < 4; i++) fx('fx_circle', x, spot.y, DETAIL_FIG * 0.8, DETAIL_FIG * 1.8, 700, 0.55, i % 2 ? c1 : c2, true, i * 300);
        if (spot.img) {
          spot.img.setTint(0xff9a50);
          this.time.delayedCall(1400, () => spot.img.active && spot.img.clearTint());
        }
        break;
      case 'schleimflut':
        fx('fx_circle', x, y, R * 0.3, R * 1.4, 700, 0.5, c1);
        fx('fx_ring', x, y, R * 0.3, R * 1.4, 700, 1, c2);
        for (let i = 0; i < 3; i++) {
          const sl = this.add.image(x, y, 'fx_circle').setTint(0x5fd05a).setDisplaySize(30, 22);
          d.root.add(sl);
          this.tweens.add({ targets: sl, x: x - 70 + i * 70, y: y + 30, duration: 450, ease: 'Quad.easeOut', yoyo: true, hold: 500, onComplete: () => sl.destroy() });
        }
        break;
    }
    d.info?.setText(`${hd.abilityName}: ${hd.description}`);
  }

  private doUpgrade(chip: CoinChip): void {
    const d = this.detail;
    if (!d) return;
    if (!progression().upgrade(d.card.id)) {
      playSound('error');
      return;
    }
    playSound('win');
    vibrate('success');
    d.changed = true;
    chip.refresh(true);
    this.buildLevelBox(chip, true);
  }

  private setDetailMode(mode: PreviewMode): void {
    const d = this.detail;
    if (!d || !d.card.unit || !d.info) return;
    const unit = getConfig().units[d.card.unit];
    for (const p of d.players) p.setMode(mode);
    for (const [m, b] of Object.entries(d.buttons) as [PreviewMode, MenuButton][]) b.setStyle(m === mode ? 'primary' : 'secondary');
    const sec = (v: number) => `${v.toLocaleString('de-DE')} s`;
    const text: Record<PreviewMode, string> = {
      idle: 'Ruhehaltung, wie auf dem Spielfeld.',
      walk: `Lauftempo wie im Spiel (${unit.speed.toLocaleString('de-DE')} Felder pro Sekunde).`,
      attack: `Ein Angriff alle ${sec(unit.attackSpeed)}. Das Aufblitzen zeigt den Moment des Schadens.`,
      death: 'Todesanimation (wird wiederholt).',
    };
    d.info.setText(text[mode]);
  }

  private updateDetail(dt: number): void {
    const d = this.detail!;
    d.players.forEach((p, i) => {
      const impact = p.update(dt);
      const star = d.stars[i];
      if (impact) {
        // Trefferpunkt vor der Figur (bei Fernkampf am Maul/an der Waffe)
        const m = p.def.muzzle ?? [46, -10];
        const dir = p.img.flipX ? -1 : 1;
        const k = DETAIL_FIG / 100;
        star.setPosition(p.img.x + m[0] * k * dir, p.img.y + m[1] * k).setDisplaySize(DETAIL_FIG * 0.4, DETAIL_FIG * 0.4).setVisible(true).setAlpha(1);
        d.starLife[i] = 0.18;
      } else if (d.starLife[i] > 0) {
        d.starLife[i] -= dt;
        star.setAlpha(Math.max(0, d.starLife[i] / 0.18));
        if (d.starLife[i] <= 0) star.setVisible(false);
      }
    });
  }

  /** Nach einem Upgrade: Abzeichen, Typzeile und Werte der Kartenzeile auffrischen. */
  private refreshRow(card: CardDef): void {
    const row = this.rows.find((r) => r.card.id === card.id);
    if (!row) return;
    const p = progression();
    row.view.setLevel(p.level(card.id), p.isHero(card.id));
    row.typ.setText(this.typeLine(card));
    cardStatRows(card, p.level(card.id)).forEach(([, v], i) => row.values[i]?.setText(v));
  }

  private closeDetail(): void {
    const d = this.detail;
    if (!d) return;
    this.detail = null;
    if (d.root.active) d.root.destroy();
    this.coins.setDepth(0);
    if (d.changed && this.scene.isActive()) {
      this.refreshRow(d.card);
      if (this.filter.byLevel || this.filter.levelFilter !== 'all') this.layout();
    }
    // Große Vorschau-Bilder wieder freigeben
    for (const k of d.keys) if (this.textures.exists(k)) this.textures.remove(k);
    if (this.scene.isActive()) {
      this.time.delayedCall(50, () => {
        if (!this.detail) this.area.enabled = true;
      });
    }
  }

  onBack(): void {
    if (this.detail) return this.closeDetail();
    this.go('Menu');
  }
}
