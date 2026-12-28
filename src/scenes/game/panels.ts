import type { AppContext } from '../../app/context';
import type { CityId } from '../../core/meta';
import type { LossReason } from '../../core/game';
import type { MosaicSource } from '../../ui/art/mosaicArt';
import { renderMosaicThumbnail } from '../../ui/art/mosaicArt';
import { button } from '../../ui/components';
import { h } from '../../ui/dom';
import { icon, type IconName } from '../../ui/icons';
import { dividerSvg } from '../../ui/ornament';
import { formatNumber } from '../../ui/format';
import { MAX_STARS } from '../../core/score';
import { progressBar } from '../../ui/rewards';
import { GOLD_TILE_COINS } from '../../core/tips';

const RESULT_ART_SIZE = 120;

export interface WinSummary {
  readonly title: string;
  readonly mosaic: MosaicSource;
  readonly coins: number;
  /** Gold tiles finished in triples; their coins are already in `coins`. */
  readonly gold: number;
  readonly city: CityId | null;
  /** True when this mosaic laid the piece's foundation rather than finishing it. */
  readonly foundation: boolean;
  /** The master's streak after this win, when the win added to it. */
  readonly streak: number | null;
  /** Star chest progress after this win; campaign levels only. */
  readonly chest: {
    readonly stars: number;
    readonly needed: number;
    readonly ready: boolean;
  } | null;
  readonly hasNext: boolean;
  /** Longest run of quick triples, shown when there was a run at all. */
  readonly bestCombo: number;
  readonly score: number;
  readonly stars: number;
  /** The level's best score before this run, or null on a first win. */
  readonly previousBest: number | null;
  readonly newBest: boolean;
  /** A line about the museum piece the level painted. */
  readonly museumNote: string | null;
}

export type WinChoice = 'next' | 'home';
export type FailChoice = 'ad' | 'coins' | 'retry' | 'home';
export type PauseChoice = 'resume' | 'restart' | 'home' | 'howto';

function rewardLine(iconName: IconName, text: string, testId?: string): HTMLElement {
  const line = h('div', {
    className: 'reward-line',
    attrs: testId ? { 'data-testid': testId } : {},
  });
  line.insertAdjacentHTML('beforeend', icon(iconName));
  line.append(h('span', { text }));
  return line;
}

/** The star chest filling up, with its count; full, it says to open it at home. */
function chestLine(ctx: AppContext, chest: NonNullable<WinSummary['chest']>): HTMLElement {
  const { t } = ctx;
  const label = chest.ready
    ? t('win.chestReady')
    : t('win.chest', { n: chest.stars, total: chest.needed });
  const line = h('div', {
    className: `chest-line${chest.ready ? ' ready' : ''}`,
    attrs: { 'data-testid': 'win-chest' },
    html: icon('chest'),
  });
  line.append(
    h(
      'div',
      { className: 'chest-line-text' },
      h('span', { text: label }),
      progressBar(chest.stars, chest.needed, label),
    ),
  );
  return line;
}

/** Three eight-pointed stars that light up one after another. */
function starRow(stars: number, t: AppContext['t']): HTMLElement {
  const row = h('div', {
    className: 'star-row',
    attrs: { role: 'img', 'aria-label': t('win.stars', { n: stars }), 'data-testid': 'stars' },
  });
  for (let i = 0; i < MAX_STARS; i++) {
    const star = h('span', {
      className: `star${i < stars ? ' lit' : ''}`,
      html: icon('spark'),
    });
    star.style.setProperty('--delay', `${180 + i * 260}ms`);
    row.append(star);
  }
  return row;
}

/** The run's score counts up; a new record or the standing best sits under it. */
function scoreLine(ctx: AppContext, summary: WinSummary): HTMLElement {
  const { t } = ctx;
  const value = h('strong', {
    className: 'win-score-value',
    attrs: { 'data-testid': 'win-score' },
  });
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const show = (n: number): void => {
    value.textContent = formatNumber(n, ctx.locale);
  };
  if (reducedMotion) {
    show(summary.score);
  } else {
    show(0);
    const start = performance.now();
    const step = (now: number): void => {
      const t01 = Math.min(1, (now - start) / 900);
      show(Math.round(summary.score * (1 - (1 - t01) ** 3)));
      if (t01 < 1 && value.isConnected) requestAnimationFrame(step);
      else show(summary.score);
    };
    requestAnimationFrame(step);
  }
  let note: string | null = null;
  if (summary.newBest) note = t('win.newBest');
  else if (summary.previousBest !== null) {
    note = t('win.best', { n: formatNumber(summary.previousBest, ctx.locale) });
  }
  return h(
    'div',
    { className: 'win-score' },
    h('span', { className: 'win-score-label', text: t('win.score') }),
    value,
    note ? h('small', { className: summary.newBest ? 'record' : '', text: note }) : null,
  );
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
        starRow(summary.stars, t),
        h('div', { html: dividerSvg(180) }),
        art,
        scoreLine(ctx, summary),
        summary.museumNote
          ? h(
              'p',
              { className: 'museum-note', attrs: { 'data-testid': 'museum-note' } },
              h('strong', { text: t('win.museum') }),
              h('span', { text: summary.museumNote }),
            )
          : null,
        h(
          'div',
          { className: 'reward-lines' },
          rewardLine('coin', t('win.coins', { n: summary.coins })),
          summary.gold > 0
            ? rewardLine(
                'coin',
                t('win.gold', { n: summary.gold, coins: summary.gold * GOLD_TILE_COINS }),
                'win-gold',
              )
            : null,
          summary.bestCombo >= 2
            ? rewardLine('spark', t('win.combo', { n: summary.bestCombo }))
            : null,
          summary.streak !== null
            ? rewardLine('flame', t('win.streak', { n: summary.streak }), 'win-streak')
            : null,
          summary.city
            ? rewardLine(
                'city',
                t(summary.foundation ? 'win.foundation' : 'win.piece', {
                  city: t(`city.${summary.city}`),
                }),
              )
            : null,
        ),
        summary.chest ? chestLine(ctx, summary.chest) : null,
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
  /** What ended the game; the title and the offer speak to it. */
  readonly reason: LossReason;
  readonly canExtend: boolean;
  readonly adReady: boolean;
  readonly price: number;
  readonly affordable: boolean;
  /** Share of the mosaic painted, 0..1. */
  readonly progress: number;
  /** The streak that giving up would lose; 0 when there is none at stake. */
  readonly streak: number;
}

