import { defaultSettings, normalizeSettings } from '../src/game/storage';

describe('Einstellungen (Speicherstand)', () => {
  it('Standard entspricht dem bisherigen Verhalten', () => {
    const d = defaultSettings();
    expect(d.sfxVolume).toBe(1);
    expect(d.musicVolume).toBe(0);
    expect(d.controls).toBe('both');
    expect(d.hpBars).toBe('always');
    expect(d.damageNumbers).toBe(false);
    expect(d.keepScreenOn).toBe(true);
    expect(d.effects).toBe('high');
    expect(d.showFps).toBe(false);
  });

  it('alte Speicherstände (Version 0.1) werden übernommen', () => {
    const s = normalizeSettings({ sound: false, vibration: false, difficulty: 'hard' });
    expect(s.sfxVolume).toBe(0);
    expect(s.sound).toBe(false);
    expect(s.vibration).toBe(false);
    expect(s.difficulty).toBe('hard');
    expect(s.controls).toBe('both');
    const on = normalizeSettings({ sound: true, vibration: true, difficulty: 'easy' });
    expect(on.sfxVolume).toBe(1);
  });

  it('ungültige Werte fallen auf den Standard zurück', () => {
    const s = normalizeSettings({ sfxVolume: 7, musicVolume: 'laut', controls: 'wischen', effects: 'ultra', difficulty: 'irre' });
    expect(s.sfxVolume).toBe(1);
    expect(s.musicVolume).toBe(0);
    expect(s.controls).toBe('both');
    expect(s.effects).toBe('high');
    expect(s.difficulty).toBe('medium');
    expect(normalizeSettings(null)).toEqual(defaultSettings());
  });
});
