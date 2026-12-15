export type AdFormat = 'rewarded' | 'interstitial';
export type AdPlacement = 'booster' | 'continue' | 'level_end';
export type AdResult = 'completed' | 'skipped' | 'unavailable';

/** What the game needs from an ad SDK; AdMob, AppLovin etc. sit behind this later. */
export interface AdService {
  isReady(format: AdFormat): boolean;
  show(format: AdFormat, placement: AdPlacement): Promise<AdResult>;
}
