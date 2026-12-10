// Anbindung an Android über Capacitor: Vibration, Zurück-Taste, Statusleiste.
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { App } from '@capacitor/app';
import { StatusBar } from '@capacitor/status-bar';
import { loadSave } from './storage';

export const isNative = Capacitor.isNativePlatform();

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

export function initNative(onBack: () => void): void {
  if (!isNative) return;
  void StatusBar.hide().catch(() => undefined);
  void App.addListener('backButton', () => onBack());
}

export function exitApp(): void {
  if (isNative) void App.exitApp();
}
