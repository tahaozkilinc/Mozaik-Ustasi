import type { AppContext } from '../../app/context';
import type { CityId } from '../../core/meta';
import type { MosaicSource } from '../../ui/art/mosaicArt';
import { renderMosaicThumbnail } from '../../ui/art/mosaicArt';
import { button } from '../../ui/components';
import { h } from '../../ui/dom';
import { icon } from '../../ui/icons';
import { dividerSvg } from '../../ui/ornament';

const RESULT_ART_SIZE = 150;

export interface WinSummary {
  readonly title: string;
  readonly mosaic: MosaicSource;
  readonly coins: number;
  readonly city: CityId | null;
  readonly hasNext: boolean;
  /** Longest run of quick triples, shown when there was a run at all. */
  readonly bestCombo: number;
}

export type WinChoice = 'next' | 'home';
export type FailChoice = 'ad' | 'coins' | 'retry' | 'home';
export type PauseChoice = 'resume' | 'restart' | 'home';

function rewardLine(iconName: 'coin' | 'city' | 'spark', text: string): HTMLElement {
  const line = h('div', { className: 'reward-line' });
  line.insertAdjacentHTML('beforeend', icon(iconName));
  line.append(h('span', { text }));
  return line;
}

export function showWinPanel(ctx: AppContext, summary: WinSummary): Promise<WinChoice> {
  const { t } = ctx;
  return ctx.dialogs.open<WinChoice>(
    ({ close }) => {
      const art = h('canvas', { className: 'result-art', attrs: { 'aria-hidden': 'true' } });
      renderMosaicThumbnail(art, summary.mosaic, RESULT_ART_SIZE, true);
      return h(
        'div',
        { className: 'stack' },
        h('h2', { text: summary.title }),
        h('div', { html: dividerSvg(180) }),
        art,
        rewardLine('coin', t('win.coins', { n: summary.coins })),
        summary.bestCombo >= 2
          ? rewardLine('spark', t('win.combo', { n: summary.bestCombo }))
          : null,
        summary.city
          ? rewardLine('city', t('win.piece', { city: t(`city.${summary.city}`) }))
          : null,
        summary.hasNext
          ? button(t('common.next'), () => close('next'), {
              tone: 'primary',
              icon: 'play',
              wide: true,
              testId: 'win-next',
            })
          : null,
        button(t('common.home'), () => close('home'), {
          tone: summary.hasNext ? 'quiet' : 'primary',
          wide: true,
          small: summary.hasNext,
          testId: 'win-home',
        }),
      );
    },
    { testId: 'win-dialog' },
  );
}

export interface FailOptions {
  readonly canExtend: boolean;
  readonly adReady: boolean;
  readonly price: number;
  readonly affordable: boolean;
}

export function showFailPanel(ctx: AppContext, options: FailOptions): Promise<FailChoice> {
  const { t } = ctx;
  return ctx.dialogs.open<FailChoice>(
    ({ close }) =>
      h(
        'div',
        { className: 'stack' },
        h('h2', { text: t('fail.title') }),
        h('div', { html: dividerSvg(180) }),
        h('p', { text: options.canExtend ? t('fail.body') : t('fail.noMoreSlots') }),
        options.canExtend
          ? button(t('fail.continueAd'), () => close('ad'), {
              tone: 'secondary',
              wide: true,
              disabled: !options.adReady,
              testId: 'fail-ad',
              ...(options.adReady ? {} : { sub: t('booster.adUnavailable') }),
            })
          : null,
        options.canExtend
          ? button(t('fail.continueCoins', { n: options.price }), () => close('coins'), {
              tone: 'gold',
              icon: 'coin',
              wide: true,
              disabled: !options.affordable,
              testId: 'fail-coins',
            })
          : null,
        button(t('common.retry'), () => close('retry'), {
          tone: options.canExtend ? 'quiet' : 'primary',
          icon: 'restart',
          wide: true,
          testId: 'fail-retry',
        }),
        button(t('common.home'), () => close('home'), {
          wide: true,
          small: true,
          testId: 'fail-home',
        }),
      ),
    { testId: 'fail-dialog' },
  );
}

export function showPausePanel(ctx: AppContext): Promise<PauseChoice> {
  const { t } = ctx;
  return ctx.dialogs.open<PauseChoice>(
    ({ close }) =>
      h(
        'div',
        { className: 'stack' },
        h('h2', { text: t('game.paused') }),
        h('div', { html: dividerSvg(180) }),
        button(t('game.resume'), () => close('resume'), {
          tone: 'primary',
          icon: 'play',
          wide: true,
          testId: 'pause-resume',
        }),
        button(t('game.restart'), () => close('restart'), {
          icon: 'restart',
          wide: true,
          testId: 'pause-restart',
        }),
        button(t('common.home'), () => close('home'), {
          wide: true,
          small: true,
          testId: 'pause-home',
        }),
      ),
    { dismissValue: 'resume', testId: 'pause-dialog' },
  );
}
