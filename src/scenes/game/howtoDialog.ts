import type { AppContext } from '../../app/context';
import type { TileColor } from '../../core/colors';
import { TileArt } from '../../ui/art/tileArt';
import { button } from '../../ui/components';
import { h } from '../../ui/dom';
import { renderScale } from '../../ui/stage';

const WIDTH = 236;
const HEIGHT = 72;
const TILE = 34;
const SLOTS = 5;

type Painter = (ctx: CanvasRenderingContext2D, art: TileArt) => void;

function picture(paint: Painter, colorblind: boolean): HTMLCanvasElement {
  const canvas = h('canvas', { className: 'howto-picture', attrs: { 'aria-hidden': 'true' } });
  const dpr = renderScale();
  canvas.width = Math.round(WIDTH * dpr);
  canvas.height = Math.round(HEIGHT * dpr);
  canvas.style.width = `${WIDTH}px`;
  canvas.style.height = `${HEIGHT}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(dpr, dpr);
  ctx.direction = 'ltr';
  const art = new TileArt();
  art.setPixelRatio(dpr);
  art.setColorblind(colorblind);
  paint(ctx, art);
  return canvas;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  hgt: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + hgt, r);
  ctx.arcTo(x + w, y + hgt, x, y + hgt, r);
  ctx.arcTo(x, y + hgt, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The basket as on the board: a wooden tray with five slots, some of them filled. */
function basket(
  ctx: CanvasRenderingContext2D,
  art: TileArt,
  x: number,
  y: number,
  colors: readonly (TileColor | null)[],
  alarm = false,
): void {
  const slot = 24;
  const gap = 4;
  const width = SLOTS * slot + (SLOTS - 1) * gap + 12;
  roundRect(ctx, x, y, width, slot + 12, 9);
  ctx.fillStyle = '#7a4a2a';
  ctx.fill();
  ctx.lineWidth = alarm ? 3 : 2;
  ctx.strokeStyle = alarm ? '#d1453b' : '#1f2a44';
  ctx.stroke();
  for (let i = 0; i < SLOTS; i++) {
    const cx = x + 6 + i * (slot + gap) + slot / 2;
    const cy = y + 6 + slot / 2;
    roundRect(ctx, cx - slot / 2, cy - slot / 2, slot, slot, 5);
    ctx.fillStyle = '#5a341d';
    ctx.fill();
    const color = colors[i];
    if (color) art.draw(ctx, color, cx, cy, slot - 3);
  }
}

function arrow(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number): void {
  ctx.strokeStyle = '#1f2a44';
  ctx.fillStyle = '#1f2a44';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2 - 6, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y);
  ctx.lineTo(x2 - 9, y - 6);
  ctx.lineTo(x2 - 9, y + 6);
  ctx.closePath();
  ctx.fill();
}

/** A fingertip pressing at (x, y). */
function finger(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.35);
  ctx.fillStyle = '#fff4e0';
  ctx.strokeStyle = '#1f2a44';
  ctx.lineWidth = 2;
  roundRect(ctx, -6, 0, 12, 26, 6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function spark(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.strokeStyle = '#e0a526';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.stroke();
  }
}

const tapPicture: Painter = (ctx, art) => {
  art.draw(ctx, 'cobalt', 28, HEIGHT / 2, TILE);
  finger(ctx, 34, HEIGHT / 2 + 2);
  arrow(ctx, 56, 84, HEIGHT / 2);
  basket(ctx, art, 90, HEIGHT / 2 - 18, ['cobalt', null, null, null, null]);
};

const triplePicture: Painter = (ctx, art) => {
  basket(ctx, art, 8, HEIGHT / 2 - 18, ['coral', 'coral', 'coral', null, null]);
  arrow(ctx, 158, 184, HEIGHT / 2);
  spark(ctx, 210, HEIGHT / 2, 20);
};

const fullPicture: Painter = (ctx, art) => {
  basket(ctx, art, 8, HEIGHT / 2 - 18, ['cobalt', 'coral', 'turquoise', 'saffron', 'green'], true);
  ctx.strokeStyle = '#d1453b';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(196, HEIGHT / 2 - 14);
  ctx.lineTo(224, HEIGHT / 2 + 14);
  ctx.moveTo(224, HEIGHT / 2 - 14);
  ctx.lineTo(196, HEIGHT / 2 + 14);
  ctx.stroke();
};

/**
 * The rules on one card, before the very first level and again from the pause panel:
 * tap a tile and it drops into the basket; three of one colour clear and paint the
 * mosaic; five tiles that do not match fill the basket and the level is lost.
 */
export function showHowToDialog(ctx: AppContext): Promise<void> {
  const { t } = ctx;
  const colorblind = ctx.save.settings.colorblind;
  const step = (n: number, paint: Painter, title: string, body: string): HTMLElement =>
    h(
      'li',
      { className: 'howto-step' },
      h('span', { className: 'howto-number', text: String(n) }),
      h(
        'div',
        { className: 'howto-text' },
        picture(paint, colorblind),
        h('strong', { text: title }),
        h('p', { text: body }),
      ),
    );
  return ctx.dialogs.open<void>(
    ({ close }) =>
      h(
        'div',
        { className: 'stack howto-card' },
        h('h2', { text: t('howto.title') }),
        h(
          'ol',
          { className: 'howto-steps' },
          step(1, tapPicture, t('howto.tap.title'), t('howto.tap.body')),
          step(2, triplePicture, t('howto.triple.title'), t('howto.triple.body')),
          step(3, fullPicture, t('howto.full.title'), t('howto.full.body')),
        ),
        h('p', { className: 'howto-goal', text: t('howto.goal') }),
        button(t('howto.start'), () => close(), {
          tone: 'primary',
          icon: 'play',
          wide: true,
          testId: 'howto-ok',
        }),
      ),
    { testId: 'howto-dialog' },
  );
}
