import type { AppContext } from '../../app/context';
import type { BoosterKind } from '../../core/boosters';
import type { TileMark } from '../../core/level';
import { GOLD_TILE_COINS, type TipId } from '../../core/tips';
import { TileArt } from '../../ui/art/tileArt';
import { button } from '../../ui/components';
import { h } from '../../ui/dom';
import { icon } from '../../ui/icons';
import { renderScale } from '../../ui/stage';
import {
  countdownSpot,
  drawCountdown,
  drawCracks,
  drawGoldRim,
  drawMystery,
  drawSeal,
} from './markArt';

const PICTURE = 132;

/** The special tile drawn large, as it will look on the board. */
function markPicture(mark: TileMark, colorblind: boolean): HTMLCanvasElement {
  const canvas = h('canvas', { className: 'tip-picture', attrs: { 'aria-hidden': 'true' } });
  const dpr = renderScale();
  canvas.width = Math.round(PICTURE * dpr);
  canvas.height = Math.round(PICTURE * dpr);
  canvas.style.width = `${PICTURE}px`;
  canvas.style.height = `${PICTURE}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(dpr, dpr);
  ctx.direction = 'ltr';
  const art = new TileArt();
  art.setPixelRatio(dpr);
  art.setColorblind(colorblind);
  const size = PICTURE * 0.62;
  const x = PICTURE / 2;
  const y = PICTURE / 2;
  if (mark === 'mystery') {
    art.draw(ctx, 'turquoise', x, y, size, 'veiled');
    drawMystery(ctx, x, y, size);
    return canvas;
  }
  art.draw(ctx, mark === 'gold' ? 'cobalt' : mark === 'seal' ? 'saffron' : 'coral', x, y, size);
  if (mark === 'gold') drawGoldRim(ctx, x, y, size, 600);
  if (mark === 'seal') drawSeal(ctx, x, y, size, 2, false);
  if (mark === 'crack') {
    drawCracks(ctx, x, y, size, 7, 0.6);
    drawCountdown(ctx, ...countdownSpot(x, y, size), 5, 0);
  }
  return canvas;
}

/** One card per new special tile or booster; resolves when the player has read it. */
export function showTipDialog(ctx: AppContext, tip: TipId): Promise<void> {
  const { t } = ctx;
  const [group, name] = tip.split('.') as ['mark', TileMark] | ['booster', BoosterKind];
  const isMark = group === 'mark';
  const picture = isMark
    ? markPicture(name, ctx.save.settings.colorblind)
    : h('div', { className: 'tip-booster', html: icon(name) });
  const title = isMark ? t(`mark.${name}.title`) : t(`booster.${name}`);
  const body = isMark ? t(`mark.${name}.body`, { n: GOLD_TILE_COINS }) : t(`booster.${name}.desc`);
  return ctx.dialogs.open<void>(
    ({ close }) =>
      h(
        'div',
        { className: 'stack tip-card' },
        h('small', { className: 'tip-kicker', text: t(isMark ? 'tip.newTile' : 'tip.newBooster') }),
        picture,
        h('h2', { text: title }),
        h('p', { text: body }),
        button(t('tip.ok'), () => close(), { tone: 'primary', wide: true, testId: 'tip-ok' }),
      ),
    { testId: 'tip-dialog' },
  );
}
