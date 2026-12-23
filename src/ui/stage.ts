/**
 * The game is laid out for a portrait phone. A phone shows it at its own size. Any wider
 * window (a tablet in either orientation, an unfolded foldable, a split-screen or desktop
 * window) shows the same phone-shaped column scaled up, or down for short windows, to fill
 * the window's height, with the city's landscape around it. Every screen therefore looks
 * the same on every device, only larger or smaller.
 */

/** Windows narrower than this are phones: the app uses their own width, as before. */
export const PHONE_MAX_WIDTH = 470;
/**
 * A phone window shorter than this (a phone sharing its screen with another app) gets the
 * scaled column too, rather than a squashed layout.
 */
export const PHONE_MIN_HEIGHT = 560;
/** The column's width in CSS pixels, the widest phone's. */
export const STAGE_WIDTH = 430;
/** The column's height before it is scaled: roughly a 16:9 phone at that width. */
export const STAGE_HEIGHT = 720;
/**
 * On an upright window the column also takes the spare width, up to this, so a portrait
 * tablet is filled edge to edge instead of showing thin strips of landscape at its sides.
 */
export const STAGE_MAX_WIDTH = 600;
/** Windows at least this much wider than tall, relative to height, count as upright. */
const UPRIGHT_RATIO = 0.9;
/** A very short window shrinks the column no further than this. */
const MIN_SCALE = 0.6;

export interface Stage {
  /** How much the column is scaled; 1 on a phone. */
  readonly scale: number;
  /** The column's own width and height in CSS pixels, before scaling. */
  readonly width: number;
  readonly height: number;
  /** Where the scaled column's top-left corner sits in the window. */
  readonly left: number;
  readonly top: number;
  /** False on a phone, where the column is simply the window. */
  readonly staged: boolean;
}

export function computeStage(windowWidth: number, windowHeight: number): Stage {
  if ((windowWidth < PHONE_MAX_WIDTH && windowHeight >= PHONE_MIN_HEIGHT) || windowHeight <= 0) {
    const width = Math.min(windowWidth, STAGE_WIDTH);
    return {
      scale: 1,
      width,
      height: windowHeight,
      left: (windowWidth - width) / 2,
      top: 0,
      staged: false,
    };
  }
  const fit = Math.min(windowWidth / STAGE_WIDTH, windowHeight / STAGE_HEIGHT);
  // Rounded so text and canvases land on whole pixels as often as possible.
  const scale = Math.max(MIN_SCALE, Math.round(fit * 1000) / 1000);
  const upright = windowWidth <= windowHeight * UPRIGHT_RATIO;
  const width = upright
    ? Math.max(STAGE_WIDTH, Math.min(STAGE_MAX_WIDTH, Math.floor(windowWidth / scale)))
    : STAGE_WIDTH;
  // The column always fills the window's height; a tall narrow window makes it taller.
  const height = Math.floor(windowHeight / scale);
  return {
    scale,
    width,
    height,
    left: Math.round((windowWidth - width * scale) / 2),
    top: Math.round((windowHeight - height * scale) / 2),
    staged: true,
  };
}

/** Fired on window when the column's size or scale changes. */
export const STAGE_EVENT = 'mozaik:stage';

let current: Stage = { scale: 1, width: 0, height: 0, left: 0, top: 0, staged: false };

/** How much the app column is scaled on screen right now. */
export function stageScale(): number {
  return current.scale;
}

/**
 * Canvas pixels per CSS pixel inside the column: the screen's density times the column's
 * scale, so a scaled-up board stays sharp. Capped at a 3x phone's density: past that the eye
 * gains nothing, while a big tablet would otherwise paint twice a phone's pixels each frame.
 */
export function renderScale(max = 3): number {
  return Math.min((globalThis.devicePixelRatio || 1) * current.scale, max);
}

/** Lays the app column out for the window now and whenever the window changes shape. */
export function installStage(root: HTMLElement, onChange?: (stage: Stage) => void): () => void {
  const apply = (): void => {
    const next = computeStage(window.innerWidth, window.innerHeight);
    const changed =
      next.scale !== current.scale ||
      next.width !== current.width ||
      next.height !== current.height ||
      next.left !== current.left ||
      next.top !== current.top ||
      next.staged !== current.staged;
    current = next;
    if (!changed) return;
    const style = document.documentElement.style;
    style.setProperty('--stage-scale', String(next.scale));
    root.classList.toggle('staged', next.staged);
    if (next.staged) {
      root.style.setProperty('--stage-width', `${next.width}px`);
      root.style.setProperty('--stage-height', `${next.height}px`);
      root.style.setProperty('--stage-left', `${next.left}px`);
      root.style.setProperty('--stage-top', `${next.top}px`);
    }
    onChange?.(next);
    window.dispatchEvent(new Event(STAGE_EVENT));
  };
  apply();
  window.addEventListener('resize', apply);
  window.visualViewport?.addEventListener('resize', apply);
  return () => {
    window.removeEventListener('resize', apply);
    window.visualViewport?.removeEventListener('resize', apply);
  };
}
