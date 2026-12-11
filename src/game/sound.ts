// Soundeffekte und Hintergrundmusik (Musik-Kits) per WebAudio (synthetisch, keine Dateien).
// Bus-Struktur, Begrenzer und Diagnose: audio/engine.ts. Musik: offline gerenderte Puffer
// (audio/musicLibrary.ts), gesteuert vom MusicDirector. Lautstärken für Musik und Effekte getrennt.
import { MusicDirector, type MusicScene } from '../logic/music/director';
import { KIT_OFF, kitById, type StingerKind } from '../logic/music/musicConfig';
import { soundsFor, type SoundLookup } from '../logic/audio/soundEvents';
import type { AttackSoundMode } from '../logic/audio/mixer';
import type { MatchEvent } from '../logic/match';
import { StartSoundGate } from '../logic/audio/startSound';
import { getAudioConfig } from '../logic/audio/audioConfig';
import { DEFAULT_MUSIC_KIT } from '../logic/progress/progressState';
import { AudioEngine, type AudioDiagnostics, type SfxBus } from './audio/engine';
import { MusicLibrary } from './audio/musicLibrary';
import { SfxPlayer } from './audio/sfxPlayer';
import { progression } from './progressStorage';
import { loadSave } from './storage';

type SoundName = 'click' | 'card' | 'spell' | 'win' | 'lose' | 'error' | 'wave';

let engine: AudioEngine | null = null;
let library: MusicLibrary | null = null;
let director: MusicDirector | null = null;
let sfx: SfxPlayer | null = null;
let scene: MusicScene = 'loading';
let intense = false;
const lastPlayed: Partial<Record<SoundName, number>> = {};

function kitId(): string {
  return progression().data.musicKit || DEFAULT_MUSIC_KIT;
}

/** Audio-Kontext und Busse (einmalig). Darf vor der ersten Berührung erzeugt werden. */
export function audioEngine(): AudioEngine | null {
  if (!engine) {
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const AC = w.AudioContext ?? w.webkitAudioContext;
    if (!AC) return null;
    try {
      engine = new AudioEngine(new AC({ latencyHint: 'playback' }));
    } catch {
      return null;
    }
    library = new MusicLibrary(engine, () => (loadSave().settings.musicVolume > 0 ? 0 : 0.35));
    director = new MusicDirector(library, kitId());
    library.onReady = () => director?.tick();
    sfx = new SfxPlayer(engine);
    director.setScene(scene);
    applyVolumes();
    window.setInterval(() => director?.tick(), 100);
  }
  const ctx = engine.ctx;
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume().catch(() => undefined);
  return engine;
}

function musicWanted(): boolean {
  return loadSave().settings.musicVolume > 0 && kitId() !== KIT_OFF;
}

/** Überträgt die Lautstärken aus den Einstellungen sofort (geglättet). */
export function applyVolumes(): void {
  if (!engine) return;
  const s = loadSave().settings;
  engine.setVolumes(s.musicVolume, s.sfxVolume);
  if (musicWanted()) {
    library!.want(kitId());
    library!.pumpInBackground();
  }
  if (s.sfxVolume > 0) sfxInBackground();
}

// ---------- Spielklänge (vorgerendert, mit Mixer) ----------

let sfxPumping = false;

/** Restliche Spielklänge in kleinen Portionen rendern (ohne das Bild zu blockieren). */
function sfxInBackground(): void {
  if (!sfx || sfxPumping || sfx.progress >= 1) return;
  sfxPumping = true;
  const step = (): void => {
    if (!sfx || sfx.pump(6)) {
      sfxPumping = false;
      return;
    }
    window.setTimeout(step, 0);
  };
  window.setTimeout(step, 0);
}

/** Ladebildschirm: Spielklänge im Zeitbudget rendern. Liefert true, wenn alle fertig (oder nicht nötig) sind. */
export function pumpSfx(budgetMs: number): boolean {
  if (!sfx || loadSave().settings.sfxVolume <= 0) return true;
  return sfx.pump(budgetMs);
}

export function sfxLoadProgress(): number {
  if (!sfx || loadSave().settings.sfxVolume <= 0) return 1;
  return sfx.progress;
}

/** Angriffsgeräusche nach Einstellung; Effekte-Qualität "Niedrig" wirkt wie "Reduziert". */
export function attackSoundMode(setting: AttackSoundMode, effects: string): AttackSoundMode {
  return setting === 'all' && effects === 'low' ? 'reduced' : setting;
}

/** Spielklänge zu den Ereignissen eines Simulationsschritts (nur Platzieren, Angriff, Zauber, Fähigkeit, Turm). */
export function playMatchSounds(events: readonly MatchEvent[], look: SoundLookup, arenaWidth: number): void {
  const s = loadSave().settings;
  if (s.sfxVolume <= 0) return;
  const e = audioEngine();
  if (!e || !sfx || e.ctx.state !== 'running') return;
  sfx.setMode(attackSoundMode(s.attackSounds, s.effects));
  const kit = kitById(kitId());
  const key = kit ? { root: kit.root, scale: kit.scale } : null;
  for (const ev of events) for (const r of soundsFor(ev, look)) sfx.play(r, arenaWidth, key);
}

/** Match verlassen: laufende Spielklänge leise beenden. */
export function stopMatchSounds(): void {
  sfx?.stopAll();
}

