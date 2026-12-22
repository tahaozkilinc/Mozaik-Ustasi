import type { AppContext } from '../../app/context';
import { dateKey } from '../../core/daily';
import {
  chestStatus,
  claimGift,
  DAILY_GIFTS,
  giftStatus,
  MAX_STREAK_TIER,
  openChest,
  streakBonus,
  type Reward,
} from '../../core/rewards';
import { BOOSTER_KINDS } from '../../core/boosters';
import { button } from '../../ui/components';
import { h } from '../../ui/dom';
import { icon, type IconName } from '../../ui/icons';
import { dividerSvg } from '../../ui/ornament';
import { progressBar, rewardChips } from '../../ui/rewards';

/** The glyph that stands for a reward in the gift row: its booster, else a coin. */
function rewardIcon(reward: Reward): IconName {
  const kind = BOOSTER_KINDS.find((k) => (reward.boosters[k] ?? 0) > 0);
  return kind ?? 'coin';
}

/** Seven days in a row; today's gift is lit, the ones before it are ticked. */
export function showGiftDialog(ctx: AppContext): Promise<boolean> {
  const { t } = ctx;
  const today = dateKey(new Date());
  const status = giftStatus(ctx.save, today);
  return ctx.dialogs.open<boolean>(
    ({ close }) => {
      const row = h('div', { className: 'gift-row' });
      DAILY_GIFTS.forEach((reward, day) => {
        const state =
          day < status.day || (!status.available && day === status.day)
            ? 'claimed'
            : day === status.day
              ? 'today'
              : '';
        const cell = h(
          'div',
          { className: `gift-day ${state}`, attrs: { 'data-testid': `gift-day-${day + 1}` } },
          h('small', { text: t('gift.day', { n: day + 1 }) }),
          h('span', { className: 'gift-glyph', html: icon(rewardIcon(reward)) }),
          h('b', { text: reward.coins > 0 ? `+${reward.coins}` : '' }),
        );
        if (state === 'claimed') cell.insertAdjacentHTML('beforeend', icon('check', 'tick'));
        row.append(cell);
      });
      return h(
        'div',
        { className: 'stack' },
        h('div', { className: 'goal-hero', html: icon('gift') }),
        h('h2', { text: t('gift.title') }),
        h('p', { text: t('gift.body') }),
        row,
        rewardChips(status.reward, t),
        status.available
          ? button(
              t('gift.claim'),
              () => {
                const claimed = claimGift(ctx.save, today);
                if (claimed) {
                  ctx.update(() => claimed.save);
                  ctx.feedback('win', 'success');
                }
                close(true);
              },
              { tone: 'primary', wide: true, testId: 'gift-claim' },
            )
          : button(t('common.close'), () => close(false), { wide: true, small: true }),
      );
    },
    { dismissValue: false, testId: 'gift-dialog' },
  );
}

/** The chest, how full it is and what it holds; full, it opens with one tap. */
export function showChestDialog(ctx: AppContext): Promise<boolean> {
  const { t } = ctx;
  const status = chestStatus(ctx.save);
  return ctx.dialogs.open<boolean>(
    ({ close }) => {
      const label = t('chest.progress', { n: status.stars, total: status.needed });
      return h(
        'div',
        { className: 'stack' },
        h('div', { className: `goal-hero${status.ready ? ' ready' : ''}`, html: icon('chest') }),
        h('h2', { text: t('chest.title') }),
        h('p', { text: t('chest.body') }),
        h(
          'div',
          { className: 'chest-meter' },
          h('span', { text: label }),
          progressBar(status.stars, status.needed, label),
        ),
        h('h3', { className: 'chips-title', text: t('chest.contents') }),
        rewardChips(status.reward, t),
        status.ready
          ? button(
              t('chest.open'),
              () => {
                const opened = openChest(ctx.save);
                if (opened) {
                  ctx.update(() => opened.save);
                  ctx.feedback('win', 'success');
                }
                close(true);
              },
              { tone: 'gold', icon: 'chest', wide: true, testId: 'chest-open' },
            )
          : button(t('common.close'), () => close(false), { wide: true, small: true }),
      );
    },
    { dismissValue: false, testId: 'chest-dialog' },
  );
}

/** What the streak gives at each step. */
export function showStreakDialog(ctx: AppContext): Promise<void> {
  const { t } = ctx;
  return ctx.dialogs.open<void>(
    ({ close }) => {
      const tiers = h('div', { className: 'streak-tiers' });
      for (let tier = 1; tier <= MAX_STREAK_TIER; tier++) {
        const gifts = streakBonus(tier);
        const row = h(
          'div',
          {
            className: `streak-tier${Math.min(ctx.save.winStreak, MAX_STREAK_TIER) === tier ? ' current' : ''}`,
          },
          h('strong', {
            text: t('home.streak', { n: tier === MAX_STREAK_TIER ? `${tier}+` : tier }),
          }),
        );
        const icons = h('span', { className: 'streak-tier-gifts' });
        for (const kind of BOOSTER_KINDS) {
          if ((gifts[kind] ?? 0) > 0) icons.insertAdjacentHTML('beforeend', icon(kind));
        }
        row.append(icons);
        tiers.append(row);
      }
      return h(
        'div',
        { className: 'stack' },
        h('div', { className: 'goal-hero', html: icon('flame') }),
        h('h2', { text: t('streak.title') }),
        h('div', { html: dividerSvg(180) }),
        h('p', { text: t('streak.body') }),
        tiers,
        button(t('common.close'), () => close(), { wide: true, small: true }),
      );
    },
    { dismissValue: undefined, testId: 'streak-dialog' },
  );
}

/**
 * A soft question before the system's own: only a yes here leads to the phone's permission
 * prompt, so a "not now" never burns the one system prompt the game gets.
 */
export async function askForReminders(ctx: AppContext): Promise<void> {
  const { t } = ctx;
  ctx.update((save) => ({ ...save, remindersAsked: true }));
  const yes = await ctx.dialogs.open<boolean>(
    ({ close }) =>
      h(
        'div',
        { className: 'stack' },
        h('div', { className: 'goal-hero', html: icon('gift') }),
        h('h2', { text: t('reminders.askTitle') }),
        h('p', { text: t('reminders.askBody') }),
        button(t('reminders.allow'), () => close(true), {
          tone: 'primary',
          wide: true,
          testId: 'reminders-allow',
        }),
        button(t('reminders.later'), () => close(false), {
          wide: true,
          small: true,
          testId: 'reminders-later',
        }),
      ),
    { dismissValue: false, testId: 'reminders-dialog' },
  );
  if (!yes) return;
  const granted = await ctx.services.notifications.requestPermission();
  ctx.update((save) => ({ ...save, settings: { ...save.settings, reminders: granted } }));
}
