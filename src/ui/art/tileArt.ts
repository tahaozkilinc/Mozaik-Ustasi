import type { TileColor } from '../../core/colors';
import { PALETTE, tileShades, withAlpha } from '../theme';
import { roundRectPath } from './shapes';
import { paintMotif } from './motifs';
import { drawSymbol } from './symbols';

/** 'veiled' is a tile lying face down: its colour is not shown. */
export type TileVariant = 'top' | 'faded' | 'veiled';

const MARGIN_RATIO = 0.14;
const THICKNESS_RATIO = 0.1;
const CORNER_RATIO = 0.2;

export interface TileTransform {
  readonly scaleX?: number;
  readonly scaleY?: number;
  readonly rotation?: number;
  readonly alpha?: number;
}

/**
 * Draws glazed cini tiles. Each (colour, size, variant) is painted once into an
 * offscreen canvas at device resolution and then stamped, which keeps frames cheap.
 */
export class TileArt {
  private readonly cache = new Map<string, HTMLCanvasElement>();
  private dpr = 1;
  colorblind = false;

  setPixelRatio(dpr: number): void {
    if (dpr === this.dpr) return;
    this.dpr = dpr;
    this.cache.clear();
  }

  setColorblind(enabled: boolean): void {
    if (enabled === this.colorblind) return;
    this.colorblind = enabled;
    this.cache.clear();
  }

  /** Total footprint height relative to tile size, including the fired edge. */
  static footprint(size: number): number {
    return size * (1 + THICKNESS_RATIO);
  }

  draw(
    ctx: CanvasRenderingContext2D,
    color: TileColor,
    cx: number,
    cy: number,
    size: number,
    variant: TileVariant = 'top',
    transform: TileTransform = {},
  ): void {
    const sprite = this.sprite(color, Math.max(4, Math.round(size)), variant);
    const width = sprite.width / this.dpr;
    const height = sprite.height / this.dpr;
    const { scaleX = 1, scaleY = 1, rotation = 0, alpha = 1 } = transform;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(cx, cy);
    if (rotation) ctx.rotate(rotation);
    ctx.scale(scaleX, scaleY);
    ctx.drawImage(sprite, -width / 2, -height / 2, width, height);
    ctx.restore();
  }

  private sprite(color: TileColor, size: number, variant: TileVariant): HTMLCanvasElement {
    const key = `${color}:${size}:${variant}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const margin = Math.ceil(size * MARGIN_RATIO);
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((size + margin * 2) * this.dpr);
    canvas.height = Math.ceil((size + margin * 2) * this.dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(this.dpr, this.dpr);
      this.paint(ctx, color, size, margin, variant);
    }
    this.cache.set(key, canvas);
    return canvas;
  }

  private paint(
    ctx: CanvasRenderingContext2D,
    color: TileColor,
    size: number,
    margin: number,
    variant: TileVariant,
  ): void {
    if (variant === 'veiled') {
      this.paintVeiled(ctx, size, margin);
      return;
    }
    const shades = tileShades(color);
    const faded = variant === 'faded';
    const thickness = size * THICKNESS_RATIO;
    const radius = size * CORNER_RATIO;
    const x = margin;
    const y = margin - thickness / 2;
    const faceHeight = size - thickness;

    // Soft contact shadow on the table.
    ctx.fillStyle = withAlpha(PALETTE.navyDeep, faded ? 0.08 : 0.16);
    roundRectPath(ctx, x + size * 0.04, y + thickness + size * 0.06, size, faceHeight, radius);
    ctx.fill();

    // Fired clay edge.
    ctx.fillStyle = faded ? shades.fadedEdge : shades.edge;
    roundRectPath(ctx, x, y + thickness, size, faceHeight, radius);
    ctx.fill();

    // Glazed face.
    const face = ctx.createLinearGradient(0, y, 0, y + faceHeight);
    if (faded) {
      face.addColorStop(0, shades.faded);
      face.addColorStop(1, shades.faded);
    } else {
      face.addColorStop(0, shades.light);
      face.addColorStop(0.45, shades.base);
      face.addColorStop(1, shades.base);
    }
    ctx.fillStyle = face;
    roundRectPath(ctx, x, y, size, faceHeight, radius);
    ctx.fill();
    ctx.lineWidth = Math.max(1, size * 0.03);
    ctx.strokeStyle = faded ? shades.fadedEdge : shades.edge;
    ctx.stroke();

    // Painted inner rule, the hand-made border of a cini tile.
    const inset = size * 0.11;
    roundRectPath(
      ctx,
      x + inset,
      y + inset,
      size - inset * 2,
      faceHeight - inset * 2,
      radius * 0.6,
    );
    ctx.lineWidth = Math.max(1, size * 0.028);
    ctx.strokeStyle = withAlpha(PALETTE.white, faded ? 0.35 : 0.42);
    ctx.stroke();

    const cx = x + size / 2;
    const cy = y + faceHeight / 2;
    if (this.colorblind) {
      drawSymbol(ctx, color, cx, cy, size * 0.2, faded ? shades.fadedEdge : PALETTE.white);
    } else {
      paintMotif(ctx, color, cx, cy, size * 0.2, faded ? 0.32 : 0.62);
    }

    if (!faded) {
      ctx.save();
      ctx.translate(x + size * 0.3, y + faceHeight * 0.24);
      ctx.rotate(-0.5);
      ctx.fillStyle = withAlpha(PALETTE.white, 0.38);
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.16, size * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /** The unglazed back of a tile: plain fired clay with the potter's star pressed in. */
  private paintVeiled(ctx: CanvasRenderingContext2D, size: number, margin: number): void {
    const thickness = size * THICKNESS_RATIO;
    const radius = size * CORNER_RATIO;
    const x = margin;
    const y = margin - thickness / 2;
    const faceHeight = size - thickness;
    ctx.fillStyle = withAlpha(PALETTE.navyDeep, 0.08);
    roundRectPath(ctx, x + size * 0.04, y + thickness + size * 0.06, size, faceHeight, radius);
    ctx.fill();
    ctx.fillStyle = PALETTE.sandDark;
    roundRectPath(ctx, x, y + thickness, size, faceHeight, radius);
    ctx.fill();
    ctx.fillStyle = PALETTE.sand;
    roundRectPath(ctx, x, y, size, faceHeight, radius);
    ctx.fill();
    ctx.lineWidth = Math.max(1, size * 0.03);
    ctx.strokeStyle = PALETTE.sandDark;
    ctx.stroke();
    const cx = x + size / 2;
    const cy = y + faceHeight / 2;
    const r = size * 0.16;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const radiusAt = i % 2 === 0 ? r : r * 0.55;
      const angle = (Math.PI / 8) * i - Math.PI / 2;
      const px = cx + radiusAt * Math.cos(angle);
      const py = cy + radiusAt * Math.sin(angle);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = withAlpha(PALETTE.sandDark, 0.7);
    ctx.lineWidth = Math.max(1, size * 0.025);
    ctx.stroke();
  }
}
