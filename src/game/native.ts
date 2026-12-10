// Anbindung an Android über Capacitor: Vibration, Zurück-Taste, Statusleiste, Bildschirm-an.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { App } from '@capacitor/app';
import { StatusBar } from '@capacitor/status-bar';
import { loadSave } from './storage';

export const isNative = Capacitor.isNativePlatform();

/** Eigenes kleines Android-Plugin (siehe KeepScreenPlugin.java). */
const KeepScreen = registerPlugin<{ set(opts: { on: boolean }): Promise<void> }>('KeepScreen');
let wakeLock: { release(): Promise<void> } | null = null;

export function vibrate(kind: 'light' | 'medium' | 'heavy' | 'success' | 'error'): void {
  if (!loadSave().settings.vibration) return;
  try {
    if (isNative) {
      if (kind === 'success') void Haptics.notification({ type: NotificationType.Success });
      else if (kind === 'error') void Haptics.notification({ type: NotificationType.Error });
      else void Haptics.impact({ style: kind === 'light' ? ImpactStyle.Light : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Heavy });
    } else if (navigator.vibrate) {
      navigator.vibrate(kind === 'light' ? 15 : kind === 'medium' ? 30 : 60);
    }
  } catch {
    // Vibration nicht verfügbar
  }
}

/** Bildschirm anlassen (im Match, wenn eingestellt) oder wieder normal abschalten lassen. */
export function keepScreenOn(on: boolean): void {
  try {
    if (isNative) {
      void KeepScreen.set({ on }).catch(() => undefined);
      return;
    }
    const nav = navigator as unknown as { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } };
    if (on && nav.wakeLock && !wakeLock) {
      void nav.wakeLock.request('screen').then((l) => (wakeLock = l)).catch(() => undefined);
    } else if (!on && wakeLock) {
      void wakeLock.release().catch(() => undefined);
      wakeLock = null;
    }
  } catch {
    // nicht verfügbar
  }
}

export function initNative(onBack: () => void): void {
  if (!isNative) return;
  void StatusBar.hide().catch(() => undefined);
  void App.addListener('backButton', () => onBack());
}

export function exitApp(): void {
  if (isNative) void App.exitApp();
}
