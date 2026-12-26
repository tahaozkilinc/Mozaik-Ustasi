import type { AppContext } from '../../app/context';
import type { Scene } from '../../app/routes';
import { dailyLevel } from '../../core/daily';
import { prepareLevel, type LevelDefinition } from '../../core/level';
import { LEVELS } from '../../levels';
import { renderMosaicThumbnail } from '../../ui/art/mosaicArt';
import { screenHeader } from '../../ui/components';
import { h } from '../../ui/dom';
import { icon } from '../../ui/icons';
import { MAX_STARS } from '../../core/score';

const THUMBNAIL_SIZE = 96;
/** Thumbnails are drawn a few per frame so the screen opens instantly. */
const THUMBNAILS_PER_FRAME = 4;

interface AlbumEntry {
  readonly label: string;
  readonly stars: number;
  readonly museum: boolean;
  readonly definition: () => LevelDefinition;
  readonly completed: boolean;
  /** A campaign level, which can be played again from here; a past daily cannot. */
  readonly number?: number;
}

export function createAlbumScene(ctx: AppContext): Scene {
  const { t, save } = ctx;
  const completed = new Set(save.completedLevels);
  const entries: AlbumEntry[] = [
    ...LEVELS.map((definition) => ({
      label: definition.artifact
        ? `${t('common.levelN', { n: definition.number })} · ${t(`artifact.${definition.artifact}`)}`
        : t('common.levelN', { n: definition.number }),
      stars: save.levelRecords[String(definition.number)]?.stars ?? 0,
      museum: definition.artifact !== undefined,
      definition: () => definition,
      completed: completed.has(definition.number),
      number: definition.number,
    })),
    ...[...save.dailyCompleted].reverse().map((key) => ({
      label: t('album.daily', { date: key }),
      stars: 0,
      museum: false,
      definition: () => dailyLevel(key),
      completed: true,
    })),
  ];

  const done = entries.filter((entry) => entry.completed).length;
  const grid = h('div', { className: 'album-grid' });
  const pending: { canvas: HTMLCanvasElement; entry: AlbumEntry }[] = [];
  for (const entry of entries) {
    const canvas = h('canvas', { attrs: { 'aria-hidden': 'true' } });
    // A finished level is a button: tapping it plays the level again (for a point of energy
    // past the free levels, like any level).
    const replay = entry.completed && entry.number !== undefined ? entry.number : null;
    const className = [
      'album-item',
      entry.completed ? '' : 'locked',
      entry.museum ? 'museum' : '',
      replay !== null ? 'replay' : '',
    ]
      .filter(Boolean)
      .join(' ');
    grid.append(
      h(
        replay !== null ? 'button' : 'figure',
        replay !== null
          ? {
              className,
              attrs: {
                type: 'button',
                'data-testid': `album-level-${replay}`,
                'aria-label': `${entry.label}: ${t('album.replay')}`,
              },
              on: {
                click: () => {
                  ctx.feedback('button', 'light');
                  ctx.navigate({ name: 'level', number: replay });
                },
              },
            }
          : { className },
        h(
          'span',
          { className: 'album-thumb' },
          canvas,
          replay !== null ? h('span', { className: 'album-play', html: icon('play') }) : null,
        ),
        h('span', { text: entry.label }),
        entry.stars > 0
          ? h(
              'span',
              {
                className: 'mini-stars',
                attrs: { 'aria-label': t('win.stars', { n: entry.stars }) },
              },
              ...Array.from({ length: MAX_STARS }, (_, i) =>
                h('span', {
                  className: i < entry.stars ? 'mini-star lit' : 'mini-star',
                  html: icon('spark'),
                }),
              ),
            )
          : null,
      ),
    );
    pending.push({ canvas, entry });
  }

  let frame = 0;
  const drawSome = (): void => {
    for (const { canvas, entry } of pending.splice(0, THUMBNAILS_PER_FRAME)) {
      const level = prepareLevel(entry.definition());
      renderMosaicThumbnail(
        canvas,
        {
          width: level.width,
          height: level.height,
          cells: level.cells,
          palette: level.definition.palette,
        },
        THUMBNAIL_SIZE,
        entry.completed,
      );
    }
    frame = pending.length > 0 ? requestAnimationFrame(drawSome) : 0;
  };
  frame = requestAnimationFrame(drawSome);

  const element = h(
    'main',
    { className: 'screen' },
    screenHeader(t('album.title'), () => ctx.navigate({ name: 'home' }), t('common.back')),
    h(
      'div',
      { className: 'screen-body' },
      h('p', {
        className: 'muted small center',
        text: done === 0 ? t('album.empty') : t('album.count', { n: done }),
      }),
      grid,
    ),
  );
  return { element, destroy: () => cancelAnimationFrame(frame) };
}
