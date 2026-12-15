import type { Page } from 'playwright';

export interface LayoutProblem {
  readonly kind: 'page-overflow' | 'clipped-text' | 'offscreen';
  readonly detail: string;
}

/** Horizontal page overflow, text cut by its own box, and interactive elements off screen. */
export async function findLayoutProblems(page: Page): Promise<LayoutProblem[]> {
  return page.evaluate(() => {
    const problems: { kind: 'page-overflow' | 'clipped-text' | 'offscreen'; detail: string }[] = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > window.innerWidth + 1) {
      problems.push({
        kind: 'page-overflow',
        detail: `scrollWidth ${doc.scrollWidth} > ${window.innerWidth}`,
      });
    }
    const describe = (el: Element): string =>
      `${el.tagName.toLowerCase()}${el.getAttribute('data-testid') ? `[${el.getAttribute('data-testid')}]` : ''} "${(el.textContent ?? '').trim().slice(0, 40)}"`;
    for (const el of document.querySelectorAll<HTMLElement>('#app *')) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || el.closest('svg')) continue;
      const hasOwnText = [...el.childNodes].some(
        (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
      );
      const scrolls = style.overflowY === 'auto' || style.overflowY === 'scroll';
      if (hasOwnText && !scrolls) {
        // Tall script fonts poke past a tight line box without being cut, so vertical
        // overflow only counts where the box actually clips.
        const clipsY = style.overflowY === 'hidden' || style.overflowY === 'clip';
        const clamped = style.webkitLineClamp !== 'none' && style.webkitLineClamp !== '';
        const wide = el.scrollWidth > el.clientWidth + 1 && style.textOverflow !== 'ellipsis';
        const tall = clipsY && !clamped && el.scrollHeight > el.clientHeight + 2;
        if ((wide || tall) && el.clientWidth > 0) {
          problems.push({
            kind: 'clipped-text',
            detail: `${describe(el)} ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}`,
          });
        }
      }
      if (el.matches('button, select, [role="switch"]') && !el.closest('.screen-body')) {
        const rect = el.getBoundingClientRect();
        if (
          rect.width > 0 &&
          (rect.left < -1 ||
            rect.right > window.innerWidth + 1 ||
            rect.top < -1 ||
            rect.bottom > window.innerHeight + 1)
        ) {
          problems.push({
            kind: 'offscreen',
            detail: `${describe(el)} at ${Math.round(rect.left)},${Math.round(rect.top)}-${Math.round(rect.right)},${Math.round(rect.bottom)}`,
          });
        }
      }
    }
    return problems;
  });
}
