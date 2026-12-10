// Info: Version, kurze Regeln und Hinweis, dass alles offline läuft.
import { M } from '../art';
import { menuPanel, MenuBase, mtxt, ScrollArea } from '../menuUi';
import { H, W } from '../ui';


const SECTIONS: [string, string][] = [
  [
    'So wird gespielt',
    'Zerstöre die Türme des Gegners und beschütze deine eigenen. Jede Seite hat einen Thronturm in der Mitte und zwei Wachtürme. Fällt ein Thronturm, ist das Match sofort vorbei.',
  ],
  [
    'Mana und Karten',
    'Karten kosten Mana. Es lädt stetig bis 10 nach, in der letzten Minute doppelt so schnell. Du hast immer 4 Karten auf der Hand. Eine gespielte Karte wandert ans Ende deines 8er-Decks, die nächste rückt nach.',
  ],
  [
    'Ausspielen',
    'Ziehe eine Karte auf deine Spielfeldhälfte oder tippe erst die Karte und dann das Feld an. Truppen und Gebäude setzt du nur auf deine eigene Hälfte, Zauber wirken überall. Bodentruppen überqueren den Fluss über die Brücken, Flieger fliegen einfach darüber.',
  ],
  [
    'Sieg und Verlängerung',
    'Nach 3 Minuten gewinnt, wer mehr Türme zerstört hat. Bei Gleichstand folgt eine Minute Verlängerung: Der erste zerstörte Turm entscheidet. Danach zählen die übrigen Turm-Lebenspunkte.',
  ],
  [
    'Offline',
    'Das Spiel läuft komplett offline auf deinem Gerät: ohne Konto, ohne Internet und ohne Werbung. Deck, Einstellungen und Statistiken werden nur lokal gespeichert.',
  ],
];

export class InfoScene extends MenuBase {
  constructor() {
    super('Info');
  }

  create(): void {
    this.initMenu();
    const area = new ScrollArea(this, 0, 124, W, H - 124);
    let y = 6;
    const x0 = 36;
    const w = W - 72;

    // Kopf mit Wappen und Version
    const head = menuPanel(this, x0, y, w, 150, true, 0.9);
    const emblem = this.add.image(x0 + 84, y + 75, 'logo_emblem').setDisplaySize(116, 116);
    const t1 = mtxt(this, x0 + 160, y + 52, 'Knochenkrone: Arena', 30, M.goldLight, { origin: [0, 0.5], title: true });
    const t2 = mtxt(this, x0 + 160, y + 96, `Version ${__APP_VERSION__}`, 19, M.textDim, { origin: [0, 0.5], bold: false });
    area.add([head, emblem, t1, t2]);
    y += 150 + 18;

    for (const [title, text] of SECTIONS) {
      const tt = mtxt(this, x0 + 28, y + 34, title, 24, M.goldLight, { origin: [0, 0.5] });
      const body = mtxt(this, x0 + 28, y + 60, text, 19, M.text, { origin: [0, 0], wrap: w - 56, align: 'left', bold: false });
      const h = 60 + body.height + 24;
      const bg = menuPanel(this, x0, y, w, Math.round(h), false, 0.86);
      area.add([bg, tt, body]);
      y += Math.round(h) + 16;
    }
    const credit = mtxt(this, W / 2, y + 24, 'Alle Grafiken, Klänge und Musik werden im Spiel selbst erzeugt.', 16, M.textDim, { bold: false, wrap: w });
    area.add(credit);
    area.setContentHeight(y + 60);

    const top = this.add.graphics();
    top.fillGradientStyle(0x050817, 0x050817, 0x050817, 0x050817, 0.92, 0.92, 0, 0);
    top.fillRect(0, 0, W, 124);
    this.header('Info');
  }

  onBack(): void {
    this.go('Menu');
  }
}
