import type { TileColor } from '../../core/colors';
import { PALETTE, withAlpha } from '../theme';

/*
 * The glaze motif painted on each tile. Every colour carries its own Iznik motif, so
 * tiles are told apart by shape as well as colour even with colour-blind mode off:
 * tulip, carnation, rosette, cintemani, saz leaf and the eight-pointed star.
 */

type Painter = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => void;

const tulip: Painter = (ctx, x, y, r) => {
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.95);
  ctx.quadraticCurveTo(x - r * 0.95, y + r * 0.5, x - r * 0.72, y - r * 0.55);
  ctx.quadraticCurveTo(x - r * 0.4, y - r * 0.15, x - r * 0.28, y - r * 0.35);
  ctx.lineTo(x, y - r * 0.95);
  ctx.lineTo(x + r * 0.28, y - r * 0.35);
  ctx.quadraticCurveTo(x + r * 0.4, y - r * 0.15, x + r * 0.72, y - r * 0.55);
  ctx.quadraticCurveTo(x + r * 0.95, y + r * 0.5, x, y + r * 0.95);
  ctx.fill();
};

const carnation: Painter = (ctx, x, y, r) => {
  // A fan of petals on a small cup.
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i - 2) * 0.48;
    ctx.beginPath();
    ctx.ellipse(
      x + Math.cos(angle) * r * 0.5,
      y + r * 0.05 + Math.sin(angle) * r * 0.5,
      r * 0.42,
      r * 0.2,
      angle,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(x - r * 0.34, y + r * 0.2);
  ctx.lineTo(x + r * 0.34, y + r * 0.2);
  ctx.lineTo(x + r * 0.16, y + r * 0.9);
  ctx.lineTo(x - r * 0.16, y + r * 0.9);
  ctx.closePath();
  ctx.fill();
};

const rosette: Painter = (ctx, x, y, r) => {
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI / 4) * i;
    ctx.beginPath();
    ctx.arc(
      x + Math.cos(angle) * r * 0.58,
      y + Math.sin(angle) * r * 0.58,
      r * 0.3,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
};

const cintemani: Painter = (ctx, x, y, r) => {
  for (const [dx, dy] of [
    [0, -0.5],
    [-0.42, 0.18],
    [0.42, 0.18],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x + dx * r, y + dy * r, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(x - r * 0.85, y + r * 0.78);
  ctx.quadraticCurveTo(x - r * 0.42, y + r * 0.5, x, y + r * 0.78);
  ctx.quadraticCurveTo(x + r * 0.42, y + r * 1.06, x + r * 0.85, y + r * 0.78);
  ctx.stroke();
};

const sazLeaf: Painter = (ctx, x, y, r) => {
  ctx.beginPath();
  ctx.moveTo(x - r * 0.8, y + r * 0.8);
  ctx.quadraticCurveTo(x - r * 0.75, y - r * 0.55, x + r * 0.85, y - r * 0.85);
  ctx.quadraticCurveTo(x + r * 0.55, y + r * 0.6, x - r * 0.8, y + r * 0.8);
  ctx.fill();
};

const star: Painter = (ctx, x, y, r) => {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const radius = i % 2 === 0 ? r : r * 0.55;
    const angle = (Math.PI / 8) * i - Math.PI / 2;
    const px = x + radius * Math.cos(angle);
    const py = y + radius * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
};

const MOTIF: Readonly<Record<TileColor, Painter>> = {
  cobalt: tulip,
  turquoise: carnation,
  coral: rosette,
  aubergine: cintemani,
  green: sazLeaf,
  saffron: star,
};

/** Paints a colour's motif in white glaze, centred on (x, y) within radius r. */
export function paintMotif(
  ctx: CanvasRenderingContext2D,
  color: TileColor,
  x: number,
  y: number,
  r: number,
  alpha: number,
): void {
  ctx.save();
  ctx.fillStyle = withAlpha(PALETTE.white, alpha);
  ctx.strokeStyle = withAlpha(PALETTE.white, alpha);
  ctx.lineWidth = Math.max(1, r * 0.2);
  ctx.lineCap = 'round';
  MOTIF[color](ctx, x, y, r);
  ctx.restore();
}
