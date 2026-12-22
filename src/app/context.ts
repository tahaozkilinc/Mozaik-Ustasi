import type { FeatureFlags } from '../config/flags';
import type { SaveData } from '../core/save';
import type { Locale, Translate } from '../i18n';
import type { FakeAdService } from '../services/ads/FakeAdService';
import type { AdPrivacy, AdService } from '../services/ads/AdService';
import type { AnalyticsService } from '../services/analytics/AnalyticsService';
import type { AudioService, SoundCue } from '../services/audio/AudioService';
import type { MusicService } from '../services/audio/music/MusicService';
import type { HapticCue, HapticsService } from '../services/haptics/HapticsService';
import type { NotificationService } from '../services/notifications/NotificationService';
import type { PurchaseService } from '../services/purchase/PurchaseService';
import type { DialogHost } from '../ui/dialog';
import type { Route } from './routes';

export interface Services {
  readonly ads: AdService;
  /** The fake backend itself, for the developer menu's "no fill" switch; null in the phone build. */
  readonly fakeAds: FakeAdService | null;
  /** Ad consent choices the player can revisit; null where no ads load. */
  readonly adPrivacy: AdPrivacy | null;
  readonly purchases: PurchaseService;
  readonly analytics: AnalyticsService;
  readonly audio: AudioService;
  readonly music: MusicService;
  readonly haptics: HapticsService;
  readonly notifications: NotificationService;
}

/** Everything a scene may touch; scenes never reach for globals. */
export interface AppContext {
  readonly root: HTMLElement;
  readonly dialogs: DialogHost;
  readonly services: Services;
  readonly t: Translate;
  readonly locale: Locale;
  readonly save: SaveData;
  readonly flags: FeatureFlags;
  update(change: (save: SaveData) => SaveData): void;
  navigate(route: Route): void;
  /** Re-reads language and settings and redraws the current screen. */
  refresh(): void;
  feedback(sound: SoundCue, haptic?: HapticCue, strength?: number): void;
}
