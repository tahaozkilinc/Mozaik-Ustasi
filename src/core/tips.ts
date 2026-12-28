import { BOOSTER_KINDS, type BoosterKind } from './boosters';
import { TILE_MARKS, type LevelDefinition, type TileMark } from './level';

/**
 * Boosters arrive one at a time over the first levels, each with a card that says what it
 * does, so a new player meets four tools in turn instead of a full bar on the first board.
 */
export const BOOSTER_UNLOCK_LEVEL: Readonly<Record<BoosterKind, number>> = {
  undo: 3,
  shuffle: 5,
  extraSlot: 8,
  masterHand: 11,
};

/** Coins each gold tile pays when its level is won. */
export const GOLD_TILE_COINS = 3;

/** `howto` is the rules card before the very first level. */
export type TipId = `mark.${TileMark}` | `booster.${BoosterKind}` | 'howto';

export const TIP_IDS: readonly TipId[] = [
  'howto',
  ...TILE_MARKS.map((mark) => `mark.${mark}` as const),
  ...BOOSTER_KINDS.map((kind) => `booster.${kind}` as const),
];

export function isTipId(value: unknown): value is TipId {
  return (TIP_IDS as readonly unknown[]).includes(value);
}

/** `level` is the campaign level being played, or the furthest one reached for a daily. */
export function boosterUnlocked(kind: BoosterKind, level: number): boolean {
  return level >= BOOSTER_UNLOCK_LEVEL[kind];
}

/**
 * The cards to show as a level opens: every special tile on the board not met before, then
 * the booster this very level unlocks. A player far past an unlock level already knows it.
 */
export function tipsFor(
  definition: LevelDefinition,
  level: number,
  seen: readonly string[],
): TipId[] {
  const tips: TipId[] = [];
  const kinds = new Set((definition.marks ?? []).map((mark) => mark.kind));
  for (const mark of TILE_MARKS) {
    if (kinds.has(mark) && !seen.includes(`mark.${mark}`)) tips.push(`mark.${mark}`);
  }
  for (const kind of BOOSTER_KINDS) {
    if (BOOSTER_UNLOCK_LEVEL[kind] === level && !seen.includes(`booster.${kind}`)) {
      tips.push(`booster.${kind}`);
    }
  }
  return tips;
}
