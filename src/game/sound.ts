// Soundeffekte und Hintergrundmusik (Musik-Kits) per WebAudio (synthetisch, keine Dateien).
// Lautstärken für Musik und Effekte getrennt einstellbar.
import { MusicDirector, type MusicScene } from '../logic/music/director';
import type { StingerKind } from '../logic/music/musicConfig';
import { DEFAULT_MUSIC_KIT } from '../logic/progress/progressState';
import { WebAudioMusicOut } from './music/webAudioOut';
import { progression } from './progressStorage';
import { loadSave } from './storage';

type SoundName = 'click' | 'card' | 'hit' | 'death' | 'tower' | 'spell' | 'win' | 'lose' | 'error' | 'wave';

let ctx: AudioContext | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
const lastPlayed: Partial<Record<SoundName, number>> = {};

function audio(): AudioContext | null {
  if (!ctx) {
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const AC = w.AudioContext ?? w.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
    sfxBus = ctx.createGain();
    sfxBus.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.connect(ctx.destination);
    applyVolumes();
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
  return ctx;
}

/** Überträgt die Lautstärken aus den Einstellungen sofort. */
export function applyVolumes(): void {
  if (!ctx || !sfxBus || !musicBus) return;
  const s = loadSave().settings;
  sfxBus.gain.setTargetAtTime(s.sfxVolume, ctx.currentTime, 0.02);
  musicBus.gain.setTargetAtTime(s.musicVolume * 0.5, ctx.currentTime, 0.1);
  if (s.musicVolume > 0) startMusic();
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0, bus: GainNode | null = sfxBus): void {
  const a = audio();
  if (!a || !bus) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(bus);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur: number, vol: number): void {
  const a = audio();
  if (!a || !sfxBus) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  const gain = a.createGain();
  gain.gain.value = vol;
  src.buffer = buf;
  src.connect(gain).connect(sfxBus);
  src.start();
}

const MIN_GAP: Partial<Record<SoundName, number>> = { hit: 70, death: 90 };

export function playSound(name: SoundName): void {
  if (loadSave().settings.sfxVolume <= 0) return;
  const now = performance.now();
  const gap = MIN_GAP[name] ?? 0;
  if (gap && now - (lastPlayed[name] ?? 0) < gap) return;
  lastPlayed[name] = now;
  switch (name) {
    case 'click':
      tone(660, 0.06, 'square', 0.05);
      break;
    case 'card':
      tone(330, 0.12, 'triangle', 0.12, 520);
      break;
    case 'hit':
      tone(180, 0.05, 'square', 0.03, 90);
      break;
    case 'death':
      tone(240, 0.15, 'sawtooth', 0.04, 60);
      break;
    case 'tower':
      noise(0.5, 0.18);
      tone(110, 0.6, 'sawtooth', 0.12, 40);
      break;
    case 'spell':
      noise(0.35, 0.14);
      tone(200, 0.3, 'triangle', 0.1, 70);
      break;
    case 'win':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.12, undefined, i * 0.14));
      break;
    case 'lose':
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, undefined, i * 0.18));
      break;
    case 'error':
      tone(150, 0.12, 'square', 0.06);
      break;
    case 'wave':
      tone(220, 0.25, 'sawtooth', 0.08, 330);
      tone(330, 0.3, 'sawtooth', 0.06, 440, 0.2);
      break;
  }
}

/** Muss nach der ersten Berührung aufgerufen werden, damit Android Audio erlaubt. */
export function unlockAudio(): void {
  const s = loadSave().settings;
  if (s.sfxVolume > 0 || s.musicVolume > 0) audio();
  if (s.musicVolume > 0) startMusic();
}

// ---------- Hintergrundmusik (Musik-Kits) ----------
// Eigene Kompositionen aus src/config/music.json, per WebAudio erzeugt. Die Steuerung
// (MusicDirector) plant Töne mit Vorlauf; hier nur Taktgeber, Lautstärke und Zustand.

let director: MusicDirector | null = null;
let musicTimer: number | null = null;
let scene: MusicScene = 'menu';
let intense = false;

function musicOn(): boolean {
  return loadSave().settings.musicVolume > 0 || !!director?.previewing;
}

function ensureDirector(): MusicDirector | null {
  if (director) return director;
  const a = audio();
  if (!a || !musicBus) return null;
  const out = new WebAudioMusicOut(
    a,
    musicBus,
    () => loadSave().settings.effects === 'low',
    () => (loadSave().settings.musicVolume > 0 ? 0 : 0.35),
  );
  director = new MusicDirector(out, progression().data.musicKit || DEFAULT_MUSIC_KIT);
  director.setLowQuality(loadSave().settings.effects === 'low');
  director.setScene(scene);
  director.setIntense(intense);
  return director;
}

function musicTick(): void {
  if (!director) return;
  // Lautstärke 0: nicht weiter planen (der Musik-Bus ist dann ohnehin stumm)
  if (!musicOn()) return stopMusic();
  if (ctx?.state !== 'running') return;
  director.setLowQuality(loadSave().settings.effects === 'low');
  director.tick();
}

export function startMusic(): void {
  if (musicTimer !== null || !musicOn()) return;
  if (!ensureDirector()) return;
  musicTick();
  musicTimer = window.setInterval(musicTick, 100);
}

export function stopMusic(): void {
  if (musicTimer !== null) window.clearInterval(musicTimer);
  musicTimer = null;
}

/** Menü (auch Ladebildschirm), Kampf oder Ergebnis. */
export function setMusicScene(s: MusicScene): void {
  if (s === scene && s !== 'result') return;
  scene = s;
  if (s !== 'match') intense = false;
  director?.setScene(s);
}

/** Endphase (letzte Minute, Doppel-Mana, Verlängerung). */
export function setMusicIntense(on: boolean): void {
  if (intense === on) return;
  intense = on;
  director?.setIntense(on);
}

/** Siegesfanfare bzw. Niederlagen-Jingle. */
export function musicStinger(kind: StingerKind): void {
  scene = 'result';
  intense = false;
  if (director && musicOn()) director.stinger(kind);
  else director?.setScene('result');
}

/** Gewähltes Kit sofort übernehmen ('aus' = keine Musik). */
export function setMusicKit(id: string): void {
  director?.setKit(id);
}

/** In ein Kit hineinhören (auch wenn die Musik leise gestellt ist). */
export function previewMusicKit(id: string): void {
  const d = ensureDirector();
  if (!d) return;
  d.startPreview(id);
  if (musicTimer === null) {
    musicTick();
    musicTimer = window.setInterval(musicTick, 100);
  }
}

export function stopMusicPreview(): void {
  director?.stopPreview();
}

export function musicPreviewing(): string | null {
  return director?.previewing ?? null;
}

// App im Hintergrund: Audio anhalten (keine Musik, kein Akku-Verbrauch), danach weiter
document.addEventListener('visibilitychange', () => {
  director?.setHidden(document.hidden);
  if (!ctx) return;
  if (document.hidden) void ctx.suspend();
  else void ctx.resume();
});
