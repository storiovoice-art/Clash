// Liegt über allen Szenen: zeigt bei Bedarf die Bilder pro Sekunde (FPS) an.
import Phaser from 'phaser';
import { loadSave } from '../storage';
import { FONT, H, RENDER_SCALE, W } from '../ui';

export class OverlayScene extends Phaser.Scene {
  private label!: Phaser.GameObjects.Text;
  private acc = 0;

  constructor() {
    super({ key: 'Overlay', active: false });
  }

  create(): void {
    const cam = this.cameras.main;
    cam.setZoom(RENDER_SCALE);
    cam.centerOn(W / 2, H / 2);
    cam.transparent = true;
    this.label = this.add
      .text(W - 8, 60, '', { fontFamily: FONT, fontSize: '18px', color: '#9cff9c', backgroundColor: 'rgba(0,0,0,0.55)', padding: { x: 6, y: 3 }, resolution: 2 })
      .setOrigin(1, 0);
    const apply = () => this.label.setVisible(loadSave().settings.showFps);
    apply();
    this.game.events.on('settings-changed', apply);
    this.input.enabled = false;
  }

  update(_t: number, delta: number): void {
    if (!this.label.visible) return;
    this.acc += delta;
    if (this.acc < 500) return;
    this.acc = 0;
    this.label.setText(`${Math.round(this.game.loop.actualFps)} FPS`);
  }
}
