import { h } from '../../ui/dom';

interface Point {
  readonly x: number;
  readonly y: number;
}

interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const HAND_SVG = `<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M17 4c2.8 0 5 2.2 5 5v15.5l1.4-.4c2.3-.6 4.6.4 5.6 2.4l.4.8 1.7-.5c2.4-.7 4.9.5 5.8 2.7l.4 1 1.3-.3c2.7-.6 5.3 1.4 5.4 4.2l.4 11.1c.2 5.4-3.6 10.2-8.9 11.2l-6.4 1.2c-4.2.8-8.5-.9-11-4.4L5.2 37.6c-1.5-2.1-1-5 1.1-6.5 2-1.4 4.7-1.1 6.3.7l-.6-.7V9c0-2.8 2.2-5 5-5z" fill="#fff6e8" stroke="#1f2a44" stroke-width="2.6" stroke-linejoin="round"/></svg>`;

/**
 * The pointing hand and the basket highlight of the first lessons, laid over the canvas
 * in its own coordinates. They never take touches: the tile under the hand is tapped as
 * usual.
 */
export class CoachOverlay {
  readonly element = h('div', { className: 'coach', attrs: { 'aria-hidden': 'true' } });
  private readonly hand = h('div', {
    className: 'coach-hand hidden',
    html: HAND_SVG,
    attrs: { 'data-testid': 'coach-hand' },
  });
  private readonly ring = h('div', {
    className: 'coach-ring hidden',
    attrs: { 'data-testid': 'coach-ring' },
  });

  constructor() {
    this.element.append(this.ring, this.hand);
  }

  /** Puts the fingertip on a point, or hides the hand. */
  point(at: Point | null): void {
    this.hand.classList.toggle('hidden', at === null);
    if (!at) return;
    this.hand.style.left = `${Math.round(at.x)}px`;
    this.hand.style.top = `${Math.round(at.y)}px`;
  }

  /** Outlines a box (the basket): gold to explain, red to warn; null hides it. */
  outline(box: Box | null, warn = false): void {
    this.ring.classList.toggle('hidden', box === null);
    this.ring.classList.toggle('warn', warn);
    if (!box) return;
    const pad = 6;
    this.ring.style.left = `${Math.round(box.x - pad)}px`;
    this.ring.style.top = `${Math.round(box.y - pad)}px`;
    this.ring.style.width = `${Math.round(box.w + pad * 2)}px`;
    this.ring.style.height = `${Math.round(box.h + pad * 2)}px`;
  }

  hide(): void {
    this.point(null);
    this.outline(null);
  }
}
