/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
/**
 * True in the phone build (vite --mode native): no developer menu, test hooks, stand-in
 * store or service worker are compiled in.
 */
declare const __NATIVE__: boolean;

interface ImportMetaEnv {
  /** "1" asks for real ads; anything else serves Google's test ads. */
  readonly VITE_ADS_LIVE?: string;
  readonly VITE_ADMOB_ANDROID_REWARDED?: string;
  readonly VITE_ADMOB_ANDROID_INTERSTITIAL?: string;
  readonly VITE_ADMOB_IOS_REWARDED?: string;
  readonly VITE_ADMOB_IOS_INTERSTITIAL?: string;
}
