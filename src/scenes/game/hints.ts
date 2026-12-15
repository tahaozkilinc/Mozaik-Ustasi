import { h } from '../../ui/dom';

/** A single coaching line over the play area; it never blocks touches. */
export class HintBanner {
  readonly element = h('div', {
    className: 'hint hidden',
    attrs: { role: 'status', 'aria-live': 'polite', 'data-testid': 'hint' },
  });
  private timer = 0;

  /** The banner hangs above this y coordinate of the play area. */
  anchor(bottom: number): void {
    this.element.style.top = `${Math.round(bottom)}px`;
  }

  show(text: string, durationMs?: number): void {
    window.clearTimeout(this.timer);
    this.element.textContent = text;
    this.element.classList.remove('hidden');
    if (durationMs !== undefined) this.timer = window.setTimeout(() => this.hide(), durationMs);
  }

  hide(): void {
    window.clearTimeout(this.timer);
    this.element.classList.add('hidden');
  }

  destroy(): void {
    window.clearTimeout(this.timer);
  }
}
