import type { Team, Tier } from './types.js';
import { db, schema } from '../db/client.js';
import { asc, eq } from 'drizzle-orm';
import { shuffle } from './pool.js';

export interface BoardRoll { taskIds: number[]; }

export async function rollBoard(team: Team, tier: Tier, size: number): Promise<BoardRoll> {
  const ordered = await db
    .select({ taskId: schema.poolOrder.taskId, orderIdx: schema.poolOrder.orderIdx })
    .from(schema.poolOrder)
    .where(eq(schema.poolOrder.tier, tier))
    .orderBy(asc(schema.poolOrder.orderIdx));

  const statesRows = await db
    .select()
    .from(schema.teamTaskState)
    .where(eq(schema.teamTaskState.team, team));

  const excluded = new Set<number>();
  for (const r of statesRows) if (r.state === 'DISABLED' || r.state === 'SCORED') excluded.add(r.taskId);

  const need = size * size;
  const chosen: number[] = [];
  for (const row of ordered) {
    if (excluded.has(row.taskId)) continue;
    chosen.push(row.taskId);
    if (chosen.length === need) break;
  }
  if (chosen.length < need) {
    throw new Error(`pool exhausted for ${team}/${tier}: need ${need}, got ${chosen.length}`);
  }
  return { taskIds: shuffle(chosen) };
}
