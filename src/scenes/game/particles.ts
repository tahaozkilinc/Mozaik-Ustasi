import { PALETTE, withAlpha } from '../../ui/theme';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  readonly maxLife: number;
  readonly size: number;
  readonly color: string;
  rotation: number;
  readonly spin: number;
  readonly kind: 'shard' | 'spark';
}

const GRAVITY = 900;
const MAX_PARTICLES = 260;

/** Glaze shards and sparks; physics in CSS pixels per second. */
export class Particles {
  private items: Particle[] = [];

  get active(): boolean {
    return this.items.length > 0;
  }

  burst(
    x: number,
    y: number,
    colors: readonly string[],
    count: number,
    speed: number,
    size: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.4 + Math.random() * 0.8);
      this.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - speed * 0.35,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.4,
        size: size * (0.5 + Math.random() * 0.7),
        color: colors[i % colors.length] ?? PALETTE.white,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 14,
        kind: i % 3 === 0 ? 'spark' : 'shard',
      });
    }
  }

  sparkle(x: number, y: number, color: string, size: number): void {
    this.push({
      x: x + (Math.random() - 0.5) * size,
      y: y + (Math.random() - 0.5) * size,
      vx: (Math.random() - 0.5) * 30,
      vy: -20 - Math.random() * 30,
      life: 0,
      maxLife: 0.35 + Math.random() * 0.25,
      size: size * 0.25,
      color,
      rotation: 0,
      spin: 0,
      kind: 'spark',
    });
  }

  step(dt: number): void {
    for (const p of this.items) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'shard') p.vy += GRAVITY * dt;
      else p.vy *= 0.96;
      p.rotation += p.spin * dt;
    }
    this.items = this.items.filter((p) => p.life < p.maxLife);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.items) {
      const fade = 1 - p.life / p.maxLife;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      if (p.kind === 'shard') {
        ctx.fillStyle = withAlpha(p.color, Math.min(1, fade * 1.4));
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
      } else {
        ctx.fillStyle = withAlpha(PALETTE.white, fade);
        const s = p.size * (0.6 + fade * 0.6);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.28, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.28, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  clear(): void {
    this.items = [];
  }

  private push(particle: Particle): void {
    if (this.items.length >= MAX_PARTICLES) this.items.shift();
    this.items.push(particle);
  }
}
