import type { AppContext } from '../../app/context';
import { createDefaultSave } from '../../core/save';
import { button, toggle } from '../../ui/components';
import { h } from '../../ui/dom';

const DEV_COINS = 1000;

/** Hidden tools for testing builds: feature flags, progress and the fake ad backend. */
export function devMenu(ctx: AppContext, rerender: () => void): HTMLElement {
  const { t } = ctx;
  const { analytics, fakeAds } = ctx.services;
  const queue = h('p', {
    className: 'queue',
    text: t('dev.analytics', { n: analytics.pending().length }),
  });

  return h(
    'section',
    { className: 'panel dev', attrs: { 'data-testid': 'dev-menu' } },
    h('h3', { text: t('dev.title') }),
    toggle(
      t('dev.orderedReveal'),
      ctx.flags.orderedReveal,
      (value) =>
        ctx.update((save) => ({
          ...save,
          flagOverrides: { ...save.flagOverrides, orderedReveal: value },
        })),
      undefined,
      'dev-ordered-reveal',
    ),
    toggle(
      t('dev.unlockAll'),
      ctx.save.devUnlockAll,
      (value) => ctx.update((save) => ({ ...save, devUnlockAll: value })),
      undefined,
      'dev-unlock-all',
    ),
    ...(fakeAds
      ? [
          toggle(
            t('dev.adsReady'),
            fakeAds.simulatedReadiness,
            (value) => fakeAds.setSimulatedReady(value),
            undefined,
            'dev-ads-ready',
          ),
        ]
      : []),
    button(
      t('dev.addCoins'),
      () => {
        ctx.update((save) => ({ ...save, coins: save.coins + DEV_COINS }));
        rerender();
      },
      { wide: true, small: true, testId: 'dev-coins' },
    ),
    queue,
    button(
      t('dev.clearAnalytics'),
      () => {
        analytics.clear();
        queue.textContent = t('dev.analytics', { n: 0 });
      },
      { wide: true, small: true },
    ),
    button(
      t('dev.reset'),
      () => {
        void ctx.dialogs
          .open<boolean>(
            ({ close }) =>
              h(
                'div',
                { className: 'stack' },
                h('h2', { text: t('dev.resetConfirm') }),
                button(t('common.confirm'), () => close(true), {
                  tone: 'primary',
                  wide: true,
                  testId: 'dev-reset-confirm',
                }),
                button(t('common.cancel'), () => close(false), { wide: true, small: true }),
              ),
            { dismissValue: false },
          )
          .then((confirmed) => {
            if (!confirmed) return;
            ctx.update(() => createDefaultSave());
            ctx.refresh();
          });
      },
      { wide: true, small: true, testId: 'dev-reset' },
    ),
  );
}
