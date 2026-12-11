import { M } from '../art';
import { menuButton, MenuBase, mtxt } from '../menuUi';
import { exitApp } from '../native';
import { loadSave } from '../storage';
import { W } from '../ui';
import { coinChip } from '../coinUi';

export class MenuScene extends MenuBase {
  constructor() {
    super('Menu');
  }

  create(): void {
    this.initMenu();
    loadSave();
    coinChip(this, W - 18, 46);

    // Logo
    const glow = this.add.image(W / 2, 214, 'logo_glow').setDisplaySize(400, 400).setAlpha(0.85);
    const emblem = this.add.image(W / 2, 214, 'logo_emblem').setDisplaySize(236, 236);
    this.tweens.add({ targets: emblem, y: 204, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: glow, alpha: 0.5, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    mtxt(this, W / 2, 380, 'Knochenkrone', 70, M.goldLight, { title: true });
    mtxt(this, W / 2, 440, 'A R E N A', 28, M.violetLight, { title: true });

    const bw = 460;
    menuButton(this, W / 2, 530, bw, 92, 'Spielen', () => this.go('Mode'), { style: 'primary', icon: 'ui_play', size: 38 });
    menuButton(this, W / 2, 632, bw, 86, 'Arenenmodus', () => this.go('Arena'), { style: 'primary', icon: 'ui_arena', size: 32 });
    const items: [string, string, string, object?][] = [
      ['Profil', 'ui_profile', 'Profile', { returnTo: 'Menu' }],
      ['Deck', 'ui_deck', 'Deck'],
      ['Kartensammlung', 'ui_book', 'Collection'],
      ['Emotes', 'ui_chat', 'Emotes'],
      ['Statistiken', 'ui_stats', 'Stats'],
      ['Einstellungen', 'ui_gear', 'Settings'],
      ['Info', 'ui_info', 'Info'],
    ];
    items.forEach(([label, icon, key, data], i) => {
      menuButton(this, W / 2, 724 + i * 67, bw, 58, label, () => this.go(key, data), { icon, size: 26 });
    });

    mtxt(this, W / 2, 1200, 'Offline · ohne Konto · ohne Werbung', 17, M.textDim, { bold: false });
    mtxt(this, W / 2, 1232, `Version ${__APP_VERSION__}`, 15, M.textDim, { bold: false }).setAlpha(0.7);
  }

  onBack(): void {
    exitApp();
  }
}
