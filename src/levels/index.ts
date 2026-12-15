import type { LevelDefinition } from '../core/level';

const modules = import.meta.glob<LevelDefinition>('./data/level-*.json', {
  eager: true,
  import: 'default',
});

export const LEVELS: readonly LevelDefinition[] = Object.values(modules).sort(
  (a, b) => a.number - b.number,
);

export const LEVEL_COUNT = LEVELS.length;

export function levelByNumber(number: number): LevelDefinition | undefined {
  return LEVELS[number - 1];
}
