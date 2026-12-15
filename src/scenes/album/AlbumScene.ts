import type { AppContext } from '../../app/context';
import type { Scene } from '../../app/routes';
import { dailyLevel } from '../../core/daily';
import { prepareLevel, type LevelDefinition } from '../../core/level';
import { LEVELS } from '../../levels';
import { renderMosaicThumbnail } from '../../ui/art/mosaicArt';
import { screenHeader } from '../../ui/components';
import { h } from '../../ui/dom';

const THUMBNAIL_SIZE = 96;
/** Thumbnails are drawn a few per frame so the screen opens instantly. */
const THUMBNAILS_PER_FRAME = 4;

interface AlbumEntry {
  readonly label: string;
  readonly definition: () => LevelDefinition;
  readonly completed: boolean;
}

export function createAlbumScene(ctx: AppContext): Scene {
  const { t, save } = ctx;
  const completed = new Set(save.completedLevels);
  const entries: AlbumEntry[] = [
    ...LEVELS.map((definition) => ({
      label: t('common.levelN', { n: definition.number }),
      definition: () => definition,
      completed: completed.has(definition.number),
    })),
    ...[...save.dailyCompleted].reverse().map((key) => ({
      label: t('album.daily', { date: key }),
      definition: () => dailyLevel(key),
      completed: true,
    })),
  ];

  const done = entries.filter((entry) => entry.completed).length;
  const grid = h('div', { className: 'album-grid' });
  const pending: { canvas: HTMLCanvasElement; entry: AlbumEntry }[] = [];
  for (const entry of entries) {
    const canvas = h('canvas', { attrs: { 'aria-hidden': 'true' } });
    grid.append(
      h(
        'figure',
        { className: entry.completed ? 'album-item' : 'album-item locked' },
        canvas,
        h('span', { text: entry.label }),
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
