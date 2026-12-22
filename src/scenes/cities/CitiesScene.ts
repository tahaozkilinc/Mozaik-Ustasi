import type { AppContext } from '../../app/context';
import type { Scene } from '../../app/routes';
import { cityProgress, COUNTRY_OF, PIECES_PER_CITY, type CityId } from '../../core/meta';
import { homeCity, homeCityChoices } from '../../core/profile';
import { cityArt } from '../../ui/art/cityArt';
import { button, screenHeader } from '../../ui/components';
import { h } from '../../ui/dom';
import { icon } from '../../ui/icons';

export function createCitiesScene(ctx: AppContext): Scene {
  const { t } = ctx;
  const list = h('div', { className: 'city-list' });

  const choose = (city: CityId): void => {
    ctx.update((save) => ({ ...save, homeCity: city }));
    // Hear the city straight away: the choice is as much about its music as its skyline.
    ctx.services.music.play(city);
    ctx.feedback('button', 'light');
    render();
  };

  const render = (): void => {
    const save = ctx.save;
    const choices = homeCityChoices(save);
    const current = homeCity(save);
    list.replaceChildren();
    for (const city of cityProgress(save.completedLevels)) {
      const done = city.pieces.filter(Boolean).length;
      const reached = choices.includes(city.city);
      const status =
        done === PIECES_PER_CITY
          ? t('city.complete')
          : reached
            ? t('home.cityProgress', { done, total: PIECES_PER_CITY })
            : t('city.locked');

      let action: HTMLElement | null = null;
      if (city.city === current) {
        action = h('span', { className: 'city-home-chip', text: t('city.selected') });
        action.insertAdjacentHTML('afterbegin', icon('check'));
      } else if (reached) {
        action = button(t('city.choose'), () => choose(city.city), {
          small: true,
          tone: 'cobalt',
          testId: `home-city-${city.city}`,
        });
      }

      const card = h(
        'section',
        {
          className: `panel city-card${reached ? '' : ' is-locked'}`,
          attrs: { 'data-testid': `city-${city.city}` },
        },
        h('div', {
          html: cityArt(city.city, city.pieces, {
            locked: reached ? 'next' : 'ghost',
            started: city.started,
          }),
        }),
        h(
          'div',
          { className: 'city-caption' },
          h(
            'div',
            { className: 'city-title' },
            h('small', { text: t(`country.${COUNTRY_OF[city.city]}`) }),
            h('strong', { text: t(`city.${city.city}`) }),
            h('span', { className: 'muted', text: status }),
          ),
          action,
        ),
      );
      list.append(card);
      if (city.city === current)
        requestAnimationFrame(() => card.scrollIntoView?.({ block: 'center' }));
    }
  };
  render();

  const element = h(
    'main',
    { className: 'screen' },
    screenHeader(t('city.title'), () => ctx.navigate({ name: 'home' }), t('common.back')),
    h('div', { className: 'screen-body' }, list),
  );
  return { element };
}
