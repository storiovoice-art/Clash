// Arenenmodus: aktuelle Arena, ELO, Fortschritt, Leiter 1–10, Kampf starten, Turnier, Trophäen.
import { getArenaConfig } from '../../logic/ladder/arenaConfig';
import { arenaMinElo, arenaName, arenaOf, arenaProgress } from '../../logic/ladder/elo';
import { arena } from '../arenaStorage';
import { arenaColor, progressBar, progressLabel } from '../arenaUi';
import { arenaIconTexture } from '../arenaArt';
import { ladderMatch } from '../arenaFlow';
import { M } from '../art';
import { avatarTexture, emblemTexture } from '../avatarArt';
import { menuButton, menuPanel, MenuBase, mtxt, pressable } from '../menuUi';
import { H, W } from '../ui';

export class ArenaScene extends MenuBase {
  private searching = false;

  constructor() {
    super('Arena');
  }

  create(): void {
    this.initMenu();
    this.searching = false;
    const svc = arena();
    const profile = svc.profile();
    if (!profile) {
      // Erster Besuch: Profil einrichten
      this.time.delayedCall(10, () => this.go('AvatarEditor', { setup: true, returnTo: 'Arena' }));
      return;
    }
    const s = svc.progress.stats;
    const n = arenaOf(s.elo);
    this.header('Arenenmodus');

    // Avatar-Chip mit Name (öffnet das Profil)
    const chip = this.add.container(W / 2, 150);
    chip.add(menuPanel(this, -170, -32, 340, 64, false, 0.85));
    chip.add(this.add.image(-136, 0, avatarTexture(this, profile.avatar)).setDisplaySize(54, 54));
    chip.add(mtxt(this, -98, 0, profile.name, 22, M.text, { origin: [0, 0.5] }));
    chip.add(mtxt(this, 150, 0, '›', 30, M.violetLight));
    pressable(this, chip, 340, 64, () => this.go('Profile', { returnTo: 'Arena' }), () => !this.searching);

    // Aktuelle Arena groß
    const icon = this.add.image(W / 2, 306, arenaIconTexture(this, n)).setDisplaySize(180, 180);
    this.tweens.add({ targets: icon, y: 298, duration: 2000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    mtxt(this, W / 2, 422, `Arena ${n}: ${arenaName(n)}`, 34, hexStr(arenaColor(s.elo)), { title: true, wrap: W - 60 });
    mtxt(this, W / 2, 470, `${s.elo} ELO`, 30, M.text);
    progressBar(this, 110, 498, W - 220, 26, arenaProgress(s.elo).ratio, arenaColor(s.elo));
    mtxt(this, W / 2, 552, progressLabel(s.elo), 18, M.textDim, { bold: false });

    // Leiter 1–10 mit Schwellen
    const cfg = getArenaConfig();
    const cw = (W - 70) / 2;
    const ch = 66;
    for (let i = 0; i < cfg.arenas.length; i++) {
      const k = i + 1;
      const col = i < 5 ? 0 : 1;
      const row = 4 - (i % 5);
      const x = 30 + col * (cw + 10);
      const y = 582 + row * (ch + 8);
      const cur = k === n;
      menuPanel(this, x, y, cw, ch, cur, cur ? 0.95 : 0.7);
      const img = this.add.image(x + 38, y + ch / 2, arenaIconTexture(this, k)).setDisplaySize(48, 48);
      const locked = k > n;
      const t1 = mtxt(this, x + 72, y + 22, `${k} ${arenaName(k)}`, 16, cur ? M.goldLight : M.text, { origin: [0, 0.5] });
      const t2 = mtxt(this, x + 72, y + 46, k === cfg.arenas.length ? `ab ${arenaMinElo(k)} ELO, offen` : `ab ${arenaMinElo(k)} ELO`, 14, M.textDim, { origin: [0, 0.5], bold: false });
      if (locked) [img, t1, t2].forEach((o) => o.setAlpha(0.45));
      if (t1.width > cw - 80) t1.setScale((cw - 80) / t1.width);
    }

    // Aktionen
    menuButton(this, W / 2, 1000, 460, 100, 'Kampf starten', () => this.search(), { style: 'primary', icon: 'ui_arena', size: 36 });
    const t = svc.tournament();
    const tSub = t && t.status === 'active' ? 'fortsetzen' : t && t.status === 'preview' ? 'Vorschau' : t ? 'beendet' : 'neu';
    menuButton(this, W / 2 - 118, 1124, 224, 86, 'Turnier', () => this.go('Tournament'), { icon: 'ui_trophy', size: 26, sub: tSub });
    menuButton(this, W / 2 + 118, 1124, 224, 86, 'Trophäen', () => this.go('TrophyRoom', { returnTo: 'Arena' }), { size: 26, sub: `${svc.trophyCount()}` });
  }

  /** Gegnersuche (1–2 s), dann Intro und Duell. */
  private search(): void {
    if (this.searching) return;
    const ctx = ladderMatch();
    if (!ctx) return;
    this.searching = true;
    const c = this.add.container(0, 0).setDepth(9000);
    c.add(this.add.rectangle(W / 2, H / 2, W, H, 0x02030a, 0.8).setInteractive());
    c.add(menuPanel(this, 90, 420, W - 180, 400, true, 0.95));
    c.add(mtxt(this, W / 2, 480, 'Gegner wird gesucht …', 28, M.goldLight));
    const ring = this.add.graphics();
    ring.lineStyle(6, M.nViolet, 1);
    ring.beginPath();
    ring.arc(0, 0, 76, 0, Math.PI * 1.4);
    ring.strokePath();
    ring.setPosition(W / 2, 640);
    c.add(ring);
    this.tweens.add({ targets: ring, angle: 360, duration: 900, repeat: -1 });
    // Wechselnde Avatare aus dem Bot-Pool, bis der Gegner feststeht
    const pool = arena().bots();
    const face = this.add.image(W / 2, 640, avatarTexture(this, pool[0].avatar)).setDisplaySize(120, 120);
    c.add(face);
    const label = mtxt(this, W / 2, 770, '', 22, M.text);
    c.add(label);
    let i = 0;
    const cycle = this.time.addEvent({
      delay: 120,
      loop: true,
      callback: () => face.setTexture(avatarTexture(this, pool[i++ % pool.length].avatar)),
    });
    const wait = 1000 + Math.random() * 1000;
    this.time.delayedCall(wait, () => {
      cycle.remove();
      face.setTexture(avatarTexture(this, ctx.opponent.avatar));
      if (ctx.opponent.emblem) c.add(this.add.image(W / 2 + 46, 684, emblemTexture(this, ctx.opponent.emblem)).setDisplaySize(44, 44));
      label.setText(`${ctx.opponent.name} · ${ctx.opponent.elo} ELO`);
      this.time.delayedCall(550, () => this.go('Battle', { mode: 'duel', difficulty: 'medium', arena: ctx }));
    });
  }

  onBack(): void {
    if (this.searching) return;
    this.go('Menu');
  }
}

function hexStr(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}
