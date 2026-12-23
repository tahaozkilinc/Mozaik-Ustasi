import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultSave, lockDevState } from '../../core/save';
import { ClosedStore } from '../purchase/ClosedStore';
import { AD_EVENTS, AdMobAdService, type AdMobBridge, type ConsentInfo } from './AdMobAdService';
import { adsOff, isLiveUnit, resolveAdUnits, TEST_UNITS } from './adConfig';

const LIVE_REWARDED = 'ca-app-pub-1234567890123456/1111111111';
const LIVE_INTERSTITIAL = 'ca-app-pub-1234567890123456/2222222222';

describe('ad unit config', () => {
  it('turns ads off only when the build says so', () => {
    expect(adsOff({ VITE_ADS_OFF: '1' })).toBe(true);
    expect(adsOff({})).toBe(false);
    expect(adsOff({ VITE_ADS_OFF: '0', VITE_ADS_LIVE: '1' })).toBe(false);
  });

  it('serves Google test units unless real ones are asked for and complete', () => {
    expect(resolveAdUnits('android', {})).toEqual({ testing: true, ...TEST_UNITS.android });
    expect(
      resolveAdUnits('android', {
        VITE_ADMOB_ANDROID_REWARDED: LIVE_REWARDED,
        VITE_ADMOB_ANDROID_INTERSTITIAL: LIVE_INTERSTITIAL,
      }).testing,
    ).toBe(true);
    expect(
      resolveAdUnits('android', {
        VITE_ADS_LIVE: '1',
        VITE_ADMOB_ANDROID_REWARDED: LIVE_REWARDED,
      }).testing,
    ).toBe(true);
  });

  it('uses the real units of the right platform when everything is there', () => {
    const env = {
      VITE_ADS_LIVE: '1',
      VITE_ADMOB_IOS_REWARDED: LIVE_REWARDED,
      VITE_ADMOB_IOS_INTERSTITIAL: LIVE_INTERSTITIAL,
    };
    expect(resolveAdUnits('ios', env)).toEqual({
      testing: false,
      rewarded: LIVE_REWARDED,
      interstitial: LIVE_INTERSTITIAL,
    });
    expect(resolveAdUnits('android', env).testing).toBe(true);
  });

  it('refuses malformed ids and Google samples as real units', () => {
    expect(isLiveUnit(LIVE_REWARDED)).toBe(true);
    expect(isLiveUnit(TEST_UNITS.ios.rewarded)).toBe(false);
    expect(isLiveUnit('ca-app-pub-123/456')).toBe(false);
    expect(isLiveUnit('ca-app-pub-1234567890123456~1111111111')).toBe(false);
    expect(isLiveUnit(undefined)).toBe(false);
  });
});

type Listener = () => void;

/** A stand-in AdMob plugin whose answers each test sets. */
function fakeBridge(consent: Partial<ConsentInfo> = {}) {
  const listeners = new Map<string, Listener[]>();
  const emit = (event: string): void => listeners.get(event)?.forEach((listener) => listener());
  const info: ConsentInfo = {
    status: 'NOT_REQUIRED',
    canRequestAds: true,
    privacyOptionsRequirementStatus: 'NOT_REQUIRED',
    ...consent,
  };
  const bridge = {
    initialize: vi.fn(() => Promise.resolve()),
    requestConsentInfo: vi.fn(() => Promise.resolve(info)),
    showConsentForm: vi.fn(() =>
      Promise.resolve({ ...info, status: 'OBTAINED', canRequestAds: true }),
    ),
    showPrivacyOptionsForm: vi.fn(() => Promise.resolve()),
    trackingAuthorizationStatus: vi.fn(() => Promise.resolve({ status: 'notDetermined' })),
    requestTrackingAuthorization: vi.fn(() => Promise.resolve()),
    prepareRewardVideoAd: vi.fn((_options: { adId: string; isTesting: boolean }) =>
      Promise.resolve({}),
    ),
    showRewardVideoAd: vi.fn(() => Promise.resolve({ type: 'coins', amount: 1 })),
    prepareInterstitial: vi.fn((_options: { adId: string; isTesting: boolean }) =>
      Promise.resolve({}),
    ),
    showInterstitial: vi.fn(() => Promise.resolve()),
    addListener: vi.fn((event: string, listener: Listener) => {
      listeners.set(event, [...(listeners.get(event) ?? []), listener]);
      return Promise.resolve({ remove: () => Promise.resolve() });
    }),
  } satisfies AdMobBridge;
  return { bridge, emit };
}

