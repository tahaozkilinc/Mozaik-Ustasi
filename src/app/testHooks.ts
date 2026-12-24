import type { GameState } from '../core/game';
import type { QueuedEvent } from '../services/analytics/AnalyticsService';
import type { CityId } from '../core/meta';
import type { SaveData } from '../core/save';
import type { Route } from './routes';

/** What an automated player needs from a running level; read-only by design. */
export interface GameProbe {
  readonly levelId: string;
  readonly state: () => GameState;
  /** Viewport coordinates of a stack's top tile, or null when the stack is empty. */
  readonly tapPoint: (stack: number) => { x: number; y: number } | null;
  readonly settled: () => boolean;
  /** The running combo: triples in a row, each within the hourglass of the last. */
  readonly combo: () => number;
}

export interface TestHooks {
  readonly route: () => Route | null;
  readonly save: () => SaveData;
  readonly analytics: () => readonly QueuedEvent[];
  readonly game: () => GameProbe | null;
  /** City whose theme is playing, or null while silent. */
  readonly music: () => CityId | null;
}

declare global {
  interface Window {
    __mozaikTest?: TestHooks;
  }
}

const TEST_HOOKS_KEY = 'mozaik.testHooks';
let activeProbe: GameProbe | null = null;

export function registerGameProbe(probe: GameProbe | null): void {
  activeProbe = probe;
}

interface HookSource {
  readonly route: Route | null;
  readonly save: SaveData;
  readonly services: {
    readonly analytics: { pending(): readonly QueuedEvent[] };
    readonly music: { readonly playing: CityId | null };
  };
}

/** Exposed in dev builds, or in the web build when the E2E runner sets a storage flag; never in the phone build. */
export function installTestHooks(app: HookSource): void {
  if (__NATIVE__) return;
  let enabled = import.meta.env.DEV;
  try {
    enabled ||= localStorage.getItem(TEST_HOOKS_KEY) === '1';
  } catch {
    // Storage can be blocked entirely; hooks then stay off.
  }
  if (!enabled) return;
  window.__mozaikTest = {
    route: () => app.route,
    save: () => app.save,
    analytics: () => app.services.analytics.pending(),
    game: () => activeProbe,
    music: () => app.services.music.playing,
  };
}
