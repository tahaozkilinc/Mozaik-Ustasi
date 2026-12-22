import type { ProductId } from '../../core/economy';
import type { PurchaseResult, PurchaseService, StoreProduct } from './PurchaseService';

/**
 * The phone build until App Store / Google Play billing is connected: nothing is for sale,
 * so nothing can be had without paying. The stand-in purchase dialog exists only in the
 * web build used for development.
 */
export class ClosedStore implements PurchaseService {
  products(): Promise<readonly StoreProduct[]> {
    return Promise.resolve([]);
  }

  purchase(_id: ProductId): Promise<PurchaseResult> {
    return Promise.resolve('failed');
  }

  restore(): Promise<readonly ProductId[]> {
    return Promise.resolve([]);
  }
}
