import type { AdFormat, AdPlacement, AdResult, AdService } from './AdService';

/** For a phone build without a working ad SDK: every offer to watch an ad stays hidden. */
export class NoAdService implements AdService {
  isReady(_format: AdFormat): boolean {
    return false;
  }

  show(_format: AdFormat, _placement: AdPlacement): Promise<AdResult> {
    return Promise.resolve('unavailable');
  }
}
