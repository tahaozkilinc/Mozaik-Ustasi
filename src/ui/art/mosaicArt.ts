import type { TileColor } from '../../core/colors';
import { GROUND_COLOR, type MosaicCell } from '../../core/reveal';
import { FONT_FAMILY, mix, PALETTE, tileShades, withAlpha } from '../theme';
import { renderScale } from '../stage';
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

interface CellStyle {
  readonly cell: number;
  readonly tessera: number;
  readonly radius: number;
  readonly colorblind: boolean;
  readonly showNumbers: boolean;
}

function cellStyle(geometry: CellGeometry, options: MosaicPaintOptions): CellStyle {
  const { cell } = geometry;
  const tessera = cell - cell * GROUT_RATIO;
  return {
    cell,
    tessera,
    radius: tessera * 0.18,
    colorblind: options.colorblind,
    showNumbers: options.showNumbers,
  };
}

function setNumberFont(ctx: CanvasRenderingContext2D, style: CellStyle): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.max(7, Math.round(style.cell * 0.42))}px ${FONT_FAMILY}`;
}

/** Moves the context to a cell's hand-laid spot; returns the cell's tint. */
function placeCell(ctx: CanvasRenderingContext2D, geometry: CellGeometry, c: MosaicCell): number {
  const { cell } = geometry;
  const center = cellCenter(geometry, c);
  ctx.translate(
    center.x + cellNoise(c.index, 1) * cell * 0.07,
    center.y + cellNoise(c.index, 2) * cell * 0.07,
  );
  ctx.rotate(cellNoise(c.index, 3) * 0.09);
  return cellNoise(c.index, 4) * 0.16;
}

function tesseraPath(ctx: CanvasRenderingContext2D, style: CellStyle): void {
  const { tessera, radius } = style;
  roundRectPath(ctx, -tessera / 2, -tessera / 2, tessera, tessera, radius);
}

function highlightStroke(
  ctx: CanvasRenderingContext2D,
  color: TileColor,
  alpha: number,
  style: CellStyle,
): void {
  ctx.strokeStyle = withAlpha(tileShades(color).base, alpha);
  ctx.lineWidth = Math.max(1.2, style.cell * 0.1);
  ctx.stroke();
}

/** A tessera still waiting for its colour: pale, with its number or symbol. */
function drawGhost(
  ctx: CanvasRenderingContext2D,
  color: TileColor,
  number: number,
  highlight: number | null,
  style: CellStyle,
): void {
  const shades = tileShades(color);
  ctx.fillStyle = shades.ghost;
  tesseraPath(ctx, style);
  ctx.fill();
  if (highlight !== null) highlightStroke(ctx, color, highlight, style);
  if (style.colorblind) {
    drawSymbol(ctx, color, 0, 0, style.cell * 0.24, withAlpha(shades.dark, 0.75));
  } else if (style.showNumbers) {
    ctx.fillStyle = withAlpha(shades.dark, 0.7);
    ctx.fillText(String(number), 0, style.cell * 0.04);
  }
}

/** The coloured tessera, popping in while 0 < painted < 1. */
function drawPainted(
  ctx: CanvasRenderingContext2D,
  color: TileColor,
  tint: number,
  painted: number,
  style: CellStyle,
): void {
  const { tessera } = style;
  const scale = painted < 1 ? popScale(painted) : 1;
  ctx.scale(scale, scale);
  ctx.fillStyle = mix(
    tileShades(color).base,
    tint > 0 ? PALETTE.white : PALETTE.navyDeep,
    Math.abs(tint) * 0.6,
  );
  tesseraPath(ctx, style);
  ctx.fill();
  ctx.fillStyle = withAlpha(PALETTE.white, 0.28);
  ctx.beginPath();
  ctx.ellipse(-tessera * 0.18, -tessera * 0.2, tessera * 0.2, tessera * 0.1, -0.6, 0, Math.PI * 2);
  ctx.fill();
  if (style.colorblind) {
    drawSymbol(ctx, color, 0, 0, style.cell * 0.22, withAlpha(PALETTE.white, 0.8));
  }
}

/** One cell as it stands: ground, waiting, popping in or laid. */
function drawCell(
  ctx: CanvasRenderingContext2D,
  source: MosaicSource,
  geometry: CellGeometry,
  c: MosaicCell,
  painted: number,
  highlight: number | null,
  style: CellStyle,
): void {
  ctx.save();
  const tint = placeCell(ctx, geometry, c);
  if (c.color === GROUND_COLOR) {
    ctx.fillStyle = mix(
      PALETTE.creamLight,
      tint > 0 ? PALETTE.sand : PALETTE.white,
      Math.abs(tint),
    );
    tesseraPath(ctx, style);
    ctx.fill();
  } else {
    const color = source.palette[c.color] as TileColor;
    if (painted < 1) drawGhost(ctx, color, c.color + 1, highlight, style);
    if (painted > 0) drawPainted(ctx, color, tint, painted, style);
  }
  ctx.restore();
}

const highlightAlpha = (options: MosaicPaintOptions, cellIndex: number): number | null =>
  options.highlight?.has(cellIndex) ? 0.55 + 0.45 * (options.highlightPulse ?? 0) : null;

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
  const style = cellStyle(geometry, options);
  setNumberFont(ctx, style);
  for (const c of source.cells) {
    drawCell(
      ctx,
      source,
      geometry,
      c,
      options.paint(c.index),
      highlightAlpha(options, c.index),
      style,
    );
  }
  if (options.shimmer !== undefined) drawShimmer(ctx, frame, options.shimmer);
}

/** Cells redrawn one by one before a full repaint of the layer is cheaper. */
const MAX_PATCHED_CELLS = 24;
/** Room around the frame for its drop shadow. */
const LAYER_PAD = 8;

/**
 * The game's mosaic, drawn once into its own canvas and blitted each frame. Only the cells
 * that change between frames (popping in, pulsing outlines) are drawn on top; a cell that
 * settles is patched into the layer. Hundreds of cells of colour maths and paths per frame
 * become one image copy, which keeps slow phones and big tablets smooth.
 */
export class MosaicLayer {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private key = '';
  private source: MosaicSource | null = null;
  private readonly laid = new Set<number>();
  private originX = 0;
  private originY = 0;
  private span = 0;

  /** Draws the mosaic into `target`, whose transform maps logical pixels by `scale`. */
  draw(
    target: CanvasRenderingContext2D,
    source: MosaicSource,
    frame: MosaicFrame,
    options: MosaicPaintOptions,
    scale: number,
  ): void {
    const geometry = cellGeometry(source, frame);
    const style = cellStyle(geometry, options);
    const key = `${frame.x},${frame.y},${frame.size},${scale},${style.colorblind},${style.showNumbers}`;
    if (key !== this.key || source !== this.source || !this.ctx) {
      this.repaint(source, frame, options, scale, geometry, style);
      this.key = key;
      this.source = source;
    } else {
      this.patch(source, frame, options, geometry, style);
    }
    if (!this.canvas) return;
    target.drawImage(this.canvas, this.originX, this.originY, this.span, this.span);

    for (const c of source.cells) {
      if (c.color === GROUND_COLOR) continue;
      const painted = options.paint(c.index);
      if (painted >= 1) continue;
      const highlight = highlightAlpha(options, c.index);
      if (highlight === null && painted <= 0) continue;
      const color = source.palette[c.color] as TileColor;
      target.save();
      const tint = placeCell(target, geometry, c);
      if (highlight !== null) {
        tesseraPath(target, style);
        highlightStroke(target, color, highlight, style);
      }
      if (painted > 0) drawPainted(target, color, tint, painted, style);
      target.restore();
    }
    if (options.shimmer !== undefined) drawShimmer(target, frame, options.shimmer);
  }

  private repaint(
    source: MosaicSource,
    frame: MosaicFrame,
    options: MosaicPaintOptions,
    scale: number,
    geometry: CellGeometry,
    style: CellStyle,
  ): void {
    if (!this.canvas) {
      if (typeof document === 'undefined') return;
      this.canvas = document.createElement('canvas');
      this.ctx = this.canvas.getContext('2d');
    }
    const ctx = this.ctx;
    if (!ctx) return;
    // Snap the layer to device pixels so the copy is one to one.
    this.originX = Math.floor((frame.x - LAYER_PAD) * scale) / scale;
    this.originY = Math.floor((frame.y - LAYER_PAD) * scale) / scale;
    const pixels = Math.ceil((frame.size + LAYER_PAD * 2 + 1) * scale);
    this.span = pixels / scale;
    this.canvas.width = pixels;
    this.canvas.height = pixels;
    ctx.setTransform(scale, 0, 0, scale, -this.originX * scale, -this.originY * scale);
    drawFrame(ctx, frame, source);
    setNumberFont(ctx, style);
    this.laid.clear();
    for (const c of source.cells) {
      const laid = options.paint(c.index) >= 1;
      if (laid) this.laid.add(c.index);
      drawCell(ctx, source, geometry, c, laid ? 1 : 0, null, style);
    }
  }

  private layerScale(): number {
    return this.canvas && this.span > 0 ? this.canvas.width / this.span : 1;
  }

  /** Brings cells that were laid (or lifted, on a restart) since the last frame up to date. */
  private patch(
    source: MosaicSource,
    frame: MosaicFrame,
    options: MosaicPaintOptions,
    geometry: CellGeometry,
    style: CellStyle,
  ): void {
    const changed: MosaicCell[] = [];
    for (const c of source.cells) {
      if (options.paint(c.index) >= 1 !== this.laid.has(c.index)) changed.push(c);
    }
    if (changed.length === 0) return;
    const ctx = this.ctx;
    if (!ctx || changed.length > MAX_PATCHED_CELLS) {
      this.repaint(source, frame, options, this.layerScale(), geometry, style);
      return;
    }
    const { cell } = geometry;
    const scale = this.layerScale();
    // Whole layer pixels, so the patch has no blended seam at its edges.
    const snap = (v: number, round: (n: number) => number): number =>
      round((v - this.originX) * scale) / scale + this.originX;
    const snapY = (v: number, round: (n: number) => number): number =>
      round((v - this.originY) * scale) / scale + this.originY;
    for (const c of changed) {
      if (this.laid.has(c.index)) this.laid.delete(c.index);
      else this.laid.add(c.index);
      // A tessera reaches a little past its square, so the patch covers its neighbours'
      // edges too and redraws them, in the original order, under the clip.
      const center = cellCenter(geometry, c);
      const half = cell * 0.62;
      const left = snap(center.x - half, Math.floor);
      const top = snapY(center.y - half, Math.floor);
      const width = snap(center.x + half, Math.ceil) - left;
      const height = snapY(center.y + half, Math.ceil) - top;
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, width, height);
      ctx.clip();
      ctx.clearRect(left, top, width, height);
      drawFrame(ctx, frame, source);
      setNumberFont(ctx, style);
      for (const n of source.cells) {
        if (Math.abs(n.x - c.x) > 1 || Math.abs(n.y - c.y) > 1) continue;
        drawCell(ctx, source, geometry, n, this.laid.has(n.index) ? 1 : 0, null, style);
      }
      ctx.restore();
    }
  }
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
  const dpr = renderScale();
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
