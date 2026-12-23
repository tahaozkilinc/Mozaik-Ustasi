import { Capacitor } from '@capacitor/core';
import type { AdPrivacy, AdService } from './AdService';
import { AdMobAdService, type AdMobBridge, type AdMobHooks } from './AdMobAdService';
import { adsOff, resolveAdUnits } from './adConfig';
import { NoAdService } from './NoAdService';

/** Lets the first screen draw before Google's consent form can cover it. */
const START_DELAY_MS = 1200;

/** Ads for the phone build: AdMob inside the iOS or Android app, none anywhere else. */
export function createNativeAds(hooks: AdMobHooks): { ads: AdService; privacy: AdPrivacy | null } {
  const platform = Capacitor.getPlatform();
  const native = Capacitor.isNativePlatform() && (platform === 'android' || platform === 'ios');
  if (!native || adsOff(import.meta.env)) {
    return { ads: new NoAdService(), privacy: null };
  }
  const units = resolveAdUnits(platform, import.meta.env);
  const service = new AdMobAdService(loadAdMob, platform, units, hooks);
  window.setTimeout(() => void service.start().catch(() => undefined), START_DELAY_MS);
  window.addEventListener('online', () => service.retryNow());
  return { ads: service, privacy: service };
}

/** The plugin loads on first use, so the web build never carries it. */
async function loadAdMob(): Promise<AdMobBridge> {
  const { AdMob } = await import('@capacitor-community/admob');
  return {
    initialize: (options) =>
      AdMob.initialize({ ...options, maxAdContentRating: options.maxAdContentRating as never }),
    requestConsentInfo: () => AdMob.requestConsentInfo(),
    showConsentForm: () => AdMob.showConsentForm(),
    showPrivacyOptionsForm: () => AdMob.showPrivacyOptionsForm(),
    trackingAuthorizationStatus: () => AdMob.trackingAuthorizationStatus(),
    requestTrackingAuthorization: () => AdMob.requestTrackingAuthorization(),
    prepareRewardVideoAd: (options) => AdMob.prepareRewardVideoAd(options),
    showRewardVideoAd: () => AdMob.showRewardVideoAd(),
    prepareInterstitial: (options) => AdMob.prepareInterstitial(options),
    showInterstitial: () => AdMob.showInterstitial(),
    addListener: (event, listener) => AdMob.addListener(event as never, listener),
  };
}
