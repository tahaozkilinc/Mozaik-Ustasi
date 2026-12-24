import type { AppContext } from '../../app/context';
import { FREE_LEVELS } from '../../core/energy';
import { energyBadge } from '../energy/energy';
import type { Route, Scene } from '../../app/routes';
import { dateKey } from '../../core/daily';
import { prepareLevel } from '../../core/level';
import { cityProgress, COUNTRY_OF, PIECES_PER_CITY } from '../../core/meta';
import { highestUnlockedLevel, homeCity, isLevelCompleted } from '../../core/profile';
import { LEVEL_COUNT, levelByNumber } from '../../levels';
import { cityArt } from '../../ui/art/cityArt';
import { heroLand, heroSky, heroWalker } from './heroSky';
import { mountWorld } from '../../ui/world';
import { renderMosaicThumbnail } from '../../ui/art/mosaicArt';
import { coinBadge, iconButton, updateCoinBadge } from '../../ui/components';
import { chestStatus, giftStatus } from '../../core/rewards';
import { progressBar } from '../../ui/rewards';
import { askForReminders, showChestDialog, showGiftDialog, showStreakDialog } from './goals';
import { h } from '../../ui/dom';
import { icon, type IconName } from '../../ui/icons';
import { CITY_TONES } from '../../ui/theme';

const THUMBNAIL_SIZE = 56;
/**
 * The daily gift opens by itself only on the first home screen after the app starts, not
 * when a player comes back from a level, and never before the first mosaic is done.
 */
let giftOffered = false;
/** Levels won before the game offers reminders: by then the player knows what they are for. */
const REMINDER_ASK_AFTER = 5;

function navTile(
  iconName: IconName,
  label: string,
  onClick: () => void,
  testId: string,
  badge?: HTMLElement,
): HTMLElement {
  const element = h('button', {
    className: 'nav-tile',
    attrs: { type: 'button', 'data-testid': testId },
    on: { click: onClick },
  });
  element.insertAdjacentHTML('beforeend', icon(iconName));
  element.append(h('span', { className: 'nav-label', text: label }));
  if (badge) element.append(badge);
  return element;
}

/** Twelve small tiles, one per stone piece: glazed when built, half glazed on its foundation. */
function pieceTrack(
  pieces: readonly boolean[],
  started: readonly boolean[],
  label: string,
): HTMLElement {
  const track = h('div', { className: 'piece-track', attrs: { role: 'img', 'aria-label': label } });
  pieces.forEach((built, index) => {
    track.append(h('span', { className: built ? 'on' : started[index] ? 'half' : '' }));
  });
  return track;
}

/**
 * The home screen is the city itself: its skyline fills the top of the screen on a sky in
 * that city's colours, with its name and country lettered above it. Below sit one large
 * play button that previews the next mosaic, and a row of glazed tiles for everything else.
 */
