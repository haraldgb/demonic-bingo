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

export async function checkAndScore(team: Team): Promise<Array<{ tier: Tier; line: WinningLine }>> {
  const results: Array<{ tier: Tier; line: WinningLine }> = [];

  for (const tier of ['EASY', 'MEDIUM'] as const) {
    const [cr] = await db.select().from(schema.currentRounds).where(eq(schema.currentRounds.tier, tier));
    if (!cr) continue;
    const [board] = await db.select().from(schema.boards).where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));
    if (!board) continue;

    const states = await db.select().from(schema.teamTaskState).where(eq(schema.teamTaskState.team, team));
    const stateByTask = new Map(states.map(s => [s.taskId, s.state]));
    const cellsWithState = board.cells.map(taskId => ({ taskId, state: stateByTask.get(taskId) ?? 'ACTIVE' }));

    const line = findWinningLine(cellsWithState, board.size);
    if (!line) continue;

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
    results.push({ tier, line });
  }

  return results;
}
