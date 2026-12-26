import type { AppContext } from '../../app/context';
import {
  buyEnergyRefill,
  ENERGY_REFILL_COINS,
  energyStatus,
  FREE_LEVELS,
  MAX_ENERGY,
  type EnergyStatus,
  grantEnergy,
} from '../../core/energy';
import { watchRewarded } from '../game/boosterFlow';
import { button } from '../../ui/components';
import { toast } from '../../ui/dialog';
import { h } from '../../ui/dom';
import { icon } from '../../ui/icons';

/** Minutes and seconds, the same in every language: "11:42". */
export function formatClock(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Five glazed cells, lit for each point of energy. */
function meter(energy: number): HTMLElement {
  const bar = h('span', {
    className: 'energy-meter',
    attrs: { role: 'img', 'aria-label': `${energy}/${MAX_ENERGY}` },
  });
  for (let i = 0; i < MAX_ENERGY; i++) {
    bar.append(h('span', { className: i < energy ? 'on' : '' }));
  }
  return bar;
}

/** Runs `tick` every second while `element` is on screen. */
function everySecond(element: HTMLElement, tick: () => void): void {
  const timer = window.setInterval(() => {
    if (!element.isConnected) {
      window.clearInterval(timer);
      return;
    }
    tick();
  }, 1000);
}

/**
 * The energy pill on the home screen: the bar, and the wait for the next point while it is
 * not full. Tapping it explains the rule and offers a refill.
 */
export function energyBadge(ctx: AppContext, onChange: () => void): HTMLElement {
  const { t } = ctx;
  const badge = h('button', {
    className: 'energy-badge',
    attrs: { type: 'button', 'data-testid': 'energy' },
    html: icon('energy'),
    on: {
      click: () => {
        ctx.feedback('button', 'light');
        void showEnergyDialog(ctx, 'info').then(() => {
          render();
          onChange();
        });
      },
    },
  });
  const count = h('strong', { className: 'energy-count' });
  const wait = h('small', { className: 'energy-wait' });
  badge.append(h('span', { className: 'energy-text' }, count, wait));
  const render = (): void => {
    const status = energyStatus(ctx.save, Date.now());
    count.textContent = `${status.energy}/${MAX_ENERGY}`;
    wait.textContent =
      status.nextAt === null
        ? t('energy.full')
        : t('energy.next', { time: formatClock(status.nextAt - Date.now()) });
    badge.classList.toggle('empty', status.energy === 0);
    badge.setAttribute(
      'aria-label',
      `${t('energy.label')}: ${status.energy}/${MAX_ENERGY}, ${wait.textContent}`,
    );
  };
  render();
  everySecond(badge, render);
  return badge;
}

export type EnergyChoice = 'refilled' | 'daily' | 'closed';

/**
 * The energy card. 'empty' opens when a level cannot start: it counts down to a full bar
 * and offers a refill for coins, the free daily mosaic and a reminder when the bar is full.
 * 'info' is the same card opened from the home screen.
 */
export function showEnergyDialog(ctx: AppContext, reason: 'empty' | 'info'): Promise<EnergyChoice> {
  const { t } = ctx;
  return ctx.dialogs.open<EnergyChoice>(
    ({ close }) => {
      const status = (): EnergyStatus => energyStatus(ctx.save, Date.now());
      const hero = h('div', { className: 'goal-hero energy-hero', html: icon('energy') });
      const bar = h('div', { className: 'energy-line' });
      const clock = h('p', { className: 'energy-clock', attrs: { 'aria-live': 'off' } });
      const refill = button(
        t('energy.refill', { n: ENERGY_REFILL_COINS }),
        () => {
          const before = ctx.save;
          ctx.update((save) => buyEnergyRefill(save, Date.now()));
          if (ctx.save === before) {
            ctx.feedback('fail', 'error');
            toast(ctx.root, t('booster.notEnough'));
            return;
          }
          ctx.feedback('booster', 'success');
          close('refilled');
        },
        {
          tone: reason === 'empty' ? 'primary' : 'secondary',
          icon: 'coin',
          wide: true,
          testId: 'energy-refill',
        },
      );
      const render = (): void => {
        const now = status();
        bar.replaceChildren(meter(now.energy));
        clock.textContent =
          now.fullAt === null
            ? t('energy.full')
            : t('energy.fullIn', { time: formatClock(now.fullAt - Date.now()) });
        refill.disabled = now.energy >= MAX_ENERGY;
        if (watchAd) watchAd.disabled = now.energy >= MAX_ENERGY;
        // A point came back while the card was open: the level can start now.
        if (reason === 'empty' && now.energy > 0) close('closed');
      };
      // A rewarded ad for one point, offered only when an ad is loaded and ready to play.
      const watchAd = ctx.services.ads.isReady('rewarded')
        ? button(
            t('energy.watchAd'),
            () => {
              void watchRewarded(ctx, 'energy').then((watched) => {
                if (!watched) return;
                ctx.update((save) => grantEnergy(save, Date.now()));
                ctx.feedback('booster', 'success');
                toast(ctx.root, t('energy.adGranted'));
                if (reason === 'empty') close('refilled');
                else render();
              });
            },
            { tone: 'secondary', wide: true, testId: 'energy-ad' },
          )
        : null;
      const notify =
        ctx.services.notifications.available && !ctx.save.settings.reminders
          ? button(
              t('energy.notify'),
              () => {
                void ctx.services.notifications.requestPermission().then((granted) => {
                  ctx.update((save) => ({
                    ...save,
                    remindersAsked: true,
                    settings: { ...save.settings, reminders: granted },
                  }));
                  if (granted) toast(ctx.root, t('energy.notifyOn'));
                  close('closed');
                });
              },
              { wide: true, small: true, testId: 'energy-notify' },
            )
          : null;
      const panel = h(
        'div',
        { className: 'stack energy-card' },
        hero,
        h('h2', { text: reason === 'empty' ? t('energy.emptyTitle') : t('energy.label') }),
        bar,
        clock,
        h('p', { text: t('energy.emptyBody') }),
        h('p', { className: 'energy-rule', text: t('energy.rule', { n: FREE_LEVELS }) }),
        refill,
        watchAd,
        reason === 'empty'
          ? button(t('energy.daily'), () => close('daily'), {
              tone: 'cobalt',
              icon: 'calendar',
              wide: true,
              testId: 'energy-daily',
            })
          : null,
        notify,
        button(reason === 'empty' ? t('energy.wait') : t('common.close'), () => close('closed'), {
          wide: true,
          small: true,
          testId: 'energy-close',
        }),
      );
      render();
      everySecond(panel, render);
      return panel;
    },
    { dismissValue: 'closed', testId: 'energy-dialog' },
  );
}
