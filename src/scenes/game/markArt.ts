import { FONT_FAMILY, PALETTE, withAlpha } from '../../ui/theme';
import { roundRectPath } from '../../ui/art/shapes';

/**
 * Overlays for special tiles, drawn over the cached tile sprite each frame. They are a
 * few paths each, cheap enough to stay live (countdowns change, gold shimmers).
 */

const WAX = '#a8322a';
const WAX_DARK = '#6f1d18';
const WAX_LIGHT = '#d9574a';
const GOLD = '#e9b949';
const GOLD_LIGHT = '#fff1c2';

/** The tile face as TileArt paints it: the square minus the fired edge at the bottom. */
function face(cx: number, cy: number, size: number): { x: number; y: number; h: number } {
  const thickness = size * 0.1;
  return { x: cx - size / 2, y: cy - size / 2 - thickness / 2, h: size - thickness };
}

/** A gilded rim with a glint that runs round it; `time` in milliseconds. */
export function drawGoldRim(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  time: number,
  faded = false,
): void {
  // A tile shrinking into the basket gets too small for a rim.
  if (size < 6) return;
  const f = face(cx, cy, size);
  ctx.save();
  ctx.lineWidth = Math.max(2, size * (faded ? 0.06 : 0.085));
  ctx.strokeStyle = withAlpha(GOLD, faded ? 0.75 : 1);
  roundRectPath(ctx, f.x + 1, f.y + 1, size - 2, f.h - 2, size * 0.2);
  ctx.stroke();
  if (!faded) {
    // A small four-pointed glint travels along the top edge.
    const t = (time / 1600) % 1;
    const gx = f.x + size * (0.15 + 0.7 * t);
    const gy = f.y + size * 0.08;
    const r = size * 0.13 * Math.sin(Math.PI * t);
    ctx.fillStyle = withAlpha(GOLD_LIGHT, 0.95);
    ctx.beginPath();
    ctx.moveTo(gx, gy - r);
    ctx.quadraticCurveTo(gx, gy, gx + r, gy);
    ctx.quadraticCurveTo(gx, gy, gx, gy + r);
    ctx.quadraticCurveTo(gx, gy, gx - r, gy);
    ctx.quadraticCurveTo(gx, gy, gx, gy - r);
    ctx.fill();
  }
  ctx.restore();
}

/** A wax seal stamped over the tile; `left` triples still to finish, `wobble` 0..1 nudge. */
export function drawSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  left: number,
  small: boolean,
  wobble = 0,
): void {
  const f = face(cx, cy, size);
  const r = size * (small ? 0.17 : 0.3);
  const x = small ? f.x + size * 0.8 : cx;
  const y = small ? f.y + f.h * 0.72 : f.y + f.h / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(wobble * Math.PI * 6) * 0.25 * (1 - wobble));
  // Wax spreads unevenly: a lumpy outline round the stamped disc.
  ctx.fillStyle = WAX_DARK;
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const angle = (Math.PI * 2 * i) / 12;
    const lump = r * (1.08 + 0.1 * Math.sin(i * 2.7));
    const px = Math.cos(angle) * lump;
    const py = Math.sin(angle) * lump + r * 0.08;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.fill();
  const wax = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r);
  wax.addColorStop(0, WAX_LIGHT);
  wax.addColorStop(1, WAX);
  ctx.fillStyle = wax;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = withAlpha(WAX_DARK, 0.8);
  ctx.lineWidth = Math.max(1, r * 0.1);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.creamLight;
  ctx.font = `700 ${Math.round(r * 1.05)}px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(left), 0, r * 0.06);
  ctx.restore();
}

/** Hair cracks across the glaze; `seed` keeps each tile's cracks in place between frames. */
export function drawCracks(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  seed: number,
  severity: number,
): void {
  const f = face(cx, cy, size);
  const random = (n: number): number => {
    const value = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
    return value - Math.floor(value);
  };
  ctx.save();
  ctx.strokeStyle = withAlpha(PALETTE.navyDeep, 0.45 + 0.4 * severity);
  ctx.lineWidth = Math.max(1, size * (0.025 + 0.02 * severity));
  ctx.lineJoin = 'round';
  const branches = 2 + Math.round(severity * 2);
  for (let b = 0; b < branches; b++) {
    let x = f.x + size * (0.25 + 0.5 * random(b));
    let y = f.y + f.h * 0.08;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 4;
    for (let s = 1; s <= steps; s++) {
      x += size * (random(b * 7 + s) - 0.5) * 0.3;
      y += (f.h * 0.84) / steps;
      ctx.lineTo(Math.min(f.x + size * 0.92, Math.max(f.x + size * 0.08, x)), y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Taps left before a cracked tile breaks: a small cracked plaque centred on (x, y), so it
 * never reads as the round "+N" count of hidden tiles. It turns coral and pulses near zero.
 */
export function drawCountdown(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  left: number,
  time: number,
): void {
  const urgent = left <= 3;
  const r = radius * (urgent ? 1 + 0.12 * Math.sin(time / 110) : 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.08);
  roundRectPath(ctx, -r, -r, r * 2, r * 2, r * 0.45);
  ctx.fillStyle = urgent ? PALETTE.coral : PALETTE.creamLight;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.strokeStyle = PALETTE.navy;
  ctx.stroke();
  // A hair crack runs across the plaque behind the number.
  ctx.beginPath();
  ctx.moveTo(-r * 0.9, -r * 0.55);
  ctx.lineTo(-r * 0.35, -r * 0.1);
  ctx.lineTo(-r * 0.55, r * 0.25);
  ctx.lineTo(r * 0.1, r * 0.85);
  ctx.strokeStyle = withAlpha(urgent ? PALETTE.creamLight : PALETTE.navy, 0.45);
  ctx.lineWidth = Math.max(1, r * 0.1);
  ctx.stroke();
  ctx.fillStyle = urgent ? PALETTE.white : PALETTE.navy;
  ctx.font = `700 ${Math.round(r * 1.15)}px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.max(0, left)), 0, r * 0.08);
  ctx.restore();
}

/** A small downward chevron: the countdown above it belongs to a tile further down. */
export function drawBuriedMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - size, y - size * 0.3);
  ctx.lineTo(x, y + size * 0.6);
  ctx.lineTo(x + size, y - size * 0.3);
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = Math.max(2, size * 0.45);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

/** Where a tile's own countdown sits: over its upper left corner. */
export function countdownSpot(cx: number, cy: number, size: number): [number, number, number] {
  return [cx - size * 0.36, cy - size * 0.42, Math.max(10, size * 0.24)];
}

/** A question mark on a face-down mystery tile. */
export function drawMystery(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): void {
  const f = face(cx, cy, size);
  ctx.save();
  ctx.fillStyle = withAlpha(PALETTE.navy, 0.7);
  ctx.font = `700 ${Math.round(size * 0.5)}px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', cx, f.y + f.h / 2 + size * 0.03);
  ctx.restore();
}
