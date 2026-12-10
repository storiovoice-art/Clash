import Phaser from 'phaser';
import { BootScene } from './game/scenes/BootScene';
import { MenuScene } from './game/scenes/MenuScene';
import { ModeScene } from './game/scenes/ModeScene';
import { DeckScene } from './game/scenes/DeckScene';
import { SettingsScene } from './game/scenes/SettingsScene';
import { BattleScene } from './game/scenes/BattleScene';
import { ResultScene } from './game/scenes/ResultScene';
import { BaseScene, C, H, RENDER_SCALE, W } from './game/ui';
import { initNative } from './game/native';
import { loadSave } from './game/storage';

loadSave();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: C.bg,
  width: W * RENDER_SCALE,
  height: H * RENDER_SCALE,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    antialias: true,
    powerPreference: 'high-performance',
  },
  fps: { target: 60 },
  input: { activePointers: 2 },
  scene: [BootScene, MenuScene, ModeScene, DeckScene, SettingsScene, BattleScene, ResultScene],
});

function handleBack(): void {
  const active = game.scene.getScenes(true);
  for (const s of active) {
    if (s instanceof BaseScene) {
      s.onBack();
      return;
    }
  }
}

initNative(handleBack);
// Im Browser: Escape wie Zurück-Taste
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') handleBack();
});
// Bei Verlassen der App: laufendes Match pausieren
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    const battle = game.scene.getScene('Battle') as BattleScene | null;
    if (battle && game.scene.isActive('Battle')) battle.pauseFromSystem();
  }
});

// Für automatische Browser-Tests
(window as unknown as { __game: Phaser.Game }).__game = game;
