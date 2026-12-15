import type { AdFormat, AdPlacement, AdResult, AdService } from './AdService';

/** Shows a stand-in full-screen ad; resolves true when it ran to the end. */
export type FakeAdPresenter = (format: AdFormat) => Promise<boolean>;

export class FakeAdService implements AdService {
  private simulatedReady = true;

  constructor(private readonly present: FakeAdPresenter) {}

  /** Dev menu switch for testing the "no fill" paths. */
  setSimulatedReady(ready: boolean): void {
    this.simulatedReady = ready;
  }

  get simulatedReadiness(): boolean {
    return this.simulatedReady;
  }

  isReady(_format: AdFormat): boolean {
    return this.simulatedReady;
  }

  async show(format: AdFormat, _placement: AdPlacement): Promise<AdResult> {
    if (!this.isReady(format)) return 'unavailable';
    return (await this.present(format)) ? 'completed' : 'skipped';
  }
}
