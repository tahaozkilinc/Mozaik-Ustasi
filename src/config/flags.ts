import type { FlagOverrides } from '../core/save';

export interface FeatureFlags {
  /** Mosaic segments open centre-out and only the next two colours can be painted. */
  readonly orderedReveal: boolean;
}

export const DEFAULT_FLAGS: FeatureFlags = {
  orderedReveal: false,
};

export function resolveFlags(overrides: FlagOverrides): FeatureFlags {
  return {
    orderedReveal: overrides.orderedReveal ?? DEFAULT_FLAGS.orderedReveal,
  };
}
