/**
 * The brief says both "after level 12" and "none in the first 20 levels"; the stricter
 * rule wins, so the first interstitial can follow level 21.
 */
export const INTERSTITIAL_FIRST_LEVEL = 21;
export const INTERSTITIAL_LEVEL_GAP = 3;

export interface InterstitialContext {
  readonly completedLevel: number;
  readonly lastInterstitialLevel: number | null;
  readonly adsRemoved: boolean;
  readonly adReady: boolean;
}

export function shouldShowInterstitial(context: InterstitialContext): boolean {
  if (context.adsRemoved || !context.adReady) return false;
  if (context.completedLevel < INTERSTITIAL_FIRST_LEVEL) return false;
  if (context.lastInterstitialLevel === null) return true;
  return context.completedLevel - context.lastInterstitialLevel >= INTERSTITIAL_LEVEL_GAP;
}
