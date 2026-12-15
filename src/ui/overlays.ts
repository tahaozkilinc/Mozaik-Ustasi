import type { ProductId } from '../core/economy';
import type { MessageKey, Translate } from '../i18n';
import type { StoreProduct } from '../services/purchase/PurchaseService';
import { button } from './components';
import type { DialogHost } from './dialog';
import { h } from './dom';
import { dividerSvg } from './ornament';

export const FAKE_AD_SECONDS = 2;
const RING_RADIUS = 42;

/** Stand-in for a full-screen ad: a short countdown that always completes. */
export function presentFakeAd(root: HTMLElement, t: Translate): Promise<boolean> {
  return new Promise((resolve) => {
    const circumference = 2 * Math.PI * RING_RADIUS;
    const ring = `<svg class="ring" viewBox="0 0 100 100" aria-hidden="true">
      <circle class="track" cx="50" cy="50" r="${RING_RADIUS}" fill="none" stroke-width="8"/>
      <circle class="progress" cx="50" cy="50" r="${RING_RADIUS}" fill="none" stroke-width="8"
        stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="${circumference}"
        transform="rotate(-90 50 50)"/>
    </svg>`;
    const seconds = h('strong', { text: t('ad.seconds', { n: FAKE_AD_SECONDS }) });
    const overlay = h(
      'div',
      { className: 'fake-ad', attrs: { 'data-testid': 'fake-ad', role: 'dialog' } },
      h('span', { className: 'label', text: t('ad.label') }),
      h('div', { html: ring }),
      seconds,
      h('span', { text: t('ad.placeholder') }),
      h('small', { text: t('ad.testNote') }),
    );
    root.append(overlay);
    const progress = overlay.querySelector<SVGCircleElement>('circle.progress');
    const started = performance.now();
    const total = FAKE_AD_SECONDS * 1000;
    const tick = (): void => {
      const elapsed = performance.now() - started;
      const ratio = Math.min(1, elapsed / total);
      progress?.setAttribute('stroke-dashoffset', String(circumference * (1 - ratio)));
      seconds.textContent = t('ad.seconds', {
        n: Math.max(0, Math.ceil((total - elapsed) / 1000)),
      });
      if (ratio < 1) {
        requestAnimationFrame(tick);
        return;
      }
      overlay.remove();
      resolve(true);
    };
    requestAnimationFrame(tick);
  });
}

const PRODUCT_NAME_KEYS: Record<ProductId, MessageKey> = {
  remove_ads: 'shop.removeAds',
  starter_pack: 'shop.starter',
  coins_small: 'shop.coinsSmall',
  coins_large: 'shop.coinsLarge',
};

export function productName(t: Translate, id: ProductId): string {
  return t(PRODUCT_NAME_KEYS[id]);
}

/** Stand-in for the store's purchase sheet. */
export function confirmFakePurchase(
  dialogs: DialogHost,
  t: Translate,
  product: StoreProduct,
): Promise<boolean> {
  return dialogs.open<boolean>(
    ({ close }) =>
      h(
        'div',
        { className: 'stack' },
        h('h2', { text: t('purchase.title') }),
        h('div', { html: dividerSvg(180) }),
        h('p', {
          text: t('purchase.body', { item: productName(t, product.id), price: product.price }),
        }),
        h('p', { className: 'small muted', text: t('purchase.testNote') }),
        button(t('common.confirm'), () => close(true), {
          tone: 'secondary',
          wide: true,
          testId: 'purchase-confirm',
        }),
        button(t('common.cancel'), () => close(false), { wide: true, small: true }),
      ),
    { dismissValue: false, testId: 'purchase-dialog' },
  );
}
