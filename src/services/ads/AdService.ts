export type AdFormat = 'rewarded' | 'interstitial';
export type AdPlacement = 'booster' | 'continue' | 'level_end' | 'energy';
export type AdResult = 'completed' | 'skipped' | 'unavailable';

/** What the game needs from an ad SDK; AdMob, AppLovin etc. sit behind this later. */
export interface AdService {
  isReady(format: AdFormat): boolean;
  show(format: AdFormat, placement: AdPlacement): Promise<AdResult>;
}

/** The consent choices privacy law requires the player to be able to revisit. */
export interface AdPrivacy {
  /** True when the player's region requires a way back into the consent choices. */
  optionsRequired(): boolean;
  showOptions(): Promise<void>;
  /** Called whenever optionsRequired() may have changed. */
  onChange(listener: () => void): () => void;
}