// ---------- einfache Oberflächen-Klänge (Menü, Knöpfe, Ergebnis) ----------

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0, bus: SfxBus = 'ui'): void {
  const e = audioEngine();
  if (!e) return;
  const a = e.ctx;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  // Einblendung 5 ms, Ausblendung mindestens 20 ms (keine Klicks)
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.005);
  gain.gain.setTargetAtTime(0, t0 + 0.005, Math.max(0.02, dur) / 4);
  osc.connect(gain).connect(e.sub[bus]);
  osc.start(t0);
  osc.stop(t0 + Math.max(0.02, dur) * 1.6 + 0.03);
  e.voices++;
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
    e.voices--;
  };
}

const MIN_GAP = 40;

export function playSound(name: SoundName): void {
  if (loadSave().settings.sfxVolume <= 0) return;
  const now = performance.now();
  if (now - (lastPlayed[name] ?? 0) < MIN_GAP) return;
  lastPlayed[name] = now;
  switch (name) {
    case 'click':
      tone(660, 0.06, 'square', 0.05);
      break;
    case 'card':
      tone(330, 0.12, 'triangle', 0.12, 520);
      break;
    case 'spell':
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
  if (s.sfxVolume > 0 || s.musicVolume > 0) audioEngine();
  if (musicWanted() && library) {
    library.want(kitId());
    library.pumpInBackground();
  }
  director?.tick();
}

// ---------- Hintergrundmusik (Musik-Kits) ----------

/** Rendert Musik im Zeitbudget des Ladebildschirms. Liefert true, wenn die gewünschten Stücke fertig sind. */
export function pumpMusic(budgetMs: number): boolean {
  if (!library || !musicWanted()) return true;
  library.pump(budgetMs);
  return library.progress(kitId(), ['intro', 'menu']) >= 1;
}

/** Fortschritt des gewählten Kits (Startsound und Menü) für den Ladebalken. */
export function musicLoadProgress(): number {
  if (!library || !musicWanted()) return 1;
  return library.progress(kitId(), ['intro', 'menu']);
}

/** Ladebildschirm: Musik des gewählten Kits vorbereiten (Startsound und Menü zuerst). */
export function prepareMusic(): void {
  if (!audioEngine() || !musicWanted()) return;
  library!.want(kitId(), ['intro', 'menu']);
}

// ---------- Startsound ----------

const startGate = new StartSoundGate();

/** Ist der Startsound des gewählten Kits gerendert (bzw. nicht nötig)? */
export function introReady(): boolean {
  if (!library || !musicWanted() || !loadSave().settings.startSound) return true;
  return library.ready(kitId(), 'intro');
}

/** Rendert nur den Startsound (zuerst, damit er sofort bereit ist). */
export function renderIntro(budgetMs: number): void {
  if (!library || !musicWanted() || !loadSave().settings.startSound) return;
  library.pump(budgetMs);
}

/**
 * Startsound zu Beginn des Ladebildschirms (nur beim Kaltstart). Wartet kurz, ob der Audio-Kontext ohne
 * Berührung startet; bleibt er gesperrt, entfällt der Startsound still (Menümusik ab der ersten Berührung).
 * Liefert die Länge in Sekunden (0 = kein Startsound).
 */
export async function playStartSound(): Promise<number> {
  const e = audioEngine();
  if (!e || !library || !director) return 0;
  const s = loadSave().settings;
  if (e.ctx.state !== 'running') {
    await Promise.race([e.ctx.resume().catch(() => undefined), new Promise((r) => window.setTimeout(r, getAudioConfig().intro.unlockWaitMs))]);
  }
  const ok = startGate.decide({ enabled: s.startSound, kit: kitId(), musicVolume: s.musicVolume, contextState: e.ctx.state, ready: library.ready(kitId(), 'intro') });
  e.introState = startGate.last ?? '–';
  if (!ok || !director.playIntro()) return 0;
  return Math.min(getAudioConfig().intro.maxSeconds, library.duration(kitId(), 'intro'));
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
  director?.playStinger(kind);
}

/** Gewähltes Kit sofort übernehmen ('aus' = keine Musik); fehlende Stücke werden im Hintergrund gerendert. */
export function setMusicKit(id: string): void {
  if (library && id !== KIT_OFF) {
    library.want(id, scene === 'match' ? ['match', 'intense'] : ['menu']);
    library.pumpInBackground();
  }
  director?.setKit(id);
}

/** Fortschritt des Renderns eines Kits (für die Anzeige beim Kit-Wechsel). */
export function kitRenderProgress(id: string): number {
  if (!library || id === KIT_OFF) return 1;
  return library.progress(id, ['menu', 'match']);
}

/** In ein Kit hineinhören (auch wenn die Musik leise gestellt ist). */
export function previewMusicKit(id: string): void {
  const e = audioEngine();
  if (!e || !library || !director) return;
  library.wantPiece(id, 'match');
  library.pumpInBackground();
  director.startPreview(id);
}

export function stopMusicPreview(): void {
  director?.stopPreview();
}

export function musicPreviewing(): string | null {
  return director?.previewing ?? null;
}

/** Diagnose-Werte (Einstellung "Audio-Diagnose anzeigen"). */
export function audioDiagnostics(): AudioDiagnostics | null {
  return engine ? engine.sample() : null;
}

/** Speicher der gerenderten Musik (Bytes). */
export function musicBytes(): number {
  return library?.bytes ?? 0;
}

// App im Hintergrund: Audio anhalten (keine Musik, kein Akku-Verbrauch), danach nahtlos weiter
document.addEventListener('visibilitychange', () => {
  director?.setHidden(document.hidden);
  if (!engine) return;
  if (document.hidden) void engine.ctx.suspend();
  else void engine.ctx.resume().catch(() => undefined);
});

