/*
 * Which AdMob ad units the app asks for. Google's sample units always serve test ads and
 * never pay; real units come only from the build environment (GitHub secrets), never from
 * the repository. A build serves real ads only when it asks for them on purpose and every
 * real unit it needs is there: anything less falls back to test ads, because tapping
 * real ads during testing can get an AdMob account closed.
 */

export type AdPlatform = 'android' | 'ios';

export interface AdUnits {
  /** True while the units are Google's samples (and the SDK runs in test mode). */
  readonly testing: boolean;
  readonly rewarded: string;
  readonly interstitial: string;
}

/** Google's published sample units: https://developers.google.com/admob/android/test-ads */
export const TEST_UNITS: Record<AdPlatform, Omit<AdUnits, 'testing'>> = {
  android: {
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
  },
  ios: {
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
  },
};

const TEST_PUBLISHER = 'ca-app-pub-3940256099942544';
const UNIT_PATTERN = /^ca-app-pub-\d{16}\/\d{10}$/;

/** A real ad unit id: the right shape, and not one of Google's samples. */
export function isLiveUnit(id: string | undefined): id is string {
  return id !== undefined && UNIT_PATTERN.test(id) && !id.startsWith(`${TEST_PUBLISHER}/`);
}

export interface AdEnvironment {
  readonly VITE_ADS_LIVE?: string;
  readonly VITE_ADS_OFF?: string;
  readonly VITE_ADMOB_ANDROID_REWARDED?: string;
  readonly VITE_ADMOB_ANDROID_INTERSTITIAL?: string;
  readonly VITE_ADMOB_IOS_REWARDED?: string;
  readonly VITE_ADMOB_IOS_INTERSTITIAL?: string;
}

/** A build without ads (no AdMob secrets yet): the AdMob plugin is not even in the app. */
export function adsOff(env: AdEnvironment): boolean {
  return env.VITE_ADS_OFF === '1';
}

export function resolveAdUnits(platform: AdPlatform, env: AdEnvironment): AdUnits {
  const live =
    platform === 'android'
      ? {
          rewarded: env.VITE_ADMOB_ANDROID_REWARDED,
          interstitial: env.VITE_ADMOB_ANDROID_INTERSTITIAL,
        }
      : { rewarded: env.VITE_ADMOB_IOS_REWARDED, interstitial: env.VITE_ADMOB_IOS_INTERSTITIAL };
  if (env.VITE_ADS_LIVE === '1' && isLiveUnit(live.rewarded) && isLiveUnit(live.interstitial)) {
    return { testing: false, rewarded: live.rewarded, interstitial: live.interstitial };
  }
  return { testing: true, ...TEST_UNITS[platform] };
}
