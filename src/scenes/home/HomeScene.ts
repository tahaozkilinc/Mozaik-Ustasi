import type { AppContext } from '../../app/context';
import type { Scene } from '../../app/routes';
import { dateKey } from '../../core/daily';
import { activeCity, PIECES_PER_CITY } from '../../core/meta';
import { highestUnlockedLevel, isLevelCompleted } from '../../core/profile';
import { LEVEL_COUNT } from '../../levels';
import { cityArt } from '../../ui/art/cityArt';
import { button, coinBadge, iconButton } from '../../ui/components';
import { h } from '../../ui/dom';
import { icon, type IconName } from '../../ui/icons';
import { dividerSvg } from '../../ui/ornament';

function menuTile(
  iconName: IconName,
  label: string,
  onClick: () => void,
  testId: string,
  note?: string,
): HTMLElement {
  const element = h('button', {
    className: 'btn tile-btn',
    attrs: { type: 'button', 'data-testid': testId },
    on: { click: onClick },
  });
  element.insertAdjacentHTML('beforeend', icon(iconName));
  element.append(
    h(
      'span',
      { className: 'label' },
      h('span', { text: label }),
      note ? h('small', { text: note }) : null,
    ),
  );
  return element;
}

export function createHomeScene(ctx: AppContext): Scene {
  const { t, save } = ctx;
  const go = (route: Parameters<AppContext['navigate']>[0]) => (): void => {
    ctx.feedback('button', 'light');
    ctx.navigate(route);
  };

  const city = activeCity(save.completedLevels);
  const done = city.pieces.filter(Boolean).length;
  const cityCard = h(
    'button',
    {
      className: 'panel city-card',
      attrs: { type: 'button', 'data-testid': 'city-card', 'aria-label': t(`city.${city.city}`) },
      on: { click: go({ name: 'cities' }) },
      html: cityArt(city.city, city.pieces),
    },
    h(
      'div',
      { className: 'city-caption' },
      h('strong', { text: t(`city.${city.city}`) }),
      h('span', {
        className: 'muted',
        text: t('home.cityProgress', { done, total: PIECES_PER_CITY }),
      }),
    ),
  );

  const next = highestUnlockedLevel(save, LEVEL_COUNT);
  const allDone = isLevelCompleted(save, LEVEL_COUNT) && next === LEVEL_COUNT;
  const play = button(t('common.levelN', { n: next }), go({ name: 'level', number: next }), {
    tone: 'primary',
    icon: 'play',
    wide: true,
    className: 'play-btn',
    testId: 'play',
    ...(allDone ? { sub: t('home.allDone') } : {}),
  });

  const dailyDone = save.dailyCompleted.includes(dateKey(new Date()));
  const grid = h(
    'div',
    { className: 'home-grid' },
    menuTile(
      'calendar',
      t('home.daily'),
      go({ name: 'daily' }),
      'daily',
      dailyDone ? t('home.dailyDone') : undefined,
    ),
    menuTile('album', t('home.album'), go({ name: 'album' }), 'album'),
    menuTile('bazaar', t('home.shop'), go({ name: 'shop' }), 'shop'),
    menuTile('city', t('home.cities'), go({ name: 'cities' }), 'cities'),
  );

  const element = h(
    'main',
    { className: 'screen home' },
    h(
      'header',
      { className: 'screen-header' },
      iconButton('gear', t('home.settings'), go({ name: 'settings' }), 'settings'),
      coinBadge(t, save.coins),
    ),
    h(
      'div',
      { className: 'home-body' },
      h('h1', { className: 'home-title', text: t('app.title') }),
      h('div', { html: dividerSvg(220) }),
      cityCard,
      play,
      grid,
    ),
  );
  return { element };
}
