import type { TileColor } from '../../core/colors';

/** Colour-blind mode: every colour also gets its own shape. */
export function drawSymbol(
  ctx: CanvasRenderingContext2D,
  color: TileColor,
  x: number,
  y: number,
  r: number,
  fill: string,
): void {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;
  ctx.lineWidth = Math.max(1.2, r * 0.32);
  ctx.lineCap = 'round';
  ctx.beginPath();
  switch (color) {
    case 'cobalt':
      ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'turquoise':
      ctx.moveTo(x, y - r * 0.85);
      ctx.lineTo(x + r * 0.8, y + r * 0.6);
      ctx.lineTo(x - r * 0.8, y + r * 0.6);
      ctx.closePath();
      ctx.fill();
      break;
    case 'coral':
      ctx.moveTo(x, y - r * 0.9);
      ctx.lineTo(x + r * 0.75, y);
      ctx.lineTo(x, y + r * 0.9);
      ctx.lineTo(x - r * 0.75, y);
      ctx.closePath();
      ctx.fill();
      break;
    case 'aubergine':
      ctx.moveTo(x - r * 0.8, y);
      ctx.lineTo(x + r * 0.8, y);
      ctx.moveTo(x, y - r * 0.8);
      ctx.lineTo(x, y + r * 0.8);
      ctx.stroke();
      break;
    case 'green':
      for (let i = 0; i < 12; i++) {
        const radius = i % 2 === 0 ? r * 0.9 : r * 0.42;
        const angle = (Math.PI / 6) * i - Math.PI / 2;
        const px = x + radius * Math.cos(angle);
        const py = y + radius * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case 'saffron':
      ctx.moveTo(x - r * 0.75, y - r * 0.38);
      ctx.lineTo(x + r * 0.75, y - r * 0.38);
      ctx.moveTo(x - r * 0.75, y + r * 0.38);
      ctx.lineTo(x + r * 0.75, y + r * 0.38);
      ctx.stroke();
      break;
  }
  ctx.restore();
}
