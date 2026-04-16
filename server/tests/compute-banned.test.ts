import { describe, it, expect } from 'vitest';
import { computeBannedIds } from '../src/seed/compute-banned.js';

const mk = (id: number, name: string, tier = 'EASY' as const) => ({
  id, name, description: '', tier, area: 'GLOBAL', skill: null,
});

describe('computeBannedIds', () => {
  it('keeps smallest reach level per skill+tier', () => {
    const tasks = [
      mk(1, 'Reach level 20 in Fishing'),
      mk(2, 'Reach level 30 in Fishing'),
      mk(3, 'Reach level 40 in Fishing'),
    ];
    const banned = computeBannedIds(tasks as any);
    expect(banned.has(1)).toBe(false);
    expect(banned.has(2)).toBe(true);
    expect(banned.has(3)).toBe(true);
  });

  it('keeps smallest N times per prefix+tier', () => {
    const tasks = [
      mk(1, 'Open a chest 5 times'),
      mk(2, 'Open a chest 25 times'),
    ];
    expect(computeBannedIds(tasks as any).has(2)).toBe(true);
  });

  it('bans by manual substring', () => {
    const tasks = [mk(1, 'Complete the Introduction to Leagues')];
    expect(computeBannedIds(tasks as any).has(1)).toBe(true);
  });

  it('does not cross tiers for supersede', () => {
    const tasks = [
      mk(1, 'Reach level 20 in Fishing', 'EASY'),
      mk(2, 'Reach level 30 in Fishing', 'MEDIUM' as any),
    ];
    const banned = computeBannedIds(tasks as any);
    expect(banned.has(2)).toBe(false);
  });
});
