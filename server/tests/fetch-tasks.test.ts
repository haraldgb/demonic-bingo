import { describe, it, expect } from 'vitest';
import { fetchMergedTasks } from '../src/seed/fetch-tasks.js';

describe('fetchMergedTasks', () => {
  it('pulls both sources and merges by id', async () => {
    const tasks = await fetchMergedTasks();
    expect(tasks.length).toBeGreaterThan(100);
    expect(tasks.some(t => t.tier === 'EASY')).toBe(true);
    expect(tasks.some(t => t.tier === 'MEDIUM')).toBe(true);
    expect(tasks.every(t => typeof t.id === 'number')).toBe(true);
    // At least some tasks should have real names (not "Task N")
    expect(tasks.some(t => t.name && !t.name.startsWith('Task '))).toBe(true);
    // varbitId: neither task-json-store nor the wiki provides varbit IDs for LEAGUE_6;
    // the field is always null. Asserting skill instead — JSON does carry skill data.
    expect(tasks.some(t => t.skill !== null)).toBe(true);
  }, 30000);
});