/** From this share on, the fail panel tells the player how close they were. */
const ALMOST_DONE = 0.7;

/** How much of the mosaic was painted: a near miss is a reason to continue. */
function progressBlock(ctx: AppContext, progress: number): HTMLElement {
  const { t } = ctx;
  const percent = Math.round(progress * 100);
  const label = t('fail.progress', { n: percent });
  return h(
    'div',
    { className: 'fail-progress', attrs: { 'data-testid': 'fail-progress' } },
    progress >= ALMOST_DONE ? h('strong', { className: 'almost', text: t('fail.almost') }) : null,
    h('span', { text: label }),
    progressBar(percent, 100, label),
  );
}

export function showFailPanel(ctx: AppContext, options: FailOptions): Promise<FailChoice> {
  const { t } = ctx;
  return ctx.dialogs.open<FailChoice>(
    ({ close }) =>
      h(
        'div',
        { className: 'stack' },
        h('h2', {
          text: options.reason === 'full' ? t('fail.title') : t(`fail.${options.reason}.title`),
        }),
        // Nothing painted yet is no near miss: the ornament stands in for an empty bar.
        options.progress > 0
          ? progressBlock(ctx, options.progress)
          : h('div', { html: dividerSvg(180) }),
        h('p', {
          text: !options.canExtend
            ? t('fail.noMoreSlots')
            : options.reason === 'full'
              ? t('fail.body')
              : t(`fail.${options.reason}.body`),
        }),
        options.streak > 0
          ? h(
              'p',
              { className: 'streak-warning', attrs: { 'data-testid': 'fail-streak' } },
              h('span', { html: icon('flame') }),
              h('span', { text: t('fail.streak', { n: options.streak }) }),
            )
          : null,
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

/** Sound and music switches, so a player can silence the game without leaving the level. */
function audioToggles(ctx: AppContext): HTMLElement {
  const { t } = ctx;
  const make = (kind: 'sound' | 'music'): HTMLElement => {
    const on = (): boolean => ctx.save.settings[kind];
    const iconFor = (value: boolean): IconName =>
      kind === 'sound' ? (value ? 'sound' : 'soundOff') : value ? 'music' : 'musicOff';
    const label = h('span', { className: 'audio-toggle-label' });
    const glyph = h('span', { className: 'audio-toggle-icon', attrs: { 'aria-hidden': 'true' } });
    const control = h(
      'button',
      {
        className: 'audio-toggle',
        attrs: { type: 'button', role: 'switch', 'data-testid': `pause-${kind}` },
      },
      glyph,
      label,
    );
    const paint = (): void => {
      const value = on();
      glyph.innerHTML = icon(iconFor(value));
      label.textContent = `${t(`pause.${kind}`)}: ${t(value ? 'common.on' : 'common.off')}`;
      control.setAttribute('aria-checked', String(value));
      control.classList.toggle('off', !value);
    };
    control.addEventListener('click', () => {
      const value = !on();
      ctx.update((save) => ({ ...save, settings: { ...save.settings, [kind]: value } }));
      if (kind === 'sound') ctx.services.audio.setEnabled(value);
      else ctx.services.music.setEnabled(value);
      paint();
      ctx.feedback('button', 'light');
    });
    paint();
    return control;
  };
  return h('div', { className: 'audio-toggles' }, make('sound'), make('music'));
}

/** `streakAtStake` is the streak that leaving the level now would lose (0 for none). */
export function showPausePanel(ctx: AppContext, streakAtStake = 0): Promise<PauseChoice> {
  const { t } = ctx;
  return ctx.dialogs.open<PauseChoice>(
    ({ close }) =>
      h(
        'div',
        { className: 'stack' },
        h('h2', { text: t('game.paused') }),
        h('div', { html: dividerSvg(180) }),
        audioToggles(ctx),
        streakAtStake > 0
          ? h(
              'p',
              { className: 'streak-warning', attrs: { 'data-testid': 'pause-streak' } },
              h('span', { html: icon('flame') }),
              h('span', { text: t('pause.streak', { n: streakAtStake }) }),
            )
          : null,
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
        button(t('howto.replay'), () => close('howto'), {
          wide: true,
          small: true,
          testId: 'pause-howto',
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
