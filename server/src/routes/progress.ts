import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
import { db, schema } from '../db/client.js';
import { logEvent } from '../events.js';
import { publish, setFirstCompleter } from '../bus.js';
import { checkAndScore } from '../domain/scoring.js';
import { buildGameState } from '../domain/state.js';

const Body = z.object({
  profileId: z.enum(['P1','P2','P3','P4']),
  taskId:    z.number().int(),
  completed: z.boolean(),
  source:    z.enum(['WEB','PLUGIN']),
});

export async function progressRoutes(app: FastifyInstance) {
  app.post('/api/progress', async (req, reply) => {
    const body = Body.parse(req.body);

    const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, body.profileId));
    if (!profile) return reply.code(404).send({ error: 'unknown profile' });
    const [task] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, body.taskId));
    if (!task) return reply.code(404).send({ error: 'unknown task' });

    const team = profile.team;
    const [existing] = await db.select().from(schema.teamTaskState)
      .where(and(eq(schema.teamTaskState.team, team), eq(schema.teamTaskState.taskId, body.taskId)));

    if (body.completed) {
      // Idempotent: if already COMPLETED, DISABLED (skipped), or SCORED, no-op.
      if (existing?.state === 'COMPLETED' || existing?.state === 'DISABLED' || existing?.state === 'SCORED') {
        return reply.send({ ok: true, noop: true });
      }

      // Upsert COMPLETED with completedByProfile + completedAt.
      await db.insert(schema.teamTaskState).values({
        team,
        taskId: body.taskId,
        state: 'COMPLETED',
        completedByProfile: body.profileId,
        completedAt: new Date(),
      }).onConflictDoUpdate({
        target: [schema.teamTaskState.team, schema.teamTaskState.taskId],
        set: {
          state: 'COMPLETED',
          completedByProfile: body.profileId,
          completedAt: new Date(),
        },
      });

      await logEvent({
        actorKind: 'PROFILE',
        actorProfileId: body.profileId,
        source: body.source,
        type: 'TASK_COMPLETED',
        message: `${profile.displayName} completed "${task.name}" (${team})`,
        payload: { team, taskId: body.taskId, taskName: task.name },
      });

      const scored = await checkAndScore(team);
      for (const s of scored) {
        await logEvent({
          actorKind: 'SYSTEM',
          source: 'SYSTEM',
          type: 'ROUND_SCORED',
          message: `${team} wins ${s.tier.toLowerCase()} round (${s.line.kind.toLowerCase()} ${s.line.index + 1})`,
          payload: { team, tier: s.tier, line: s.line },
        });
      }

      setFirstCompleter({ team, taskId: body.taskId, profileId: body.profileId, taskName: task.name });
      const state = await buildGameState();
      publish('state', state);
      return reply.send({ ok: true });
    } else {
      // Reset: only valid if current state is COMPLETED.
      if (existing?.state !== 'COMPLETED') return reply.send({ ok: true, noop: true });

      // If the task is on this team's current board, revert to ACTIVE.
      // Otherwise the task was completed off-board (e.g. admin toggle) — remove
      // the row entirely so the task returns to its natural un-completed state
      // (INACTIVE / banned / not-in-pool).
      const currentRoundRows = await db.select().from(schema.currentRounds);
      const currentRoundIds = currentRoundRows.map(r => r.roundId);
      let onCurrentBoard = false;
      if (currentRoundIds.length > 0) {
        const boardsForTeam = await db.select().from(schema.boards).where(eq(schema.boards.team, team));
        for (const b of boardsForTeam) {
          if (currentRoundIds.includes(b.roundId) && (b.cells as number[]).includes(body.taskId)) {
            onCurrentBoard = true;
            break;
          }
        }
      }

      if (onCurrentBoard) {
        await db.update(schema.teamTaskState)
          .set({ state: 'ACTIVE', completedByProfile: null, completedAt: null })
          .where(and(eq(schema.teamTaskState.team, team), eq(schema.teamTaskState.taskId, body.taskId)));
      } else {
        await db.delete(schema.teamTaskState)
          .where(and(eq(schema.teamTaskState.team, team), eq(schema.teamTaskState.taskId, body.taskId)));
      }

      await logEvent({
        actorKind: 'PROFILE',
        actorProfileId: body.profileId,
        source: body.source,
        type: 'TASK_RESET',
        message: `${profile.displayName} reset "${task.name}" (${team})`,
        payload: { team, taskId: body.taskId, onCurrentBoard },
      });

      publish('state', await buildGameState());
      return reply.send({ ok: true });
    }
  });
}
