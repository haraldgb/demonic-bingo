import { describe, it, expect, vi } from 'vitest';

// Mock db/client so module-level env.ts / Zod parse doesn't fire when DB is absent.
vi.mock('../src/db/client.js', () => ({ db: undefined, schema: undefined }));

import { findWinningLine } from '../src/domain/scoring.js';

const mk = (states: string[][]) => states.flat().map((s, i) => ({ taskId: i + 1, state: s }));
const A = 'ACTIVE', C = 'COMPLETED';

describe('findWinningLine', () => {
  it('detects a full row', () => {
    const cells = mk([
      [C,C,C,C,C],
      [A,A,A,A,A],
      [A,A,A,A,A],
      [A,A,A,A,A],
      [A,A,A,A,A],
    ]);
    const line = findWinningLine(cells, 5);
    expect(line?.kind).toBe('ROW');
    expect(line?.index).toBe(0);
    expect(line?.taskIds).toEqual([1, 2, 3, 4, 5]);
  });

  it('detects a full column', () => {
    const cells = mk([
      [A,C,A,A,A],
      [A,C,A,A,A],
      [A,C,A,A,A],
      [A,C,A,A,A],
      [A,C,A,A,A],
    ]);
    const line = findWinningLine(cells, 5);
    expect(line?.kind).toBe('COLUMN');
    expect(line?.index).toBe(1);
    expect(line?.taskIds).toEqual([2, 7, 12, 17, 22]);
  });

  it('returns null when nothing full', () => {
    expect(findWinningLine(mk([[C,C,A],[C,A,C],[A,C,C]]), 3)).toBeNull();
  });

  it('detects on 4x4 medium board', () => {
    const cells = mk([
      [A,A,A,A],
      [C,C,C,C],
      [A,A,A,A],
      [A,A,A,A],
    ]);
    const line = findWinningLine(cells, 4);
    expect(line?.kind).toBe('ROW');
    expect(line?.index).toBe(1);
    expect(line?.taskIds).toEqual([5, 6, 7, 8]);
  });
});
