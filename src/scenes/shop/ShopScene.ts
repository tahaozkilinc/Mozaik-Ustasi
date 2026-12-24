import type { AppContext } from '../../app/context';
import type { Scene } from '../../app/routes';
import type { ProductId } from '../../core/economy';
import { canBuyProduct, grantProduct } from '../../core/profile';
import type { StoreProduct } from '../../services/purchase/PurchaseService';
import { button, coinBadge, screenHeader, updateCoinBadge } from '../../ui/components';
import { toast } from '../../ui/dialog';
import { h } from '../../ui/dom';
import { productName } from '../../ui/overlays';
import { icon } from '../../ui/icons';
import {
  buyEnergyRefill,
  ENERGY_REFILL_COINS,
  energyStatus,
  FREE_LEVELS,
  MAX_ENERGY,
} from '../../core/energy';

const DESCRIPTION_KEYS = {
  remove_ads: 'shop.removeAds.desc',
  starter_pack: 'shop.starter.desc',
  coins_small: 'shop.coins.desc',
  coins_large: 'shop.coins.desc',
} as const satisfies Record<ProductId, string>;

const FEATURED: ProductId = 'starter_pack';

export function createShopScene(ctx: AppContext): Scene {
  const { t } = ctx;
  const coins = coinBadge(t, ctx.save.coins);
  const list = h('div', { className: 'list' });
  let products: readonly StoreProduct[] = [];
  let loaded = false;
  let busy = false;

  const fairNote = h('p', { className: 'fair-note', text: t('shop.fair') });
  const restoreButton = button(t('shop.restore'), () => void restore(), {
    wide: true,
    small: true,
    testId: 'restore',
  });

  // Energy is the one thing coins buy here, besides boosters during play.
  const energyCard = (): HTMLElement => {
    const status = energyStatus(ctx.save, Date.now());
    return h(
      'section',
      { className: 'panel product energy-product', attrs: { 'data-testid': 'product-energy' } },
      h('h3', {
        html: `${icon('energy')}<span>${t('energy.label')} ${status.energy}/${MAX_ENERGY}</span>`,
      }),
      h('p', { text: t('energy.rule', { n: FREE_LEVELS }) }),
      button(
        t('energy.refill', { n: ENERGY_REFILL_COINS }),
        () => {
          const before = ctx.save;
          ctx.update((save) => buyEnergyRefill(save, Date.now()));
          if (ctx.save === before) {
            ctx.feedback('fail', 'error');
            toast(ctx.root, t(status.energy >= MAX_ENERGY ? 'energy.full' : 'booster.notEnough'));
            return;
          }
          ctx.feedback('booster', 'success');
          render();
        },
        {
          tone: 'secondary',
          icon: 'coin',
          wide: true,
          disabled: status.energy >= MAX_ENERGY,
          testId: 'buy-energy',
        },
      ),
    );
  };

  const render = (): void => {
    const closed = loaded && products.length === 0;
    fairNote.hidden = closed;
    restoreButton.hidden = closed;
    if (closed) {
      // The phone build sells nothing until App Store / Google Play billing is connected.
      list.replaceChildren(
        energyCard(),
        h('p', {
          className: 'panel fair-note',
          text: t('shop.closed'),
          attrs: { 'data-testid': 'shop-closed' },
        }),
      );
      updateCoinBadge(coins, ctx.save.coins);
      return;
    }
    list.replaceChildren(
      energyCard(),
      ...products.map((product) => {
        const available = canBuyProduct(ctx.save, product.id);
        return h(
          'section',
          {
            className: product.id === FEATURED ? 'panel product featured' : 'panel product',
            attrs: { 'data-testid': `product-${product.id}` },
          },
          h('h3', { text: productName(t, product.id) }),
          h('p', { text: t(DESCRIPTION_KEYS[product.id]) }),
          button(available ? product.price : t('common.owned'), () => void buy(product), {
            tone: available ? 'secondary' : 'quiet',
            wide: true,
            disabled: !available,
            testId: `buy-${product.id}`,
          }),
        );
      }),
    );
    updateCoinBadge(coins, ctx.save.coins);
  };

  async function buy(product: StoreProduct): Promise<void> {
    if (busy) return;
    busy = true;
    ctx.feedback('button', 'light');
    const result = await ctx.services.purchases.purchase(product.id);
    busy = false;
    if (result !== 'purchased') return;
    ctx.update((save) => grantProduct(save, product.id));
    ctx.feedback('win', 'success');
    toast(ctx.root, t('shop.thanks'));
    render();
  }

  async function restore(): Promise<void> {
    const restored = await ctx.services.purchases.restore();
    for (const id of restored) ctx.update((save) => grantProduct(save, id));
    toast(ctx.root, restored.length > 0 ? t('shop.thanks') : t('shop.restored'));
    render();
  }

  void ctx.services.purchases.products().then((available) => {
    products = available;
    loaded = true;
    render();
  });

  const element = h(
    'main',
    { className: 'screen' },
    screenHeader(t('shop.title'), () => ctx.navigate({ name: 'home' }), t('common.back'), coins),
    h('div', { className: 'screen-body' }, list, fairNote, restoreButton),
  );
  return { element };
}
