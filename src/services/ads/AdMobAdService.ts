import type { AdFormat, AdPlacement, AdPrivacy, AdResult, AdService } from './AdService';
import type { AdPlatform, AdUnits } from './adConfig';

/*
 * Google AdMob behind the game's AdService, through @capacitor-community/admob.
 *
 * - No ad is requested before the consent step has run: Google's consent form (UMP) where
 *   privacy law needs one, then Apple's tracking prompt on iOS. Saying no still allows ads,
 *   just not personalised ones.
 * - A reward is granted only when the SDK reports the ad watched to the end, never for
 *   closing it early, and at most once per ad.
 * - Ads load ahead of time; a failed load waits longer each time before trying again, so a
 *   phone without a connection does not ask for ads over and over.
 * - Game sound pauses while an ad plays.
 */

export interface ConsentInfo {
  readonly status: string;
  readonly canRequestAds: boolean;
  readonly isConsentFormAvailable?: boolean;
  readonly privacyOptionsRequirementStatus: string;
}

/** The part of the AdMob plugin this service uses, so tests can stand in for it. */
export interface AdMobBridge {
  initialize(options: {
    initializeForTesting: boolean;
    tagForChildDirectedTreatment: boolean;
    tagForUnderAgeOfConsent: boolean;
    maxAdContentRating: 'General' | 'ParentalGuidance' | 'Teen' | 'MatureAudience';
  }): Promise<void>;
  requestConsentInfo(): Promise<ConsentInfo>;
  showConsentForm(): Promise<ConsentInfo>;
  showPrivacyOptionsForm(): Promise<void>;
  trackingAuthorizationStatus(): Promise<{ status: string }>;
  requestTrackingAuthorization(): Promise<void>;
  prepareRewardVideoAd(options: { adId: string; isTesting: boolean }): Promise<unknown>;
  /** Resolves once the reward is earned; rejects when the ad closes without one. */
  showRewardVideoAd(): Promise<{ type: string; amount: number }>;
  prepareInterstitial(options: { adId: string; isTesting: boolean }): Promise<unknown>;
  showInterstitial(): Promise<void>;
  addListener(event: string, listener: () => void): Promise<{ remove(): Promise<void> }>;
}

export interface AdMobHooks {
  /** An ad has taken over the screen: silence the game. */
  readonly onOpen: () => void;
  readonly onClose: () => void;
}

/** Event names as the plugin sends them. */
export const AD_EVENTS = {
  rewardedDismissed: 'onRewardedVideoAdDismissed',
  rewardedFailedToShow: 'onRewardedVideoAdFailedToShow',
  interstitialDismissed: 'interstitialAdDismissed',
  interstitialFailedToShow: 'interstitialAdFailedToShow',
} as const;

const FIRST_RETRY_MS = 15_000;
const MAX_RETRY_MS = 5 * 60_000;
/** Longer than any rewarded ad; only a stuck SDK ever reaches it. */
const SHOW_TIMEOUT_MS = 3 * 60_000;

type LoadState = 'idle' | 'loading' | 'ready';

/** How the plugin says the player closed a rewarded ad before earning the reward. */
const CANCELLED = 'REWARDED_AD_CANCELLED';

function isCancel(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === CANCELLED;
}