export function createHomeScene(ctx: AppContext): Scene {
  const { t, save } = ctx;
  const go = (route: Route) => (): void => {
    ctx.feedback('button', 'light');
    ctx.navigate(route);
  };

  const cityId = homeCity(save);
  const city = cityProgress(save.completedLevels).find((c) => c.city === cityId)!;
  const done = city.pieces.filter(Boolean).length;
  const tone = CITY_TONES[cityId];
  const progressText = t('home.cityProgress', { done, total: PIECES_PER_CITY });

  const musicButton = iconButton(
    save.settings.music ? 'music' : 'musicOff',
    t('a11y.music'),
    () => {
      const music = !ctx.save.settings.music;
      ctx.update((s) => ({ ...s, settings: { ...s.settings, music } }));
      ctx.services.music.setEnabled(music);
      musicButton.innerHTML = icon(music ? 'music' : 'musicOff');
      musicButton.setAttribute('aria-pressed', String(music));
      ctx.feedback('button', 'light');
    },
    'music-toggle',
  );
  musicButton.setAttribute('aria-pressed', String(save.settings.music));

  const hero = h(
    'button',
    {
      className: 'home-hero',
      attrs: {
        type: 'button',
        'data-testid': 'city-card',
        'aria-label': `${t(`city.${cityId}`)}, ${progressText}`,
      },
      on: { click: go({ name: 'cities' }) },
    },
    h(
      'div',
      { className: 'hero-name' },
      h('span', { className: 'hero-country', text: t(`country.${COUNTRY_OF[cityId]}`) }),
      h('strong', { className: 'hero-city', text: t(`city.${cityId}`) }),
      h(
        'span',
        { className: 'hero-progress' },
        pieceTrack(city.pieces, city.started, progressText),
        h('small', { text: `${done}/${PIECES_PER_CITY}` }),
      ),
    ),
    h('div', {
      className: 'hero-art',
      html:
        `<div class="hero-world"></div>` +
        heroSky(cityId) +
        heroLand(
          cityArt(cityId, city.pieces, {
            sky: false,
            celestial: false,
            locked: 'next',
            backdrop: false,
            started: city.started,
          }),
          heroWalker(cityId, city.pieces),
        ),
    }),
  );

  const next = highestUnlockedLevel(save, LEVEL_COUNT);
  const allDone = isLevelCompleted(save, LEVEL_COUNT) && next === LEVEL_COUNT;
  const nextHard = !allDone && levelByNumber(next)?.difficulty === 'hard';
  const thumbnail = h('canvas', { className: 'play-thumb', attrs: { 'aria-hidden': 'true' } });
  const definition = levelByNumber(next);
  if (definition) {
    const level = prepareLevel(definition);
    renderMosaicThumbnail(
      thumbnail,
      {
        width: level.width,
        height: level.height,
        cells: level.cells,
        palette: definition.palette,
      },
      THUMBNAIL_SIZE,
      true,
    );
  }
  const play = h(
    'button',
    {
      className: nextHard ? 'play-tile hard' : 'play-tile',
      attrs: { type: 'button', 'data-testid': 'play' },
      on: { click: go({ name: 'level', number: next }) },
    },
    thumbnail,
    h(
      'span',
      { className: 'play-text' },
      h('strong', { text: t('common.levelN', { n: next }) }),
      h('small', { text: allDone ? t('home.allDone') : t('home.nextMosaic') }),
    ),
  );
  play.insertAdjacentHTML('beforeend', `<span class="play-go">${icon('play')}</span>`);
  if (nextHard) {
    play.append(
      h('span', {
        className: 'play-tag',
        attrs: { 'data-testid': 'play-hard' },
        html: icon('flame'),
      }),
    );
    play.querySelector('.play-tag')?.append(h('span', { text: t('home.hard') }));
  }

  // Goals above the play button: today's gift, the star chest and the master's streak.
  // They appear once the first mosaic is done, so a new player sees only the play button.
  const coins = coinBadge(t, save.coins);
  const goals = h('div', { className: 'home-goals' });
  const pill = (
    iconName: Parameters<typeof icon>[0],
    label: string,
    testId: string,
    onClick: () => void,
    extra?: HTMLElement,
    className = '',
  ): HTMLElement => {
    const element = h('button', {
      className: `goal-pill ${className}`,
      attrs: { type: 'button', 'data-testid': testId, 'aria-label': label },
      html: icon(iconName),
      on: { click: onClick },
    });
    element.append(
      h('span', { className: 'goal-text' }, h('span', { text: label }), extra ?? null),
    );
    return element;
  };
  const afterDialog = (): void => {
    updateCoinBadge(coins, ctx.save.coins);
    renderGoals();
  };
  const renderGoals = (): void => {
    goals.replaceChildren();
    const s = ctx.save;
    if (s.completedLevels.length === 0) return;
    // The energy bar shows up a couple of levels before it starts to count.
    if (!s.devUnlockAll && next > FREE_LEVELS - 2) {
      goals.append(energyBadge(ctx, () => updateCoinBadge(coins, ctx.save.coins)));
    }
    if (giftStatus(s, dateKey(new Date())).available) {
      goals.append(
        pill(
          'gift',
          t('gift.title'),
          'goal-gift',
          () => void showGiftDialog(ctx).then(afterDialog),
          undefined,
          'ready',
        ),
      );
    }
    const chest = chestStatus(s);
    const chestLabel = t('chest.progress', { n: chest.stars, total: chest.needed });
    goals.append(
      pill(
        'chest',
        `${chest.stars}/${chest.needed}`,
        'goal-chest',
        () => void showChestDialog(ctx).then(afterDialog),
        progressBar(chest.stars, chest.needed, chestLabel),
        chest.ready ? 'ready' : '',
      ),
    );
    if (s.winStreak > 0) {
      goals.append(
        pill('flame', t('home.streak', { n: s.winStreak }), 'goal-streak', () => {
          ctx.feedback('button', 'light');
          void showStreakDialog(ctx);
        }),
      );
    }
  };
  renderGoals();
  const firstHome = !giftOffered;
  giftOffered = true;
  if (
    firstHome &&
    save.completedLevels.length > 0 &&
    giftStatus(save, dateKey(new Date())).available
  ) {
    window.setTimeout(() => {
      if (element.isConnected && !ctx.dialogs.isOpen) void showGiftDialog(ctx).then(afterDialog);
    }, 450);
  } else if (
    // Reminders are offered once, after a few levels, never on top of another dialog.
    ctx.services.notifications.available &&
    !save.remindersAsked &&
    save.completedLevels.length >= REMINDER_ASK_AFTER
  ) {
    window.setTimeout(() => {
      if (element.isConnected && !ctx.dialogs.isOpen) void askForReminders(ctx);
    }, 450);
  }

  const today = new Date();
  const dailyDone = save.dailyCompleted.includes(dateKey(today));
  const dailyBadge = h('span', {
    className: dailyDone ? 'nav-badge done' : 'nav-badge',
    attrs: { 'aria-label': dailyDone ? t('home.dailyDone') : undefined },
  });
  if (dailyDone) dailyBadge.innerHTML = icon('check');
  else dailyBadge.textContent = String(today.getDate());

  const element = h(
    'main',
    { className: 'screen home', attrs: { style: `--sky:${tone.sky};--accent:${tone.accent}` } },
    h(
      'header',
      { className: 'home-bar' },
      iconButton('gear', t('home.settings'), go({ name: 'settings' }), 'settings'),
      iconButton('trophy', t('home.leaderboard'), go({ name: 'leaderboard' }), 'leaderboard'),
      h('span', { className: 'wordmark', text: t('app.title') }),
      musicButton,
      coins,
    ),
    hero,
    h(
      'div',
      { className: 'home-deck' },
      goals,
      play,
      h(
        'nav',
        { className: 'home-nav' },
        navTile('calendar', t('home.daily'), go({ name: 'daily' }), 'daily', dailyBadge),
        navTile('album', t('home.album'), go({ name: 'album' }), 'album'),
        navTile('bazaar', t('home.shop'), go({ name: 'shop' }), 'shop'),
        navTile('city', t('home.cities'), go({ name: 'cities' }), 'cities'),
      ),
    ),
  );
  // The city's whole landscape behind it, in the light of the player's hour.
  const worldHost = hero.querySelector<HTMLElement>('.hero-world')!;
  const stopWorld = mountWorld(
    worldHost,
    cityId,
    () => ctx.save.settings,
    (width, height) => {
      const unit = width / 320;
      const cityHeight = unit * 190;
      const horizon = height - cityHeight + unit * 158;
      return {
        mode: 'hero',
        horizon,
        unit,
        // Mountains rise to fill a tall sky but never reach the city's name.
        lift: Math.min(2.4, Math.max(1, (horizon - 170) / (110 * unit))),
      };
    },
    (phase) => {
      element.dataset.phase = phase;
    },
  );
  return { element, destroy: stopWorld };
}
