import type { AnalyticsService } from '../analytics/AnalyticsService';
import type { AdFormat, AdPlacement, AdResult, AdService } from './AdService';

/** Wraps any ad backend so swapping the SDK keeps the analytics contract. */
export class TrackedAdService implements AdService {
  constructor(
    private readonly inner: AdService,
    private readonly analytics: AnalyticsService,
  ) {}

  isReady(format: AdFormat): boolean {
    return this.inner.isReady(format);
  }

  async show(format: AdFormat, placement: AdPlacement): Promise<AdResult> {
    this.analytics.track({ name: 'ad_requested', params: { format, placement } });
    const result = await this.inner.show(format, placement);
    if (result !== 'unavailable') {
      this.analytics.track({
        name: 'ad_completed',
        params: { format, placement, rewarded: format === 'rewarded' && result === 'completed' },
      });
    }
    return result;
  }
}
