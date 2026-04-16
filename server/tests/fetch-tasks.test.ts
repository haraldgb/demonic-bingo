import { describe, it, expect } from 'vitest';
import { fetchMergedTasks } from '../src/seed/fetch-tasks.js';

describe('fetchMergedTasks', () => {
  it('pulls both sources, joins wiki id ↔ raw sortId, returns full catalog', async () => {
    const tasks = await fetchMergedTasks();
    expect(tasks.length).toBeGreaterThan(1000);

    // Tiers present
    expect(tasks.some(t => t.tier === 'EASY')).toBe(true);
    expect(tasks.some(t => t.tier === 'MEDIUM')).toBe(true);

    // id range matches sortId space (0..1591)
    expect(tasks.every(t => Number.isInteger(t.id) && t.id >= 0 && t.id < 2000)).toBe(true);

    // Unique ids
    expect(new Set(tasks.map(t => t.id)).size).toBe(tasks.length);

    // Real names present (not just fallback "Task N")
    expect(tasks.some(t => !t.name.startsWith('Task '))).toBe(true);

    // Skill populated for at least some tasks
    expect(tasks.some(t => t.skill !== null)).toBe(true);

    // Expected regions present
    const regions = new Set(tasks.map(t => t.area));
    expect(regions.has('GENERAL')).toBe(true);
    expect(regions.has('VARLAMORE')).toBe(true);
    expect(regions.has('MORYTANIA')).toBe(true);
  }, 30000);
});
