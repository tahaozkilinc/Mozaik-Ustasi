import { BOOSTER_KINDS } from '../core/boosters';
import type { Reward } from '../core/rewards';
import type { Translate } from '../i18n';
import { h } from './dom';
import { icon } from './icons';

/** What a chest or gift holds, as a row of small glazed chips: coins first, then boosters. */
export function rewardChips(reward: Reward, t: Translate): HTMLElement {
  const row = h('div', { className: 'reward-chips' });
  if (reward.coins > 0) {
    const chip = h('span', { className: 'reward-chip', html: icon('coin') });
    chip.append(h('span', { text: t('win.coins', { n: reward.coins }) }));
    row.append(chip);
  }
  for (const kind of BOOSTER_KINDS) {
    const amount = reward.boosters[kind] ?? 0;
    if (amount <= 0) continue;
    const chip = h('span', { className: 'reward-chip booster-chip', html: icon(kind) });
    chip.append(h('span', { text: `${amount > 1 ? `${amount}× ` : ''}${t(`booster.${kind}`)}` }));
    row.append(chip);
  }
  return row;
}

/** A slim glazed bar: how far along a goal is. */
export function progressBar(value: number, max: number, label: string): HTMLElement {
  const share = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const bar = h(
    'div',
    {
      className: 'progress-bar',
      attrs: {
        role: 'progressbar',
        'aria-valuemin': '0',
        'aria-valuemax': String(max),
        'aria-valuenow': String(value),
        'aria-label': label,
      },
    },
    h('span', { className: 'progress-fill' }),
  );
  bar.style.setProperty('--share', share.toFixed(3));
  return bar;
}
