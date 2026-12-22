import type { BoosterKind } from '../../core/boosters';
import type { RevealMode } from '../../core/level';
import type { AdFormat, AdPlacement } from '../ads/AdService';

export type BoosterSource = 'inventory' | 'coins' | 'rewarded_ad' | 'streak_gift';

export type AnalyticsEvent =
  | { name: 'level_start'; params: { level: string; mode: RevealMode; attempt: number } }
  | {
      name: 'level_complete';
      params: { level: string; mode: RevealMode; moves: number; seconds: number; boosters: number };
    }
  | {
      name: 'level_fail';
      params: {
        level: string;
        mode: RevealMode;
        moves: number;
        reason: 'basket_full' | 'tile_cracked' | 'no_move';
      };
    }
  | { name: 'booster_used'; params: { level: string; booster: BoosterKind; source: BoosterSource } }
  | { name: 'ad_requested'; params: { format: AdFormat; placement: AdPlacement } }
  | {
      name: 'ad_completed';
      params: { format: AdFormat; placement: AdPlacement; rewarded: boolean };
    };

export interface QueuedEvent {
  readonly seq: number;
  readonly at: string;
  readonly name: AnalyticsEvent['name'];
  readonly params: AnalyticsEvent['params'];
}

export interface AnalyticsService {
  track(event: AnalyticsEvent): void;
  /** Events waiting for a real backend; nothing is sent anywhere yet. */
  pending(): readonly QueuedEvent[];
  clear(): void;
}
