// Soundeffekte und ruhige Hintergrundmusik per WebAudio (synthetisch, keine Dateien).
// Lautstärken für Musik und Effekte getrennt einstellbar.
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

// ---------- Hintergrundmusik ----------
// Langsame, ruhige Akkordfolge in d-Moll mit einzelnen Harfen-Tönen. Wird nur geplant,
// wenn die Musik-Lautstärke > 0 ist; sehr geringe Rechenlast.

const CHORDS = [
  [146.83, 220.0, 293.66], // d
  [116.54, 174.61, 233.08], // B
  [130.81, 196.0, 261.63], // C
  [110.0, 164.81, 220.0], // a
];
const MELODY = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33];
const BAR = 4; // Sekunden pro Akkord

let musicTimer: number | null = null;
let nextBarAt = 0;
let barIndex = 0;

function pad(freq: number, t0: number, dur: number, vol: number): void {
  if (!ctx || !musicBus) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + dur * 0.35);
  g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(musicBus);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function scheduleMusic(): void {
  if (!ctx || !musicBus) return;
  if (loadSave().settings.musicVolume <= 0) return stopMusic();
  if (ctx.state !== 'running') return;
  const now = ctx.currentTime;
  if (nextBarAt < now) nextBarAt = now + 0.1;
  while (nextBarAt < now + BAR * 1.5) {
    const chord = CHORDS[barIndex % CHORDS.length];
    for (const f of chord) pad(f, nextBarAt, BAR + 0.6, 0.05);
    for (let i = 0; i < 2; i++) {
      if (Math.random() < 0.6) {
        const f = MELODY[Math.floor(Math.random() * MELODY.length)];
        tone(f, 1.6, 'sine', 0.05, undefined, Math.max(0, nextBarAt - now) + i * (BAR / 2) + Math.random() * 0.4, musicBus);
      }
    }
    nextBarAt += BAR;
    barIndex++;
  }
}

export function startMusic(): void {
  if (musicTimer !== null || loadSave().settings.musicVolume <= 0) return;
  if (!audio()) return;
  scheduleMusic();
  musicTimer = window.setInterval(scheduleMusic, 1000);
}

export function stopMusic(): void {
  if (musicTimer !== null) window.clearInterval(musicTimer);
  musicTimer = null;
}

// App im Hintergrund: Audio anhalten (keine Musik, kein Akku-Verbrauch)
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) void ctx.suspend();
  else void ctx.resume();
});
