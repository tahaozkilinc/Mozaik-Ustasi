import { Capacitor } from '@capacitor/core';

/*
 * Offline play. The native app carries every file inside it. On the web, the service
 * worker caches the whole game on the first visit; from then on it opens without a
 * connection, best from an icon on the home screen.
 */

export type OfflineStatus = 'app' | 'ready' | 'preparing' | 'unavailable';

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPrompt | null = null;
const listeners = new Set<() => void>();

/** Holds on to the browser's install offer so Settings can make it when asked. */
export function listenForInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as InstallPrompt;
    listeners.forEach((listener) => listener());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((listener) => listener());
  });
}

export function onInstallChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function canInstall(): boolean {
  return deferred !== null;
}

export async function install(): Promise<boolean> {
  const offer = deferred;
  if (!offer) return false;
  deferred = null;
  await offer.prompt();
  const choice = await offer.userChoice;
  return choice.outcome === 'accepted';
}

/** Already opened from a home-screen icon. */
export function isStandalone(): boolean {
  const ios = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios || (globalThis.matchMedia?.('(display-mode: standalone)').matches ?? false);
}

/** iPhone and iPad Safari add to the home screen from the Share menu, never by prompt. */
export function needsShareMenu(): boolean {
  const apple = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return apple && !isStandalone() && !Capacitor.isNativePlatform();
}

export async function offlineStatus(): Promise<OfflineStatus> {
  if (Capacitor.isNativePlatform()) return 'app';
  if (!import.meta.env.PROD || import.meta.env.MODE === 'artifact') return 'unavailable';
  if (!('serviceWorker' in navigator)) return 'unavailable';
  const registration = await navigator.serviceWorker.getRegistration();
  // A worker only activates once every file of the game is in its cache.
  return registration?.active ? 'ready' : 'preparing';
}