function service(bridge: AdMobBridge, platform: 'android' | 'ios' = 'android') {
  const hooks = { onOpen: vi.fn(), onClose: vi.fn() };
  const ads = new AdMobAdService(
    () => Promise.resolve(bridge),
    platform,
    resolveAdUnits(platform, {}),
    hooks,
  );
  return { ads, hooks };
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('AdMob ad service', () => {
  it('starts in test mode with family-safe ads and loads both formats', async () => {
    const { bridge } = fakeBridge();
    const { ads } = service(bridge);
    expect(ads.isReady('rewarded')).toBe(false);
    await ads.start();
    await flush();
    expect(bridge.initialize).toHaveBeenCalledWith(
      expect.objectContaining({
        initializeForTesting: true,
        maxAdContentRating: 'ParentalGuidance',
      }),
    );
    expect(bridge.prepareRewardVideoAd).toHaveBeenCalledWith({
      adId: TEST_UNITS.android.rewarded,
      isTesting: true,
    });
    expect(ads.isReady('rewarded')).toBe(true);
    expect(ads.isReady('interstitial')).toBe(true);
    expect(bridge.requestTrackingAuthorization).not.toHaveBeenCalled();
  });

  it('asks for consent first and loads nothing without it', async () => {
    const { bridge } = fakeBridge({
      status: 'REQUIRED',
      canRequestAds: false,
      isConsentFormAvailable: true,
      privacyOptionsRequirementStatus: 'REQUIRED',
    });
    bridge.showConsentForm.mockResolvedValue({
      status: 'REQUIRED',
      canRequestAds: false,
      privacyOptionsRequirementStatus: 'REQUIRED',
    });
    const { ads } = service(bridge);
    await ads.start();
    await flush();
    expect(bridge.showConsentForm).toHaveBeenCalled();
    expect(bridge.prepareRewardVideoAd).not.toHaveBeenCalled();
    expect(ads.isReady('rewarded')).toBe(false);
    expect(ads.optionsRequired()).toBe(true);
    expect(await ads.show('rewarded', 'booster')).toBe('unavailable');
  });

  it("asks iOS players about tracking once Google's consent step is done", async () => {
    const { bridge } = fakeBridge();
    const { ads } = service(bridge, 'ios');
    await ads.start();
    expect(bridge.requestTrackingAuthorization).toHaveBeenCalledTimes(1);
    expect(bridge.requestConsentInfo.mock.invocationCallOrder[0]).toBeLessThan(
      bridge.requestTrackingAuthorization.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it('rewards only an ad watched to the end, after it closes, and silences the game meanwhile', async () => {
    const { bridge, emit } = fakeBridge();
    const { ads, hooks } = service(bridge);
    await ads.start();
    await flush();
    const result = ads.show('rewarded', 'booster');
    await flush();
    expect(hooks.onOpen).toHaveBeenCalled();
    expect(hooks.onClose).not.toHaveBeenCalled();
    let settled = false;
    void result.then(() => (settled = true));
    await flush();
    expect(settled).toBe(false);
    emit(AD_EVENTS.rewardedDismissed);
    expect(await result).toBe('completed');
    expect(hooks.onClose).toHaveBeenCalled();
  });

  it('gives nothing for an ad closed early, and refuses a second show of the same ad', async () => {
    const { bridge, emit } = fakeBridge();
    bridge.showRewardVideoAd.mockImplementation(() => {
      setTimeout(() => emit(AD_EVENTS.rewardedDismissed), 0);
      return Promise.reject(Object.assign(new Error('closed'), { code: 'REWARDED_AD_CANCELLED' }));
    });
    bridge.prepareRewardVideoAd.mockImplementation(() => new Promise(() => undefined));
    const { ads } = service(bridge);
    await ads.start();
    // The first load never finishes here, so mark it loaded by hand.
    (ads as unknown as { state: Record<string, string> }).state.rewarded = 'ready';
    expect(await ads.show('rewarded', 'continue')).toBe('skipped');
    expect(ads.isReady('rewarded')).toBe(false);
    expect(await ads.show('rewarded', 'continue')).toBe('unavailable');
  });

  it('reports an ad that failed to appear without waiting for it to close', async () => {
    const { bridge } = fakeBridge();
    bridge.showRewardVideoAd.mockRejectedValue(
      Object.assign(new Error('no view'), { code: 'REWARDED_AD_SHOW_FAILED' }),
    );
    const { ads, hooks } = service(bridge);
    await ads.start();
    await flush();
    expect(await ads.show('rewarded', 'booster')).toBe('unavailable');
    expect(hooks.onClose).toHaveBeenCalled();
  });

  it('shows an interstitial and resumes when it closes', async () => {
    const { bridge, emit } = fakeBridge();
    bridge.showInterstitial.mockImplementation(() => {
      setTimeout(() => emit(AD_EVENTS.interstitialDismissed), 0);
      return Promise.resolve();
    });
    const { ads } = service(bridge);
    await ads.start();
    await flush();
    expect(await ads.show('interstitial', 'level_end')).toBe('completed');
    expect(bridge.prepareInterstitial).toHaveBeenCalledTimes(2);
  });

  it('opens the privacy choices form and rereads the consent afterwards', async () => {
    const { bridge } = fakeBridge({ privacyOptionsRequirementStatus: 'REQUIRED' });
    const { ads } = service(bridge);
    const changed = vi.fn();
    ads.onChange(changed);
    await ads.start();
    expect(ads.optionsRequired()).toBe(true);
    await ads.showOptions();
    expect(bridge.showPrivacyOptionsForm).toHaveBeenCalled();
    expect(bridge.requestConsentInfo).toHaveBeenCalledTimes(2);
    expect(changed).toHaveBeenCalledTimes(2);
  });
});

describe('AdMob load retries', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('waits longer after each failed load, and retries at once when back online', async () => {
    const { bridge } = fakeBridge();
    bridge.prepareInterstitial.mockRejectedValue(new Error('offline'));
    const { ads } = service(bridge);
    await ads.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(bridge.prepareInterstitial).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(bridge.prepareInterstitial).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(bridge.prepareInterstitial).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(bridge.prepareInterstitial).toHaveBeenCalledTimes(3);
    // Never more often than every five minutes.
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(bridge.prepareInterstitial.mock.calls.length).toBeLessThanOrEqual(3 + 12 + 4);
    const before = bridge.prepareInterstitial.mock.calls.length;
    bridge.prepareInterstitial.mockResolvedValue({});
    ads.retryNow();
    await vi.advanceTimersByTimeAsync(0);
    expect(bridge.prepareInterstitial).toHaveBeenCalledTimes(before + 1);
    expect(ads.isReady('interstitial')).toBe(true);
  });
});

describe('phone build', () => {
  it('ignores developer unlocks and a hand-edited "ads removed" in the save', () => {
    const edited = {
      ...createDefaultSave(),
      coins: 42,
      devUnlockAll: true,
      adsRemoved: true,
      flagOverrides: { orderedReveal: true },
    };
    const locked = lockDevState(edited);
    expect(locked).toMatchObject({
      coins: 42,
      devUnlockAll: false,
      adsRemoved: false,
      flagOverrides: {},
    });
  });

  it('sells nothing until real billing is connected', async () => {
    const store = new ClosedStore();
    expect(await store.products()).toEqual([]);
    expect(await store.purchase('remove_ads')).toBe('failed');
    expect(await store.restore()).toEqual([]);
  });
});
