import { Capacitor } from '@capacitor/core';

/*
 * Whether the game opens without a connection. The phone app carries every file inside it.
 * The web build used for development caches the game in a service worker on its first
 * visit.
 */

export type OfflineStatus = 'app' | 'ready' | 'preparing' | 'unavailable';

export async function offlineStatus(): Promise<OfflineStatus> {
  if (__NATIVE__ || Capacitor.isNativePlatform()) return 'app';
  if (!import.meta.env.PROD || import.meta.env.MODE === 'artifact') return 'unavailable';
  if (!('serviceWorker' in navigator)) return 'unavailable';
  const registration = await navigator.serviceWorker.getRegistration();
  // A worker only activates once every file of the game is in its cache.
  return registration?.active ? 'ready' : 'preparing';
}
