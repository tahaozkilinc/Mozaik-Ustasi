import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LevelDefinition } from '../src/core/level';

export const LEVEL_DIR = join(import.meta.dirname, '..', 'src', 'levels', 'data');

const q = (value: string): string => JSON.stringify(value);
const list = (values: readonly (string | number)[]): string =>
  `[${values.map((v) => (typeof v === 'string' ? q(v) : String(v))).join(', ')}]`;

/** Hand-written look: one mosaic row and one stack per line, so diffs stay readable. */
export function formatLevel(level: LevelDefinition): string {
  const { analysis: a } = level;
  const stacks = level.board.stacks
    .map(
      (s) =>
        `      { "column": ${s.column}, "row": ${s.row}, "topToBottom": ${list(s.topToBottom)} }`,
    )
    .join(',\n');
  const marks = (level.marks ?? [])
    .map(
      (m) =>
        `    { "stack": ${m.stack}, "depth": ${m.depth}, "kind": ${q(m.kind)}${m.value ? `, "value": ${m.value}` : ''} }`,
    )
    .join(',\n');
  return `{
  "id": ${q(level.id)},
  "number": ${level.number},
  "title": ${q(level.title)},
  "style": ${q(level.style)},
  "difficulty": ${q(level.difficulty)},${level.artifact ? `\n  "artifact": ${q(level.artifact)},` : ''}${level.landmark ? `\n  "landmark": ${q(level.landmark)},` : ''}
  "palette": ${list(level.palette)},
  "mosaic": [
${level.mosaic.map((row) => `    ${q(row)}`).join(',\n')}
  ],
  "board": {
    "columns": ${level.board.columns},
    "rows": ${level.board.rows},
    "stacks": [
${stacks}
    ]
  },${marks ? `\n  "marks": [\n${marks}\n  ],` : ''}
  "analysis": {
    "moves": ${a.moves},
    "peakBasket": ${a.peakBasket},
    "heuristicWinRate": { "classic": ${a.heuristicWinRate.classic}, "orderedReveal": ${a.heuristicWinRate.orderedReveal} },
    "carefulWinRate": ${a.carefulWinRate},
    "estimatedSeconds": ${a.estimatedSeconds},
    "verifiedModes": ${list(a.verifiedModes)}
  }
}
`;
}

export function levelPath(id: string): string {
  return join(LEVEL_DIR, `${id}.json`);
}

export function writeLevel(level: LevelDefinition): void {
  writeFileSync(levelPath(level.id), formatLevel(level));
}

export function readLevels(): LevelDefinition[] {
  return readdirSync(LEVEL_DIR)
    .filter((file) => /^level-\d+\.json$/.test(file))
    .map((file) => JSON.parse(readFileSync(join(LEVEL_DIR, file), 'utf8')) as LevelDefinition)
    .sort((a, b) => a.number - b.number);
}