export class AdMobAdService implements AdService, AdPrivacy {
  private bridge: AdMobBridge | null = null;
  private canRequestAds = false;
  private privacyRequired = false;
  private showing = false;
  private readonly state: Record<AdFormat, LoadState> = { rewarded: 'idle', interstitial: 'idle' };
  private readonly retryDelay: Record<AdFormat, number> = {
    rewarded: FIRST_RETRY_MS,
    interstitial: FIRST_RETRY_MS,
  };
  private readonly retryTimer: Record<AdFormat, ReturnType<typeof setTimeout> | null> = {
    rewarded: null,
    interstitial: null,
  };
  private closed: { resolve: () => void } | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly load: () => Promise<AdMobBridge>,
    private readonly platform: AdPlatform,
    private readonly units: AdUnits,
    private readonly hooks: AdMobHooks,
  ) {}

  /** Runs the consent step, then loads the first ads. Safe to call once at start-up. */
  async start(): Promise<void> {
    const bridge = await this.load();
    await bridge.initialize({
      initializeForTesting: this.units.testing,
      // A general-audience puzzle game: no child-directed treatment, family-safe ads only.
      tagForChildDirectedTreatment: false,
      tagForUnderAgeOfConsent: false,
      maxAdContentRating: 'ParentalGuidance',
    });
    for (const event of Object.values(AD_EVENTS)) {
      await bridge.addListener(event, () => this.closed?.resolve());
    }
    this.bridge = bridge;
    await this.gatherConsent(bridge);
    if (this.platform === 'ios') await this.askToTrack(bridge);
    this.preload('rewarded');
    this.preload('interstitial');
  }

  /** The connection came back: try again now rather than at the end of a long wait. */
  retryNow(): void {
    for (const format of ['rewarded', 'interstitial'] as const) {
      if (this.state[format] !== 'idle') continue;
      this.retryDelay[format] = FIRST_RETRY_MS;
      this.preload(format);
    }
  }

  isReady(format: AdFormat): boolean {
    return this.canRequestAds && !this.showing && this.state[format] === 'ready';
  }

  async show(format: AdFormat, _placement: AdPlacement): Promise<AdResult> {
    const bridge = this.bridge;
    if (!bridge || !this.isReady(format)) return 'unavailable';
    this.showing = true;
    this.state[format] = 'idle';
    const closed = this.waitForClose();
    this.hooks.onOpen();
    try {
      if (format === 'rewarded') {
        const outcome = await bridge.showRewardVideoAd().then(
          (): AdResult => 'completed',
          (error: unknown): AdResult => (isCancel(error) ? 'skipped' : 'unavailable'),
        );
        // The reward arrives while the ad is still on screen; the game resumes once it
        // closes. An ad that never appeared sends no close event to wait for.
        if (outcome !== 'unavailable') await closed;
        return outcome;
      }
      await bridge.showInterstitial();
      await closed;
      return 'completed';
    } catch {
      return 'unavailable';
    } finally {
      this.closed = null;
      this.showing = false;
      this.hooks.onClose();
      this.preload(format);
    }
  }

  optionsRequired(): boolean {
    return this.privacyRequired;
  }

  async showOptions(): Promise<void> {
    const bridge = this.bridge;
    if (!bridge) return;
    await bridge.showPrivacyOptionsForm().catch(() => undefined);
    await this.refreshConsent(bridge);
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private async gatherConsent(bridge: AdMobBridge): Promise<void> {
    try {
      let info = await bridge.requestConsentInfo();
      if (info.status === 'REQUIRED' && info.isConsentFormAvailable) {
        info = await bridge.showConsentForm();
      }
      this.applyConsent(info);
    } catch {
      // Without an answer from Google (offline, say) the SDK may still know an earlier
      // choice; asking again succeeds once there is a connection.
      await this.refreshConsent(bridge);
    }
  }

  private async refreshConsent(bridge: AdMobBridge): Promise<void> {
    try {
      this.applyConsent(await bridge.requestConsentInfo());
    } catch {
      // Keeps the previous state.
    }
  }

  private applyConsent(info: ConsentInfo): void {
    this.canRequestAds = info.canRequestAds;
    this.privacyRequired = info.privacyOptionsRequirementStatus === 'REQUIRED';
    this.listeners.forEach((listener) => listener());
  }

  private async askToTrack(bridge: AdMobBridge): Promise<void> {
    try {
      const { status } = await bridge.trackingAuthorizationStatus();
      if (status === 'notDetermined') await bridge.requestTrackingAuthorization();
    } catch {
      // Older iOS has no prompt; ads then run without tracking.
    }
  }

  private preload(format: AdFormat): void {
    const bridge = this.bridge;
    if (!bridge || !this.canRequestAds || this.state[format] !== 'idle') return;
    const timer = this.retryTimer[format];
    if (timer) clearTimeout(timer);
    this.retryTimer[format] = null;
    this.state[format] = 'loading';
    const options = { adId: this.units[format], isTesting: this.units.testing };
    const request =
      format === 'rewarded'
        ? bridge.prepareRewardVideoAd(options)
        : bridge.prepareInterstitial(options);
    request.then(
      () => {
        this.state[format] = 'ready';
        this.retryDelay[format] = FIRST_RETRY_MS;
      },
      () => {
        this.state[format] = 'idle';
        const delay = this.retryDelay[format];
        this.retryDelay[format] = Math.min(MAX_RETRY_MS, delay * 2);
        this.retryTimer[format] = setTimeout(() => this.preload(format), delay);
      },
    );
  }

  private waitForClose(): Promise<void> {
    return new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, SHOW_TIMEOUT_MS);
      this.closed = {
        resolve: () => {
          clearTimeout(timeout);
          resolve();
        },
      };
    });
  }
}
