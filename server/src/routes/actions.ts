import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { and, asc, eq } from 'drizzle-orm';
import { db, schema } from '../db/client.js';
import { logEvent } from '../events.js';
import { publish } from '../bus.js';
import { buildGameState } from '../domain/state.js';
import { rollBoard } from '../domain/board.js';

const TierZ    = z.enum(['EASY', 'MEDIUM']);
const ProfileZ = z.enum(['P1', 'P2', 'P3', 'P4']);

export async function actionRoutes(app: FastifyInstance) {
  app.post('/api/actions/reroll', async (req, reply) => {
    const { profileId, tier } = z.object({ profileId: ProfileZ, tier: TierZ }).parse(req.body);
    const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, profileId));
    if (!profile) return reply.code(404).send({ error: 'unknown profile' });
    const team = profile.team;

    const [cr] = await db.select().from(schema.currentRounds).where(eq(schema.currentRounds.tier, tier));
    if (!cr) return reply.code(409).send({ error: 'no active round' });

    const [board] = await db.select().from(schema.boards)
      .where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));
    if (!board) return reply.code(500).send({ error: 'missing board' });
    if (board.rerollsUsed >= 1) return reply.code(409).send({ error: 'reroll already used this round' });

    await db.transaction(async tx => {
      const roll = await rollBoard(team, tier, board.size);
      const newSet = new Set(roll.taskIds);

      await tx.update(schema.boards)
        .set({ cells: roll.taskIds, rerollsUsed: board.rerollsUsed + 1 })
        .where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));

      // Drop ACTIVE rows for this team that are no longer on the board.
      const activeRows = await tx.select().from(schema.teamTaskState)
        .where(and(eq(schema.teamTaskState.team, team), eq(schema.teamTaskState.state, 'ACTIVE')));
      for (const row of activeRows) {
        if (!newSet.has(row.taskId)) {
          await tx.delete(schema.teamTaskState)
            .where(and(eq(schema.teamTaskState.team, team), eq(schema.teamTaskState.taskId, row.taskId)));
        }
      }

      // Ensure new cells are marked ACTIVE; do not overwrite COMPLETED/DISABLED/SCORED.
      for (const taskId of roll.taskIds) {
        await tx.insert(schema.teamTaskState).values({ team, taskId, state: 'ACTIVE' })
          .onConflictDoNothing();
      }
    });

    await logEvent({
      actorKind: 'PROFILE', actorProfileId: profileId, source: 'WEB',
      type: 'BOARD_REROLLED',
      message: `${profile.displayName} rerolled ${team} ${tier.toLowerCase()} board`,
      payload: { team, tier },
    });
    publish('state', await buildGameState());
    return { ok: true };
  });

  app.post('/api/actions/disable-cell', async (req, reply) => {
    const { profileId, tier, cellIndex } = z.object({
      profileId: ProfileZ, tier: TierZ, cellIndex: z.number().int().min(0),
    }).parse(req.body);

    const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, profileId));
    if (!profile) return reply.code(404).send({ error: 'unknown profile' });
    const team = profile.team;

    const [cr] = await db.select().from(schema.currentRounds).where(eq(schema.currentRounds.tier, tier));
    if (!cr) return reply.code(409).send({ error: 'no active round' });

    const [board] = await db.select().from(schema.boards)
      .where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));
    if (!board) return reply.code(500).send({ error: 'missing board' });
    if (board.disablesUsed >= 1) return reply.code(409).send({ error: 'disable already used this round' });
    if (cellIndex >= board.cells.length) return reply.code(400).send({ error: 'cellIndex out of range' });

    const removeTaskId = board.cells[cellIndex]!;

    const ordered = await db.select().from(schema.poolOrder)
      .where(eq(schema.poolOrder.tier, tier)).orderBy(asc(schema.poolOrder.orderIdx));

    const onBoard = new Set(board.cells); onBoard.delete(removeTaskId);
    const states = await db.select().from(schema.teamTaskState).where(eq(schema.teamTaskState.team, team));
    const excluded = new Set(states.filter(s => s.state === 'DISABLED' || s.state === 'SCORED').map(s => s.taskId));

    const replacement = ordered.find(p =>
      !onBoard.has(p.taskId) && !excluded.has(p.taskId) && p.taskId !== removeTaskId,
    );
    if (!replacement) return reply.code(409).send({ error: 'no replacement available' });

    const newCells = board.cells.slice();
    newCells[cellIndex] = replacement.taskId;

    await db.transaction(async tx => {
      await tx.update(schema.boards)
        .set({ cells: newCells, disablesUsed: board.disablesUsed + 1 })
        .where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));

      await tx.insert(schema.teamTaskState).values({ team, taskId: removeTaskId, state: 'DISABLED' })
        .onConflictDoUpdate({
          target: [schema.teamTaskState.team, schema.teamTaskState.taskId],
          set: { state: 'DISABLED' },
        });

      await tx.insert(schema.teamTaskState).values({ team, taskId: replacement.taskId, state: 'ACTIVE' })
        .onConflictDoNothing();
    });

    const [removed] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, removeTaskId));
    await logEvent({
      actorKind: 'PROFILE', actorProfileId: profileId, source: 'WEB',
      type: 'CELL_DISABLED',
      message: `${profile.displayName} swapped "${removed?.name ?? removeTaskId}" on ${team} ${tier.toLowerCase()} board`,
      payload: { team, tier, removedTaskId: removeTaskId, newTaskId: replacement.taskId },
    });
    publish('state', await buildGameState());
    return { ok: true };
  });
}
