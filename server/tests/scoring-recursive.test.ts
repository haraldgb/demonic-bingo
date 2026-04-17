import { describe, it, expect, vi } from 'vitest';

// Mock db/client so module-level env.ts / Zod parse doesn't fire when DB is absent.
vi.mock('../src/db/client.js', () => ({ db: undefined, schema: undefined }));

import { findWinningLine } from '../src/domain/scoring.js';

const A = 'ACTIVE', C = 'COMPLETED';
const mk = (states: string[][]) => states.flat().map((s, i) => ({ taskId: i + 1, state: s }));

// These are regression checks for the pre-completed-board case: after a round
// ends and a fresh board lands on already-COMPLETED tasks, findWinningLine must
// still report the line so the loop in checkAndScore can score it.
describe('findWinningLine on a "fresh" board of pre-completed cells', () => {
  it('reports the full row when every cell is already COMPLETED', () => {
    const cells = mk([
      [C,C,C,C,C],
      [A,A,A,A,A],
      [A,A,A,A,A],
      [A,A,A,A,A],
      [A,A,A,A,A],
    ]);
    expect(findWinningLine(cells, 5)?.kind).toBe('ROW');
  });

  it('reports a full column on a 4x4 board', () => {
    const cells = mk([
      [A,A,C,A],
      [A,A,C,A],
      [A,A,C,A],
      [A,A,C,A],
    ]);
    const line = findWinningLine(cells, 4);
    expect(line?.kind).toBe('COLUMN');
    expect(line?.index).toBe(2);
  });
});
