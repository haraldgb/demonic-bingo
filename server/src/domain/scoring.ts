import { db, schema } from '../db/client.js';
import { and, eq } from 'drizzle-orm';
import type { Tier, Team } from './types.js';
import { createRoundWithBoards } from './state.js';

export interface WinningLine { taskIds: number[]; kind: 'ROW' | 'COLUMN'; index: number; }

export function findWinningLine(cells: { taskId: number; state: string }[], size: number): WinningLine | null {
  const done = (i: number) => cells[i]!.state === 'COMPLETED';
  for (let r = 0; r < size; r++) {
    let ok = true;
    for (let c = 0; c < size; c++) if (!done(r * size + c)) { ok = false; break; }
    if (ok) {
      return { kind: 'ROW', index: r, taskIds: Array.from({ length: size }, (_, c) => cells[r * size + c]!.taskId) };
    }
  }
  for (let c = 0; c < size; c++) {
    let ok = true;
    for (let r = 0; r < size; r++) if (!done(r * size + c)) { ok = false; break; }
    if (ok) {
      return { kind: 'COLUMN', index: c, taskIds: Array.from({ length: size }, (_, r) => cells[r * size + c]!.taskId) };
    }
  }
  return null;
}

async function scoreTierTeamOnce(
  team: Team,
  tier: Tier,
): Promise<WinningLine | null> {
  const [cr] = await db.select().from(schema.currentRounds).where(eq(schema.currentRounds.tier, tier));
  if (!cr) return null;
  const [board] = await db.select().from(schema.boards).where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));
  if (!board) return null;

  const states = await db.select().from(schema.teamTaskState).where(eq(schema.teamTaskState.team, team));
  const stateByTask = new Map(states.map(s => [s.taskId, s.state]));
  const cellsWithState = board.cells.map(taskId => ({ taskId, state: stateByTask.get(taskId) ?? 'ACTIVE' }));

  const line = findWinningLine(cellsWithState, board.size);
  if (!line) return null;

  await db.transaction(async tx => {
    await tx.update(schema.rounds)
      .set({ winnerTeam: team, endedAt: new Date() })
      .where(eq(schema.rounds.id, cr.roundId));

    for (const team2 of ['RED', 'GREEN'] as const) {
      await tx.insert(schema.teamTaskState)
        .values(line.taskIds.map(taskId => ({ team: team2, taskId, state: 'DISABLED' as const })))
        .onConflictDoUpdate({
          target: [schema.teamTaskState.team, schema.teamTaskState.taskId],
          set: { state: 'DISABLED' },
        });
    }
  });

  await createRoundWithBoards(tier);
  return line;
}

// Loops across both teams + both tiers until no winning line is found.
// Bounded to 20 iterations; practical maximum is small since every score
// strips tasks from the pool (DISABLED).
export async function checkAndScore(_triggeredBy: Team): Promise<Array<{ tier: Tier; line: WinningLine }>> {
  const results: Array<{ tier: Tier; line: WinningLine }> = [];
  let iter = 0;
  let changed = true;
  while (changed && iter < 20) {
    changed = false;
    iter++;
    for (const tier of ['EASY', 'MEDIUM'] as const) {
      for (const team of ['RED', 'GREEN'] as const) {
        const line = await scoreTierTeamOnce(team, tier);
        if (line) {
          results.push({ tier, line });
          changed = true;
        }
      }
    }
  }
  return results;
}
