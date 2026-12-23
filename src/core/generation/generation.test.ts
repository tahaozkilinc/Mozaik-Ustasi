import { describe, expect, it } from 'vitest';
import { MOSAIC_STYLES, prepareLevel, REVEAL_MODES } from '../level';
import { buildRevealPlan } from '../reveal';
import { createRng } from '../rng';
import { solveLevel } from '../solver';
import { allocateTriples, generateCandidate, type LevelPlan } from './generateLevel';
import { dealSequence } from './layout';
import { generatePattern } from './patterns';
import { buildPlayableSequence } from './sequence';
import { parseMosaic } from '../level';

const basePlan: LevelPlan = {
  id: 'test',
  number: 1,
  title: 'Test',
  style: 'iznik',
  difficulty: 'normal',
  gridSize: 11,
  colors: 5,
  triples: 16,
  averageDepth: 3,
  decoyRate: 0.4,
};

describe('patterns', () => {
  it.each(MOSAIC_STYLES.filter((style) => style !== 'museum' && style !== 'silhouette'))(
    '%s yields square rows with consecutive digits',
    (style) => {
      for (const size of [9, 11, 13]) {
        const pattern = generatePattern(style, size, 5, createRng(size));
        expect(pattern.rows).toHaveLength(size);
        for (const row of pattern.rows)
          expect(row).toMatch(new RegExp(`^[.1-${pattern.colorCount}]{${size}}$`));
        for (let digit = 1; digit <= pattern.colorCount; digit++) {
          expect(pattern.rows.join('')).toContain(String(digit));
        }
      }
    },
  );
});

describe('triple allocation', () => {
  it('hits the target while giving every colour at least one triple', () => {
    const allocation = allocateTriples([40, 10, 2], 12);
    expect(allocation.reduce((a, b) => a + b, 0)).toBe(12);
    expect(Math.min(...allocation)).toBeGreaterThanOrEqual(1);
    expect(allocation[2]).toBeLessThanOrEqual(2);
  });
});

describe('playable sequences', () => {
  it('deals into stacks that the solver can clear in every mode', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const level = prepareLevel(
        generateCandidate({ ...basePlan, style: MOSAIC_STYLES[seed % 5]! }, seed),
      );
      for (const mode of REVEAL_MODES) {
        expect(solveLevel(level, { mode }).status, `seed ${seed} ${mode}`).toBe('solved');
      }
    }
  });

  it('refuses to continue from a dead basket', () => {
    const rows = generatePattern('roman', 9, 3, createRng(3)).rows;
    const cells = parseMosaic(rows, 3);
    const plan = buildRevealPlan(9, 9, cells, [1, 1, 1]);
    const closed = plan.segments[2]!.color;
    const counts = [0, 0, 0];
    counts[closed] = 3;
    const others = [0, 1, 2].filter((c) => c !== closed);
    counts[others[0]!] = 2;
    const sequence = buildPlayableSequence(
      plan,
      {
        basketCounts: counts,
        painted: [0, 0, 0],
        remaining: [0, 0, 0].map((_, c) => (c === closed ? 0 : 3 - (counts[c] ?? 0))),
        capacity: 5,
      },
      { decoyRate: 0 },
      createRng(1),
    );
    expect(sequence).toBeNull();
  });

  it('keeps stack heights exactly when dealing', () => {
    const dealt = dealSequence([0, 1, 2, 0, 1, 2, 0, 1, 2], [4, 3, 2], createRng(9));
    expect(dealt.map((s) => s.length)).toEqual([4, 3, 2]);
  });
});

describe('special tiles in generated levels', () => {
  const marked: LevelPlan = {
    ...basePlan,
    triples: 18,
    averageDepth: 5,
    marks: { gold: 3, seals: 2, sealMax: 3, cracks: 2, crackSlack: 3, mystery: 3 },
  };

  it('keeps every candidate winnable in both modes with all marks placed', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const candidate = generateCandidate(marked, seed);
      const kinds = (candidate.marks ?? []).map((m) => m.kind);
      expect(kinds.filter((k) => k === 'gold')).toHaveLength(3);
      expect(kinds.filter((k) => k === 'mystery')).toHaveLength(3);
      expect(kinds.filter((k) => k === 'crack').length).toBeGreaterThan(0);
      const prepared = prepareLevel(candidate);
      for (const mode of REVEAL_MODES) {
        expect(
          solveLevel(prepared, { mode, nodeBudget: 1_000_000 }).status,
          `${seed} ${mode}`,
        ).toBe('solved');
      }
    }
  });

  it('leaves a plan without marks exactly as before', () => {
    const plain = generateCandidate(basePlan, 7);
    expect(plain.marks).toBeUndefined();
  });
});
