import { describe, expect, it } from 'vitest';
import { DEFAULT_FLAGS, resolveFlags } from './flags';

describe('feature flags', () => {
  it('keeps orderedReveal off unless overridden', () => {
    expect(DEFAULT_FLAGS.orderedReveal).toBe(false);
    expect(resolveFlags({}).orderedReveal).toBe(false);
    expect(resolveFlags({ orderedReveal: true }).orderedReveal).toBe(true);
  });
});
