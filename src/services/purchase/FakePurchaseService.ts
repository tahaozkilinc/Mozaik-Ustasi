import { PRODUCT_IDS, type ProductId } from '../../core/economy';
import type { PurchaseResult, PurchaseService, StoreProduct } from './PurchaseService';

export type PurchaseConfirmer = (product: StoreProduct) => Promise<boolean>;

const FAKE_PRICES: Record<ProductId, string> = {
  remove_ads: '$3.99',
  starter_pack: '$1.99',
  coins_small: '$0.99',
  coins_large: '$2.99',
};

/** No store, no money: a confirmation dialog stands in for the platform sheet. */
export class FakePurchaseService implements PurchaseService {
  constructor(private readonly confirm: PurchaseConfirmer) {}

  products(): Promise<readonly StoreProduct[]> {
    return Promise.resolve(PRODUCT_IDS.map((id) => ({ id, price: FAKE_PRICES[id] })));
  }

  async purchase(id: ProductId): Promise<PurchaseResult> {
    return (await this.confirm({ id, price: FAKE_PRICES[id] })) ? 'purchased' : 'cancelled';
  }

  restore(): Promise<readonly ProductId[]> {
    // Entitlements live in the local save until a real store can vouch for them.
    return Promise.resolve([]);
  }
}
