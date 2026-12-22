import type { AppContext } from '../../app/context';
import type { Scene } from '../../app/routes';
import { standings } from '../../core/leaderboard';
import { homeCity, totalScore, totalStars } from '../../core/profile';
import { MAX_STARS } from '../../core/score';
import { LEVELS } from '../../levels';
import { screenHeader } from '../../ui/components';
import { h } from '../../ui/dom';
import { formatNumber } from '../../ui/format';
import { icon } from '../../ui/icons';

const TOP_LEVELS = 5;

/** The guild table: the player's total against the game's made-up masters, plus records. */
export function createLeaderboardScene(ctx: AppContext): Scene {
  const { t, save } = ctx;
  const n = (value: number): string => formatNumber(value, ctx.locale);
  const score = totalScore(save);
  const stars = totalStars(save);
  const table = standings(score, homeCity(save));
  const you = table.find((row) => row.you);

  const summary = h(
    'section',
    { className: 'panel leader-summary', attrs: { 'data-testid': 'leader-summary' } },
    h(
      'div',
      { className: 'leader-stat' },
      h('small', { text: t('leaderboard.rank') }),
      h('strong', { text: `#${you?.rank ?? table.length}` }),
    ),
    h(
      'div',
      { className: 'leader-stat' },
      h('small', { text: t('leaderboard.points') }),
      h('strong', { text: n(score) }),
    ),
    h(
      'div',
      { className: 'leader-stat' },
      h('small', { text: t('leaderboard.stars') }),
      h(
        'strong',
        { className: 'with-star' },
        h('span', { html: icon('spark') }),
        h('span', { text: `${n(stars)}/${n(LEVELS.length * MAX_STARS)}` }),
      ),
    ),
  );

  const list = h('ol', { className: 'leader-list', attrs: { 'data-testid': 'leader-list' } });
  for (const row of table) {
    list.append(
      h(
        'li',
        { className: row.you ? 'leader-row you' : 'leader-row' },
        h('span', { className: 'leader-rank', text: String(row.rank) }),
        h(
          'span',
          { className: 'leader-name' },
          h('strong', { text: row.you ? t('leaderboard.you') : row.name }),
          row.city ? h('small', { text: t(`city.${row.city}`) }) : null,
        ),
        h('span', { className: 'leader-score', text: n(row.score) }),
      ),
    );
  }

  const records = Object.entries(save.levelRecords)
    .map(([level, record]) => ({ level: Number(level), ...record }))
    .sort((a, b) => b.score - a.score)
    .slice(0, TOP_LEVELS);
  const recordList = h('ol', { className: 'leader-list records' });
  for (const record of records) {
    const starIcons = Array.from({ length: MAX_STARS }, (_, i) =>
      h('span', {
        className: i < record.stars ? 'mini-star lit' : 'mini-star',
        html: icon('spark'),
      }),
    );
    recordList.append(
      h(
        'li',
        { className: 'leader-row' },
        h(
          'span',
          { className: 'leader-name' },
          h('strong', { text: t('common.levelN', { n: record.level }) }),
        ),
        h(
          'span',
          { className: 'mini-stars', attrs: { 'aria-label': t('win.stars', { n: record.stars }) } },
          ...starIcons,
        ),
        h('span', { className: 'leader-score', text: n(record.score) }),
      ),
    );
  }

  const element = h(
    'main',
    { className: 'screen leaderboard' },
    screenHeader(t('leaderboard.title'), () => ctx.navigate({ name: 'home' }), t('common.back')),
    h(
      'div',
      { className: 'screen-body' },
      summary,
      h('p', { className: 'muted small center', text: t('leaderboard.note') }),
      h('section', { className: 'panel' }, list),
      h('h2', { className: 'section-title', text: t('leaderboard.records') }),
      records.length > 0
        ? h('section', { className: 'panel' }, recordList)
        : h('p', { className: 'muted small center', text: t('leaderboard.empty') }),
    ),
  );
  return { element };
}
