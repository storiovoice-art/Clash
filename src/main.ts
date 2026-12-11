import { audioDiagnostics } from './game/sound';
import Phaser from 'phaser';
import { LoadingScene } from './game/scenes/LoadingScene';
import { BackgroundScene } from './game/scenes/BackgroundScene';
import { MenuScene } from './game/scenes/MenuScene';
import { MapVetoScene } from './game/scenes/MapVetoScene';
import { MapSelectScene } from './game/scenes/MapSelectScene';
import { ModeScene } from './game/scenes/ModeScene';
import { DeckScene } from './game/scenes/DeckScene';
import { EmotesScene } from './game/scenes/EmotesScene';
import { CollectionScene } from './game/scenes/CollectionScene';
import { StatsScene } from './game/scenes/StatsScene';
import { SettingsScene } from './game/scenes/SettingsScene';
import { InfoScene } from './game/scenes/InfoScene';
import { BattleScene } from './game/scenes/BattleScene';
import { ResultScene } from './game/scenes/ResultScene';
import { OverlayScene } from './game/scenes/OverlayScene';
import { ProfileScene } from './game/scenes/ProfileScene';
import { AvatarEditorScene } from './game/scenes/AvatarEditorScene';
import { ArenaResultScene } from './game/scenes/ArenaResultScene';
import { ArenaScene } from './game/scenes/ArenaScene';
import { TournamentScene } from './game/scenes/TournamentScene';
import { TrophyDetailScene, TrophyRoomScene } from './game/scenes/TrophyRoomScene';
import { BaseScene, H, RENDER_SCALE, W } from './game/ui';
import { initNative } from './game/native';
import { loadSave } from './game/storage';
import { resolveAbortOnStart } from './game/arenaStorage';

loadSave();
resolveAbortOnStart();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#050817',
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
  // Reihenfolge = Zeichenreihenfolge: Hintergrund ganz hinten, FPS-Anzeige ganz vorne
  scene: [
    LoadingScene,
    BackgroundScene,
    MenuScene,
    ModeScene,
    MapSelectScene,
    DeckScene,
    CollectionScene,
    EmotesScene,
    StatsScene,
    SettingsScene,
    InfoScene,
    ProfileScene,
    AvatarEditorScene,
    ArenaScene,
    TournamentScene,
    MapVetoScene,
    TrophyRoomScene,
    TrophyDetailScene,
    ArenaResultScene,
    BattleScene,
    ResultScene,
    OverlayScene,
  ],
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
(window as unknown as { __audio: () => ReturnType<typeof audioDiagnostics> }).__audio = audioDiagnostics;
