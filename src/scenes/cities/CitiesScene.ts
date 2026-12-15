import type { AppContext } from '../../app/context';
import type { Scene } from '../../app/routes';
import { cityProgress, PIECES_PER_CITY } from '../../core/meta';
import { cityArt } from '../../ui/art/cityArt';
import { screenHeader } from '../../ui/components';
import { h } from '../../ui/dom';

export function createCitiesScene(ctx: AppContext): Scene {
  const { t } = ctx;
  const cities = cityProgress(ctx.save.completedLevels);
  const list = h('div', { className: 'city-list' });
  for (const city of cities) {
    const done = city.pieces.filter(Boolean).length;
    const caption =
      done === PIECES_PER_CITY
        ? t('city.complete')
        : done === 0 &&
            city.firstLevel > 1 &&
            !ctx.save.completedLevels.includes(city.firstLevel - 1)
          ? t('city.locked')
          : t('home.cityProgress', { done, total: PIECES_PER_CITY });
    list.append(
      h(
        'section',
        { className: 'panel city-card', attrs: { 'data-testid': `city-${city.city}` } },
        h('div', { html: cityArt(city.city, city.pieces) }),
        h(
          'div',
          { className: 'city-caption' },
          h('strong', { text: t(`city.${city.city}`) }),
          h('span', { className: 'muted', text: caption }),
        ),
      ),
    );
  }
  const element = h(
    'main',
    { className: 'screen' },
    screenHeader(t('city.title'), () => ctx.navigate({ name: 'home' }), t('common.back')),
    h('div', { className: 'screen-body' }, list),
  );
  return { element };
}
