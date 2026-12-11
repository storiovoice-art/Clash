// Liegt über allen Szenen: zeigt bei Bedarf die Bilder pro Sekunde (FPS) an.
import Phaser from 'phaser';
import { getAudioConfig } from '../../logic/audio/audioConfig';
import { audioDiagnostics, musicBytes } from '../sound';
import { loadSave } from '../storage';

const STATE: Record<string, string> = { running: 'läuft', suspended: 'pausiert', closed: 'geschlossen', interrupted: 'unterbrochen' };
import { FONT, H, RENDER_SCALE, W } from '../ui';

export class OverlayScene extends Phaser.Scene {
  private label!: Phaser.GameObjects.Text;
  private diag!: Phaser.GameObjects.Text;
  private acc = 0;
  private diagAcc = 0;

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
    // Audio-Diagnose (Einstellung im Bereich Ton): klein am linken Rand
    this.diag = this.add
      .text(8, 60, '', { fontFamily: FONT, fontSize: '15px', color: '#ffe08a', backgroundColor: 'rgba(0,0,0,0.6)', padding: { x: 6, y: 3 }, resolution: 2 })
      .setOrigin(0, 0);
    const apply = () => {
      this.label.setVisible(loadSave().settings.showFps);
      this.diag.setVisible(loadSave().settings.audioDiagnostics);
    };
    apply();
    this.game.events.on('settings-changed', apply);
    this.input.enabled = false;
  }

  update(_t: number, delta: number): void {
    if (this.diag.visible) {
      this.diagAcc += delta;
      if (this.diagAcc >= getAudioConfig().diagnostics.intervalMs) {
        this.diagAcc = 0;
        const d = audioDiagnostics();
        const mb = (musicBytes() / 1e6).toFixed(1);
        this.diag.setText(d ? `Audio: ${STATE[d.state] ?? d.state}\nStimmen: ${d.voices}\nSpitzen: ${d.clipped}\nAussetzer: ${d.dropouts}\nMusik: ${mb} MB\nStartsound: ${d.intro}` : 'Audio: nicht verfügbar');
      }
    }
    if (!this.label.visible) return;
    this.acc += delta;
    if (this.acc < 500) return;
    this.acc = 0;
    this.label.setText(`${Math.round(this.game.loop.actualFps)} FPS`);
  }
}
