import { h } from './dom';

export interface DialogHandle<T> {
  readonly close: (result: T) => void;
}

/**
 * One modal at a time on top of the current screen. `open` resolves with whatever the
 * content passes to close(), or with the dismiss value when the scrim is tapped.
 */
export class DialogHost {
  private current: { scrim: HTMLElement; dismiss: () => void } | null = null;

  constructor(private readonly root: HTMLElement) {}

  get isOpen(): boolean {
    return this.current !== null;
  }

  open<T>(
    build: (handle: DialogHandle<T>) => HTMLElement,
    options: { dismissValue?: T; testId?: string } = {},
  ): Promise<T> {
    this.closeImmediately();
    return new Promise<T>((resolve) => {
      let settled = false;
      const scrim = h('div', {
        className: 'scrim',
        attrs: { role: 'dialog', 'aria-modal': 'true' },
      });
      const finish = (result: T): void => {
        if (settled) return;
        settled = true;
        scrim.classList.add('closing');
        window.setTimeout(() => scrim.remove(), 160);
        if (this.current?.scrim === scrim) this.current = null;
        resolve(result);
      };
      const panel = h('div', {
        className: 'dialog panel',
        attrs: { 'data-testid': options.testId },
      });
      panel.append(build({ close: finish }));
      scrim.append(panel);
      if (options.dismissValue !== undefined) {
        const dismissValue = options.dismissValue;
        scrim.addEventListener('click', (event) => {
          if (event.target === scrim) finish(dismissValue);
        });
      }
      this.root.append(scrim);
      this.current = {
        scrim,
        dismiss: () => {
          if (options.dismissValue !== undefined) finish(options.dismissValue);
          else scrim.remove();
        },
      };
    });
  }

  closeImmediately(): void {
    this.current?.dismiss();
    this.current = null;
  }
}

export function toast(root: HTMLElement, message: string): void {
  root.querySelectorAll('.toast').forEach((node) => node.remove());
  const element = h('div', { className: 'toast', text: message, attrs: { role: 'status' } });
  root.append(element);
  window.setTimeout(() => element.remove(), 2300);
}
