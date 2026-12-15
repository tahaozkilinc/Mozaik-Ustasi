import type { ProductId } from '../../core/economy';

export interface StoreProduct {
  readonly id: ProductId;
  /** Localised by the store; the game never formats prices itself. */
  readonly price: string;
}

export type PurchaseResult = 'purchased' | 'cancelled' | 'failed';

/** What the game needs from StoreKit / Play Billing (e.g. via RevenueCat) later. */
export interface PurchaseService {
  products(): Promise<readonly StoreProduct[]>;
  purchase(id: ProductId): Promise<PurchaseResult>;
  restore(): Promise<readonly ProductId[]>;
}
