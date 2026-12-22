import type { CityId } from '../core/meta';
import type { Settings } from '../core/save';
import { skyPhase, worldSvg, type SkyPhase, type WorldOptions } from './art/world';

/** The phase to paint now: the clock, a `?sky=` override for screenshots, or always day. */
export function currentPhase(settings: Settings, now = new Date()): SkyPhase {
  const forced = new URLSearchParams(globalThis.location?.search ?? '').get('sky');
  if (forced === 'dawn' || forced === 'day' || forced === 'dusk' || forced === 'night')
    return forced;
  return settings.skyClock ? skyPhase(now) : 'day';
}

export type WorldLayout = (
  width: number,
  height: number,
) => Omit<WorldOptions, 'width' | 'height' | 'phase'>;

/**
 * Paints a city's world into `host` at its exact size, and again whenever the host is
 * resized or the hour turns to a new phase. Returns a function that stops it.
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
  let phase: SkyPhase | null = null;
  let frame = 0;
  const paint = (): void => {
    frame = 0;
    const rect = host.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    const next = currentPhase(settings());
    if (w < 2 || h < 2) return;
    if (w === width && h === height && next === phase) return;
    width = w;
    height = h;
    if (next !== phase) {
      phase = next;
      onPhase?.(next);
    }
    host.innerHTML = worldSvg(city, { width: w, height: h, phase: next, ...layout(w, h) });
  };
  const schedule = (): void => {
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
  observer?.observe(host);
  // The light changes slowly; looking once a minute is plenty.
  const timer = setInterval(schedule, 60_000);
  paint();
  if (width === 0) schedule();
  return () => {
    observer?.disconnect();
    clearInterval(timer);
    if (frame) cancelAnimationFrame(frame);
  };
}
