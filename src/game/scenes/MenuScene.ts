import { exitApp } from '../native';
import { loadSave } from '../storage';
import { BaseScene, button, C, H, txt, W } from '../ui';
import { drawIcon } from '../icons';

export class MenuScene extends BaseScene {
  constructor() {
    super('Menu');
  }

  create(): void {
    this.setupCamera();
    this.drawBackdrop();
    const save = loadSave();

    // Wappen
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35);
    g.fillCircle(W / 2, 300, 128);
    g.fillStyle(C.panel, 1);
    g.fillCircle(W / 2, 296, 124);
    g.lineStyle(6, C.gold, 1);
    g.strokeCircle(W / 2, 296, 124);
    g.lineStyle(2, C.goldDark, 1);
    g.strokeCircle(W / 2, 296, 110);
    drawIcon(g, 'skull', W / 2, 320, 1.25);
    // Krone auf dem Schädel
    g.fillStyle(C.gold, 1);
    g.beginPath();
    g.moveTo(W / 2 - 48, 268);
    g.lineTo(W / 2 - 48, 224);
    g.lineTo(W / 2 - 26, 246);
    g.lineTo(W / 2, 210);
    g.lineTo(W / 2 + 26, 246);
    g.lineTo(W / 2 + 48, 224);
    g.lineTo(W / 2 + 48, 268);
    g.closePath();
    g.fillPath();
    g.fillStyle(0xd9504a, 1);
    g.fillCircle(W / 2, 252, 7);
    g.fillStyle(0x4a8fe0, 1);
    g.fillCircle(W / 2 - 30, 258, 5);
    g.fillCircle(W / 2 + 30, 258, 5);

    txt(this, W / 2, 490, 'Knochenkrone', 72, C.textGold, { title: true, stroke: true });
    txt(this, W / 2, 560, 'ARENA', 34, C.text, { title: true, stroke: true }).setLetterSpacing?.(12);

    button(this, W / 2, 720, 420, 100, 'Spielen', () => this.scene.start('Mode'), { color: 0x7a3a2a, size: 40 });
    button(this, W / 2, 850, 420, 86, 'Deck', () => this.scene.start('Deck'), { size: 32 });
    button(this, W / 2, 960, 420, 86, 'Einstellungen', () => this.scene.start('Settings'), { size: 32 });

    const s = save.stats;
    txt(this, W / 2, 1100, `Siege: ${s.wins}   ·   Niederlagen: ${s.losses}   ·   Unentschieden: ${s.draws}`, 20, C.textDim, { bold: false });
    txt(this, W / 2, 1134, `Rekord Überlebens-Wellen: ${s.survivalBest}`, 20, C.textDim, { bold: false });
    txt(this, W / 2, H - 40, 'Offline · ohne Konto · ohne Werbung', 16, '#6a6078', { bold: false });
  }

  onBack(): void {
    exitApp();
  }
}
