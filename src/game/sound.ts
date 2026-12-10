// Einfache Soundeffekte per WebAudio (synthetisch, keine Dateien). Abschaltbar.
import { loadSave } from './storage';

type SoundName = 'click' | 'card' | 'hit' | 'death' | 'tower' | 'spell' | 'win' | 'lose' | 'error' | 'wave';

let ctx: AudioContext | null = null;
const lastPlayed: Partial<Record<SoundName, number>> = {};

function audio(): AudioContext | null {
  if (!ctx) {
    const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0): void {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur: number, vol: number): void {
  const a = audio();
  if (!a) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  const gain = a.createGain();
  gain.gain.value = vol;
  src.buffer = buf;
  src.connect(gain).connect(a.destination);
  src.start();
}

const MIN_GAP: Partial<Record<SoundName, number>> = { hit: 70, death: 90 };

export function playSound(name: SoundName): void {
  if (!loadSave().settings.sound) return;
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
  if (loadSave().settings.sound) audio();
}
