import type { AppContext } from '../../app/context';
import type { BoosterKind } from '../../core/boosters';
import { BOOSTER_PRICES } from '../../core/economy';
import { payForBooster, takeBoosterFromInventory } from '../../core/profile';
import type { BoosterSource } from '../../services/analytics/AnalyticsService';
import { button } from '../../ui/components';
import { toast } from '../../ui/dialog';
import { h } from '../../ui/dom';
import { icon } from '../../ui/icons';

type Offer = 'coins' | 'ad' | null;

function offerDialog(ctx: AppContext, kind: BoosterKind): Promise<Offer> {
  const { t } = ctx;
  const price = BOOSTER_PRICES[kind];
  const affordable = ctx.save.coins >= price;
  const adReady = ctx.services.ads.isReady('rewarded');
  return ctx.dialogs.open<Offer>(
    ({ close }) =>
      h(
        'div',
        { className: 'stack' },
        h('div', { className: 'booster-hero', html: icon(kind) }),
        h('h2', { text: t(`booster.${kind}`) }),
        h('p', { text: t(`booster.${kind}.desc`) }),
        button(t('booster.buyCoins', { n: price }), () => close('coins'), {
          tone: 'gold',
          icon: 'coin',
          wide: true,
          disabled: !affordable,
          testId: 'booster-coins',
          ...(affordable ? {} : { sub: t('booster.notEnough') }),
        }),
        button(t('booster.watchAd'), () => close('ad'), {
          tone: 'secondary',
          wide: true,
          disabled: !adReady,
          testId: 'booster-ad',
          ...(adReady ? {} : { sub: t('booster.adUnavailable') }),
        }),
        button(t('common.cancel'), () => close(null), { wide: true, small: true }),
      ),
    { dismissValue: null, testId: 'booster-dialog' },
  );
}

/**
 * Pays for one use of a booster: owned stock first, otherwise the player chooses coins
 * or a rewarded ad. Resolves with how it was paid, or null when nothing was spent.
 */
export async function acquireBooster(
  ctx: AppContext,
  kind: BoosterKind,
): Promise<BoosterSource | null> {
  const fromStock = takeBoosterFromInventory(ctx.save, kind);
  if (fromStock) {
    ctx.update(() => fromStock);
    return 'inventory';
  }
  const offer = await offerDialog(ctx, kind);
  if (offer === 'coins') {
    const paid = payForBooster(ctx.save, kind);
    if (!paid) return null;
    ctx.update(() => paid);
    return 'coins';
  }
  if (offer === 'ad') return (await watchRewarded(ctx, 'booster')) ? 'rewarded_ad' : null;
  return null;
}

export async function watchRewarded(
  ctx: AppContext,
  placement: 'booster' | 'continue' | 'energy',
): Promise<boolean> {
  const result = await ctx.services.ads.show('rewarded', placement);
  if (result === 'completed') return true;
  if (result === 'unavailable') toast(ctx.root, ctx.t('booster.adUnavailable'));
  return false;
}
