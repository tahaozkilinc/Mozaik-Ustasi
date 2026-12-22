import { Capacitor } from '@capacitor/core';

/**
 * Production web only: in dev the service worker would serve stale modules, the claude.ai
 * page refuses one, and the native app already carries every file (a cache there would
 * only keep serving an old version after an update).
 */
export function registerServiceWorker(): void {
  if (__NATIVE__ || !import.meta.env.PROD || import.meta.env.MODE === 'artifact') return;
  if (Capacitor.isNativePlatform()) return;
  if (!('serviceWorker' in navigator)) return;
  const register = (): void => {
    navigator.serviceWorker.register('./sw.js').catch((error: unknown) => {
      console.warn('service worker registration failed', error);
    });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
