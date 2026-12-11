// Startsound beim Kaltstart und Übergang in die Menümusik.
import { getAudioConfig } from '../src/logic/audio/audioConfig';
import { StartSoundGate } from '../src/logic/audio/startSound';
import { MusicDirector, type MusicOut } from '../src/logic/music/director';
import { getMusicConfig, KIT_OFF } from '../src/logic/music/musicConfig';

const cfg = getMusicConfig();

class Out implements MusicOut {
  t = 0;
  running = true;
  plays: { voice: number; piece: string; at: number; fade: number; loop: boolean }[] = [];
  stops: { voice: number; at: number; fade: number }[] = [];
  now(): number {
    return this.t;
  }
  ready(): boolean {
    return true;
  }
  duration(_k: string, piece: string): number {
    return piece === 'intro' ? 2.5 : 20;
  }
  start(voice: number, _kit: string, piece: string, at: number, fade: number, loop: boolean): void {
    this.plays.push({ voice, piece, at, fade, loop });
  }
  stop(voice: number, at: number, fade: number): void {
    this.stops.push({ voice, at, fade });
  }
  setPreview(): void {}
  /** zu einem Zeitpunkt hörbare Stimmen (Stop-Zeit + Ausblendung berücksichtigt) */
  audibleAt(t: number): string[] {
    return this.plays
      .filter((p) => p.at <= t)
      .filter((p) => {
        const s = this.stops.find((x) => x.voice === p.voice);
        const end = s ? s.at + s.fade : p.loop ? Infinity : p.at + this.duration('', p.piece);
        return t < end;
      })
      .map((p) => p.piece);
  }
}

const run = (d: MusicDirector, o: Out, secs: number) => {
  for (let i = 0; i < secs * 10; i++) {
    o.t += 0.1;
    d.tick();
  }
};
const env = { enabled: true, kit: 'burghalle', musicVolume: 0.6, contextState: 'running', ready: true };

describe('Startsound: Entscheidung', () => {
  it('spielt genau einmal pro Kaltstart', () => {
    const g = new StartSoundGate();
    expect(g.decide(env)).toBe(true);
    expect(g.decide(env)).toBe(false);
    expect(g.last).toBe('schon gespielt');
  });

  it('nicht bei Kit "Aus", ausgeschalteter Einstellung oder stummer Musik', () => {
    expect(new StartSoundGate().decide({ ...env, kit: KIT_OFF })).toBe(false);
    expect(new StartSoundGate().decide({ ...env, enabled: false })).toBe(false);
    expect(new StartSoundGate().decide({ ...env, musicVolume: 0 })).toBe(false);
  });

  it('gesperrter Audio-Kontext: kein Startsound, kein Fehler', () => {
    const g = new StartSoundGate();
    expect(() => g.decide({ ...env, contextState: 'suspended' })).not.toThrow();
    expect(g.last).toBe('blockiert');
  });
});

describe('Startsound: Wiedergabe und Übergang', () => {
  it('Startsound im Ladebildschirm, dann weicher Übergang ins Menü ohne Doppelwiedergabe', () => {
    const o = new Out();
    const d = new MusicDirector(o, 'katakomben');
    d.setScene('loading');
    expect(d.playIntro()).toBe(true);
    expect(o.plays).toHaveLength(1);
    expect(o.plays[0]).toMatchObject({ piece: 'intro', loop: false });
    run(d, o, 1.2);
    d.setScene('menu');
    const fade = getAudioConfig().intro.fadeToMenu;
    expect(fade).toBeGreaterThanOrEqual(0.5);
    expect(fade).toBeLessThanOrEqual(1);
    expect(o.stops[0]).toMatchObject({ voice: o.plays[0].voice, fade });
    expect(o.plays[1]).toMatchObject({ piece: 'menu', loop: true, fade });
    // während der Überblendung beide, danach nur noch die Menümusik
    run(d, o, 3);
    expect(o.audibleAt(o.t)).toEqual(['menu']);
    expect(o.plays.filter((p) => p.piece === 'intro')).toHaveLength(1);
    expect(o.plays.filter((p) => p.piece === 'menu')).toHaveLength(1);
  });

  it('kein zweiter Startsound (Rückkehr aus dem Hintergrund, Menüwechsel)', () => {
    const o = new Out();
    const d = new MusicDirector(o, 'taverne');
    d.setScene('loading');
    d.playIntro();
    run(d, o, 3);
    d.setScene('menu');
    d.setHidden(true);
    d.setHidden(false);
    d.setScene('menu');
    run(d, o, 2);
    expect(o.plays.filter((p) => p.piece === 'intro')).toHaveLength(1);
  });

  it('Kit "Aus" oder Hintergrund: kein Startsound', () => {
    const o = new Out();
    const d = new MusicDirector(o, KIT_OFF);
    d.setScene('loading');
    expect(d.playIntro()).toBe(false);
    const o2 = new Out();
    const d2 = new MusicDirector(o2, 'burghalle');
    d2.setHidden(true);
    expect(d2.playIntro()).toBe(false);
    expect(o.plays.length + o2.plays.length).toBe(0);
  });

  it('gesperrter Kontext: ohne Startsound startet die Menümusik, sobald das Menü erscheint (erste Berührung gibt den Kontext frei)', () => {
    const o = new Out();
    const d = new MusicDirector(o, 'burghalle');
    d.setScene('loading');
    const g = new StartSoundGate();
    if (g.decide({ ...env, contextState: 'suspended' })) d.playIntro();
    expect(o.plays).toHaveLength(0);
    d.setScene('menu');
    expect(o.plays).toHaveLength(1);
    expect(o.plays[0].piece).toBe('menu');
  });

  it('jedes Kit hat einen eigenen Startsound', () => {
    const seqs = cfg.kits.map((k) => JSON.stringify(k.intro));
    expect(new Set(seqs).size).toBe(cfg.kits.length);
  });
});
