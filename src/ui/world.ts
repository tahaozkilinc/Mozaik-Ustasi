import type { CityId } from '../core/meta';
import type { Settings } from '../core/save';
import { skyPhase, worldSvg, type SkyPhase, type WorldOptions } from './art/world';

/** How often the sky is repainted while the clock moves the sun: about one degree. */
const SKY_STEP_MS = 4 * 60_000;
const FADE_MS = 1600;

export interface SkyMoment {
  readonly phase: SkyPhase;
  /** The moment whose sun is painted; absent paints the phase's own fixed light. */
  readonly at?: Date;
}

/** The light to paint now: the clock, a `?sky=` override for screenshots, or always day. */
export function currentSky(settings: Settings, now = new Date()): SkyMoment {
  const forced = new URLSearchParams(globalThis.location?.search ?? '').get('sky');
  if (forced === 'dawn' || forced === 'day' || forced === 'dusk' || forced === 'night') {
    return { phase: forced };
  }
  // `?at=18:20` pins the clock to an hour of today, to see a sunset at noon.
  const pinned = /^(\d{1,2}):(\d{2})$/.exec(
    new URLSearchParams(globalThis.location?.search ?? '').get('at') ?? '',
  );
  if (pinned) {
    const at = new Date(now);
    at.setHours(Number(pinned[1]), Number(pinned[2]), 0, 0);
    return { phase: skyPhase(at), at };
  }
  if (!settings.skyClock) return { phase: 'day' };
  return { phase: skyPhase(now), at: now };
}

export type WorldLayout = (
  width: number,
  height: number,
) => Omit<WorldOptions, 'width' | 'height' | 'phase' | 'at'>;

/**
 * Paints a city's world into `host` at its exact size, and again whenever the host is
 * resized or the sun has moved on. A new sky fades in over the old one. Returns a
 * function that stops it.
 */
export function mountWorld(
  host: HTMLElement,
  city: CityId,
  settings: () => Settings,
  layout: WorldLayout,
  onPhase?: (phase: SkyPhase) => void,
): () => void {
  let width = 0;
  let height = 0;
  let key = '';
  let phase: SkyPhase | null = null;
  let frame = 0;
  const reduced = (): boolean =>
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const paint = (): void => {
    frame = 0;
    // The host's own size: inside a scaled column (stage.ts) the scene is drawn in the
    // column's pixels, the same picture a phone shows.
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (w < 2 || h < 2) return;
    const sky = currentSky(settings());
    const step = sky.at ? Math.floor(sky.at.getTime() / SKY_STEP_MS) : sky.phase;
    const nextKey = `${sky.phase}:${step}`;
    const resized = w !== width || h !== height;
    if (!resized && nextKey === key) return;
    const fade = !resized && width > 0 && !reduced();
    width = w;
    height = h;
    key = nextKey;
    if (sky.phase !== phase) {
      phase = sky.phase;
      onPhase?.(sky.phase);
    }
    const svg = worldSvg(city, {
      width: w,
      height: h,
      phase: sky.phase,
      at: sky.at,
      ...layout(w, h),
    });
    if (!fade) {
      host.innerHTML = svg;
      return;
    }
    // The new light fades in over the old, then the old picture is dropped.
    const old = [...host.children];
    host.insertAdjacentHTML('beforeend', svg);
    const next = host.lastElementChild as SVGElement | null;
    if (!next) return;
    next.style.opacity = '0';
    next.style.transition = `opacity ${FADE_MS}ms ease`;
    requestAnimationFrame(() => {
      next.style.opacity = '1';
    });
    setTimeout(() => {
      for (const child of old) child.remove();
      next.style.removeProperty('transition');
    }, FADE_MS + 100);
  };
  const schedule = (): void => {
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
  observer?.observe(host);
  const timer = setInterval(schedule, 30_000);
  // Coming back to the app after a while, the sky should already be right.
  const onVisible = (): void => {
    if (!document.hidden) schedule();
  };
  document.addEventListener('visibilitychange', onVisible);
  paint();
  if (width === 0) schedule();
  return () => {
    observer?.disconnect();
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
    if (frame) cancelAnimationFrame(frame);
  };
}
