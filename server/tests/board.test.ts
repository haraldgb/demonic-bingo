import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock db/client so module-level env.ts / Zod parse doesn't fire when DB is absent.
// The mock is replaced with real imports inside the skipped suite when DB is available.
vi.mock('../src/db/client.js', () => ({ db: undefined, schema: undefined }));

import { db, schema } from '../src/db/client.js';
import { rollBoard } from '../src/domain/board.js';
import { sql } from 'drizzle-orm';

describe.skip('rollBoard (integration, requires DB)', () => {
  beforeEach(async () => {
    await db.execute(sql`TRUNCATE team_task_state, pool_order RESTART IDENTITY`);
    await db.execute(sql`DELETE FROM tasks WHERE id BETWEEN 9000 AND 9099`);
    const rows = Array.from({ length: 30 }, (_, i) => ({
      id: 9000 + i,
      name: `T${i}`,
      description: '',
      tier: 'EASY' as const,
      area: 'GENERAL',
      skill: null,
      banned: false,
      enabledArea: true,
    }));
    await db.insert(schema.tasks).values(rows);
    await db.insert(schema.poolOrder).values(
      rows.map((r, i) => ({ tier: 'EASY' as const, taskId: r.id, orderIdx: i })),
    );
  });

  it('picks the first size*size non-disabled', async () => {
    const { taskIds } = await rollBoard('RED', 'EASY', 5);
    expect(taskIds).toEqual(Array.from({ length: 25 }, (_, i) => 9000 + i));
  });

  it('skips disabled tasks', async () => {
    await db.insert(schema.teamTaskState).values([
      { team: 'RED', taskId: 9000, state: 'DISABLED' },
      { team: 'RED', taskId: 9001, state: 'DISABLED' },
    ]);
    const { taskIds } = await rollBoard('RED', 'EASY', 5);
    expect(taskIds.slice(0, 3)).toEqual([9002, 9003, 9004]);
  });
});
