// Trophäenraum: alle gewonnenen Turniere (neueste zuerst) und die Detailansicht mit komplettem Bracket.
import { hexColor } from '../../logic/ladder/arenaConfig';
import type { Trophy } from '../../logic/ladder/tournament';
import { prestigeDef } from '../../logic/ladder/tournament';
import { arena } from '../arenaStorage';
import { M } from '../art';
import { drawBracket } from '../bracketView';
import { menuPanel, MenuBase, mtxt, pressable, ScrollArea } from '../menuUi';
import { trophyTexture } from '../trophyArt';
import { H, W } from '../ui';
import { prestigeLabel } from './TournamentScene';

function dateText(t: number): string {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}

interface RoomData {
  returnTo?: string;
}

export class TrophyRoomScene extends MenuBase {
  private returnTo = 'Profile';

  constructor() {
    super('TrophyRoom');
  }

  create(data: RoomData): void {
    this.initMenu();
    this.returnTo = data?.returnTo ?? 'Profile';
    this.header('Trophäenraum');
    const list = arena().trophies();
    mtxt(this, W / 2, 124, list.length === 1 ? '1 Trophäe' : `${list.length} Trophäen`, 20, M.violetLight);
    const top = 150;
    const area = new ScrollArea(this, 20, top, W - 40, H - top - 20);
    if (!list.length) {
      area.add(mtxt(this, (W - 40) / 2, 120, 'Noch keine Trophäen.\nGewinne ein Turnier, um deine erste zu erhalten!', 21, M.textDim, { bold: false, wrap: W - 120 }));
    }
    // Regal: zwei Trophäen pro Brett
    const cw = (W - 40) / 2;
    const ch = 330;
    list.forEach((t, i) => {
      const x = (i % 2) * cw;
      const y = Math.floor(i / 2) * ch;
      const cell = this.add.container(x + cw / 2, y + ch / 2);
      const shelf = this.add.graphics();
      shelf.fillStyle(0x3a2a1a, 0.95);
      shelf.fillRect(-cw / 2 + 6, 96, cw - 12, 12);
      shelf.fillStyle(0x000000, 0.3);
      shelf.fillRect(-cw / 2 + 6, 108, cw - 12, 6);
      const glow = this.add.graphics();
      glow.fillStyle(hexColor(prestigeDef(t.prestige).color), 0.12);
      glow.fillCircle(0, -10, 100);
      const img = this.add.image(0, -16, trophyTexture(this, t.prestige, t.name)).setDisplaySize(160, 220);
      const n = mtxt(this, 0, 128, t.name, 17, M.text, { wrap: cw - 30 });
      const d = mtxt(this, 0, 152 + (n.height > 30 ? 10 : 0), dateText(t.date), 14, M.textDim, { bold: false });
      cell.add([glow, shelf, img, n, d]);
      pressable(this, cell, cw - 10, ch - 10, () => this.go('TrophyDetail', { id: t.id, returnTo: this.returnTo }), () => area.enabled);
      area.add(cell);
    });
    area.setContentHeight(Math.ceil(list.length / 2) * ch + 20);
  }

  onBack(): void {
    this.go(this.returnTo);
  }
}

interface DetailData {
  id: string;
  returnTo?: string;
}

export class TrophyDetailScene extends MenuBase {
  private returnTo = 'Profile';

  constructor() {
    super('TrophyDetail');
  }

  create(data: DetailData): void {
    this.initMenu();
    this.returnTo = data?.returnTo ?? 'Profile';
    this.header('Trophäe');
    const t: Trophy | undefined = arena().trophies().find((x) => x.id === data?.id);
    if (!t) {
      mtxt(this, W / 2, 400, 'Trophäe nicht gefunden.', 24, M.textDim);
      return;
    }
    menuPanel(this, 30, 112, W - 60, 250, true, 0.9);
    this.add.image(130, 237, trophyTexture(this, t.prestige, t.name)).setDisplaySize(160, 220);
    mtxt(this, 236, 170, t.name, 28, M.goldLight, { origin: [0, 0.5], title: true, wrap: W - 300, align: 'left' });
    mtxt(this, 236, 240, prestigeLabel(t.prestige), 21, prestigeDef(t.prestige).color, { origin: [0, 0.5] });
    mtxt(this, 236, 290, `Gewonnen am ${dateText(t.date)}`, 18, M.textDim, { origin: [0, 0.5], bold: false });
    mtxt(this, W / 2, 392, 'Playoffs', 22, M.violetLight);
    menuPanel(this, 14, 414, W - 28, 640, false, 0.6);
    const me = t.bracket.participants.findIndex((p) => p.isPlayer);
    drawBracket(this, 24, 420, W - 48, 628, t.bracket, { player: me, mapsOnTap: true });
    mtxt(this, W / 2, 1090, 'Dein Weg ist golden markiert. Punkte = Ergebnisse der einzelnen Maps. Tippe auf eine Serie für ihre Maps.', 15, M.textDim, { bold: false, wrap: W - 80 });
  }

  onBack(): void {
    this.go('TrophyRoom', { returnTo: this.returnTo });
  }
}
