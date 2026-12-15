import type { TileColor } from '../../core/colors';
import { GROUND_COLOR, type MosaicCell } from '../../core/reveal';
import { FONT_FAMILY, mix, PALETTE, tileShades, withAlpha } from '../theme';
import { cellNoise, roundRectPath } from './shapes';
import { drawSymbol } from './symbols';

export interface MosaicSource {
  readonly width: number;
  readonly height: number;
  readonly cells: readonly MosaicCell[];
  readonly palette: readonly TileColor[];
}

export interface MosaicFrame {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

export interface CellGeometry {
  readonly originX: number;
  readonly originY: number;
  readonly cell: number;
}

export interface MosaicPaintOptions {
  /** 0 = not painted, 1 = fully painted; values in between pop the tessera in. */
  readonly paint: (cellIndex: number) => number;
  readonly colorblind: boolean;
  readonly showNumbers: boolean;
  /** Cells to outline, e.g. the next segments in orderedReveal. */
  readonly highlight?: ReadonlySet<number>;
  readonly highlightPulse?: number;
  readonly shimmer?: number;
}

const FRAME_RATIO = 0.045;
const GROUT_RATIO = 0.1;

export function cellGeometry(source: MosaicSource, frame: MosaicFrame): CellGeometry {
  const border = Math.max(6, frame.size * FRAME_RATIO);
  const inner = frame.size - border * 2;
  const cell = inner / Math.max(source.width, source.height);
  return {
    cell,
    originX: frame.x + border + (inner - cell * source.width) / 2,
    originY: frame.y + border + (inner - cell * source.height) / 2,
  };
}

export function cellCenter(geometry: CellGeometry, cell: MosaicCell): { x: number; y: number } {
  return {
    x: geometry.originX + (cell.x + 0.5) * geometry.cell,
    y: geometry.originY + (cell.y + 0.5) * geometry.cell,
  };
}

function drawFrame(ctx: CanvasRenderingContext2D, frame: MosaicFrame, source: MosaicSource): void {
  const border = Math.max(6, frame.size * FRAME_RATIO);
  const { x, y, size } = frame;
  ctx.fillStyle = withAlpha(PALETTE.navyDeep, 0.18);
  roundRectPath(ctx, x + 2, y + 5, size, size, border * 1.2);
  ctx.fill();
  ctx.fillStyle = PALETTE.navy;
  roundRectPath(ctx, x, y, size, size, border * 1.2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.turquoise;
  ctx.lineWidth = Math.max(1.5, border * 0.22);
  roundRectPath(
    ctx,
    x + border * 0.45,
    y + border * 0.45,
    size - border * 0.9,
    size - border * 0.9,
    border,
  );
  ctx.stroke();
  // Beads along the frame, spaced to the cell rhythm.
  const count = Math.max(source.width, source.height);
  ctx.fillStyle = PALETTE.saffron;
  const step = (size - border * 2) / count;
  for (let i = 0; i <= count; i++) {
    const p = border + step * i;
    for (const [bx, by] of [
      [x + p, y + border * 0.45],
      [x + p, y + size - border * 0.45],
      [x + border * 0.45, y + p],
      [x + size - border * 0.45, y + p],
    ] as const) {
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(0.8, border * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = PALETTE.grout;
  ctx.fillRect(x + border, y + border, size - border * 2, size - border * 2);
}

/**
 * Hand-laid tesserae: each cell is slightly shifted, tilted and tinted by deterministic
 * noise, so the grid reads as a mosaic rather than as pixels.
 */
export function drawMosaic(
  ctx: CanvasRenderingContext2D,
  source: MosaicSource,
  frame: MosaicFrame,
  options: MosaicPaintOptions,
): void {
  drawFrame(ctx, frame, source);
  const geometry = cellGeometry(source, frame);
  const { cell } = geometry;
  const gap = cell * GROUT_RATIO;
  const tessera = cell - gap;
  const radius = tessera * 0.18;
  const numberSize = Math.max(7, Math.round(cell * 0.42));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${numberSize}px ${FONT_FAMILY}`;

  for (const c of source.cells) {
    const center = cellCenter(geometry, c);
    const jitterX = cellNoise(c.index, 1) * cell * 0.07;
    const jitterY = cellNoise(c.index, 2) * cell * 0.07;
    const tilt = cellNoise(c.index, 3) * 0.09;
    const tint = cellNoise(c.index, 4) * 0.16;
    ctx.save();
    ctx.translate(center.x + jitterX, center.y + jitterY);
    ctx.rotate(tilt);

    if (c.color === GROUND_COLOR) {
      ctx.fillStyle = mix(
        PALETTE.creamLight,
        tint > 0 ? PALETTE.sand : PALETTE.white,
        Math.abs(tint),
      );
      roundRectPath(ctx, -tessera / 2, -tessera / 2, tessera, tessera, radius);
      ctx.fill();
      ctx.restore();
      continue;
    }

    const color = source.palette[c.color] as TileColor;
    const shades = tileShades(color);
    const painted = options.paint(c.index);

    if (painted < 1) {
      ctx.fillStyle = shades.ghost;
      roundRectPath(ctx, -tessera / 2, -tessera / 2, tessera, tessera, radius);
      ctx.fill();
      if (options.highlight?.has(c.index)) {
        ctx.strokeStyle = withAlpha(shades.base, 0.55 + 0.45 * (options.highlightPulse ?? 0));
        ctx.lineWidth = Math.max(1.2, cell * 0.1);
        ctx.stroke();
      }
      if (options.colorblind) {
        drawSymbol(ctx, color, 0, 0, cell * 0.24, withAlpha(shades.dark, 0.75));
      } else if (options.showNumbers) {
        ctx.fillStyle = withAlpha(shades.dark, 0.7);
        ctx.fillText(String(c.color + 1), 0, cell * 0.04);
      }
    }

    if (painted > 0) {
      const scale = painted < 1 ? popScale(painted) : 1;
      ctx.scale(scale, scale);
      ctx.fillStyle = mix(
        shades.base,
        tint > 0 ? PALETTE.white : PALETTE.navyDeep,
        Math.abs(tint) * 0.6,
      );
      roundRectPath(ctx, -tessera / 2, -tessera / 2, tessera, tessera, radius);
      ctx.fill();
      ctx.fillStyle = withAlpha(PALETTE.white, 0.28);
      ctx.beginPath();
      ctx.ellipse(
        -tessera * 0.18,
        -tessera * 0.2,
        tessera * 0.2,
        tessera * 0.1,
        -0.6,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      if (options.colorblind) {
        drawSymbol(ctx, color, 0, 0, cell * 0.22, withAlpha(PALETTE.white, 0.8));
      }
    }
    ctx.restore();
  }

  if (options.shimmer !== undefined) drawShimmer(ctx, frame, options.shimmer);
}

/** Overshoot then settle, like a tessera pressed into fresh mortar. */
function popScale(t: number): number {
  const c1 = 2.2;
  const c3 = c1 + 1;
  const eased = 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
  return Math.max(0, 0.35 + 0.65 * eased);
}

function drawShimmer(ctx: CanvasRenderingContext2D, frame: MosaicFrame, progress: number): void {
  const { x, y, size } = frame;
  const band = size * 0.35;
  const offset = -band + (size * 2 + band) * progress;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();
  const gradient = ctx.createLinearGradient(x + offset - band, y, x + offset, y + size);
  gradient.addColorStop(0, withAlpha(PALETTE.white, 0));
  gradient.addColorStop(0.5, withAlpha(PALETTE.white, 0.45));
  gradient.addColorStop(1, withAlpha(PALETTE.white, 0));
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, size, size);
  ctx.restore();
}

/** Static render for thumbnails (album, results). */
export function renderMosaicThumbnail(
  canvas: HTMLCanvasElement,
  source: MosaicSource,
  cssSize: number,
  painted: boolean,
): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(cssSize * dpr);
  canvas.height = Math.round(cssSize * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  drawMosaic(
    ctx,
    source,
    { x: 0, y: 0, size: cssSize },
    {
      paint: () => (painted ? 1 : 0),
      colorblind: false,
      showNumbers: false,
    },
  );
}
