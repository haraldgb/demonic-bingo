import type { FastifyInstance } from 'fastify';
import { z, ZodError } from 'zod';
import { and, eq, sql } from 'drizzle-orm';
import { db, schema } from '../db/client.js';
import { shuffle } from '../domain/pool.js';
import { createRoundWithBoards, buildGameState } from '../domain/state.js';
import { rollBoard } from '../domain/board.js';
import { logEvent } from '../events.js';
import { publish } from '../bus.js';

const Tier       = z.enum(['EASY', 'MEDIUM']);
const Team       = z.enum(['RED', 'GREEN']);
const Profile    = z.enum(['P1', 'P2', 'P3', 'P4']);
const AvatarSlug = z.enum(['lukas', 'harald', 'fredrik', 'oyvind']);
const DrinkStateOverride = z.union([
  z.null(),
  z.enum(['sober', 'tipsy', 'drunk', 'blasted', 'sleeping']),
]);

async function broadcast() { publish('state', await buildGameState()); }

async function rerandomizePoolAndRestartRounds() {
  await db.transaction(async tx => {
    await tx.execute(sql`TRUNCATE pool_order`);
    for (const tier of ['EASY', 'MEDIUM'] as const) {
      const enabled = await tx.select({ id: schema.tasks.id })
        .from(schema.tasks)
        .where(and(
          eq(schema.tasks.tier, tier),
          eq(schema.tasks.banned, false),
          eq(schema.tasks.enabledArea, true),
        ));
      const ids = shuffle(enabled.map(r => r.id));
      if (ids.length > 0) {
        await tx.insert(schema.poolOrder).values(
          ids.map((taskId, i) => ({ tier, taskId, orderIdx: i })),
        );
      }
    }
    await tx.execute(sql`TRUNCATE boards, current_rounds, rounds, team_task_state RESTART IDENTITY CASCADE`);
  });
  await createRoundWithBoards('EASY');
  await createRoundWithBoards('MEDIUM');
}

export async function adminRoutes(app: FastifyInstance) {
  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof ZodError) return reply.code(400).send({ error: 'validation', issues: err.issues });
    reply.send(err);
  });

  app.post('/api/admin/reset', async () => {
    await db.execute(sql`TRUNCATE events, boards, current_rounds, rounds, team_task_state RESTART IDENTITY CASCADE`);
    await createRoundWithBoards('EASY');
    await createRoundWithBoards('MEDIUM');
    await logEvent({ actorKind: 'ADMIN', source: 'WEB', type: 'ADMIN_RESET', message: 'Admin reset all progress' });
    await broadcast();
    return { ok: true };
  });

  app.post('/api/admin/reset-profiles', async () => {
    await db.update(schema.profiles).set({
      totalLevel: null,
      combatLevel: null,
      rsn: null,
      drinkUnits: 0,
      drinkStateOverride: null,
    });
    await logEvent({
      actorKind: 'ADMIN', source: 'WEB', type: 'ADMIN_RESET_PROFILES',
      message: 'Admin reset all profile stats (RSN / levels / drinks)',
    });
    await broadcast();
    return { ok: true };
  });

  app.post('/api/admin/rerandomize-pool', async () => {
    await rerandomizePoolAndRestartRounds();
    await logEvent({ actorKind: 'ADMIN', source: 'WEB', type: 'POOL_RERANDOMIZED', message: 'Admin re-randomized task pool' });
    await broadcast();
    return { ok: true };
  });

  app.post('/api/admin/add-area', async req => {
    const { area } = z.object({ area: z.string().min(1) }).parse(req.body);
    const upper = area.toUpperCase();
    await db.update(schema.tasks).set({ enabledArea: true }).where(eq(schema.tasks.area, upper));
    await rerandomizePoolAndRestartRounds();
    await logEvent({ actorKind: 'ADMIN', source: 'WEB', type: 'AREA_ADDED', message: `Admin enabled area ${upper}` });
    await broadcast();
    return { ok: true };
  });

  app.post('/api/admin/reroll-board', async (req, reply) => {
    const { team, tier } = z.object({ team: Team, tier: Tier }).parse(req.body);
    const [cr] = await db.select().from(schema.currentRounds).where(eq(schema.currentRounds.tier, tier));
    if (!cr) return reply.code(409).send({ error: 'no active round' });
    const [board] = await db.select().from(schema.boards)
      .where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));
    if (!board) return reply.code(500).send({ error: 'missing board' });

    await db.transaction(async tx => {
      const roll = await rollBoard(team, tier, board.size);
      const newSet = new Set(roll.taskIds);

      await tx.update(schema.boards).set({ cells: roll.taskIds })
        .where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));

      const activeRows = await tx.select().from(schema.teamTaskState)
        .where(and(eq(schema.teamTaskState.team, team), eq(schema.teamTaskState.state, 'ACTIVE')));
      for (const row of activeRows) {
        if (!newSet.has(row.taskId)) {
          await tx.delete(schema.teamTaskState)
            .where(and(eq(schema.teamTaskState.team, team), eq(schema.teamTaskState.taskId, row.taskId)));
        }
      }
      for (const taskId of roll.taskIds) {
        await tx.insert(schema.teamTaskState).values({ team, taskId, state: 'ACTIVE' })
          .onConflictDoNothing();
      }
    });

    await logEvent({
      actorKind: 'ADMIN', source: 'WEB', type: 'BOARD_REROLLED_ADMIN',
      message: `Admin rerolled ${team} ${tier.toLowerCase()} board`,
    });
    await broadcast();
    return { ok: true };
  });

  app.post('/api/admin/toggle-task', async (req, reply) => {
    const { profileId, taskId } = z.object({ profileId: Profile, taskId: z.number().int() }).parse(req.body);
    const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, profileId));
    if (!profile) return reply.code(404).send({ error: 'unknown profile' });
    const [existing] = await db.select().from(schema.teamTaskState)
      .where(and(eq(schema.teamTaskState.team, profile.team), eq(schema.teamTaskState.taskId, taskId)));
    const nextCompleted = existing?.state !== 'COMPLETED';
    const res = await app.inject({
      method: 'POST', url: '/api/progress',
      payload: { profileId, taskId, completed: nextCompleted, source: 'WEB' },
    });
    reply.code(res.statusCode).send(res.json());
  });

  app.post('/api/admin/set-avatar', async (req, reply) => {
    const body = z.object({
      profileId: Profile,
      avatarSlug: z.union([AvatarSlug, z.null()]),
    }).parse(req.body);

    const [existing] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, body.profileId));
    if (!existing) return reply.code(404).send({ error: 'unknown profile' });

    await db.update(schema.profiles)
      .set({ avatarSlug: body.avatarSlug })
      .where(eq(schema.profiles.id, body.profileId));

    await logEvent({
      actorKind: 'ADMIN',
      actorProfileId: body.profileId,
      source: 'WEB',
      type: 'PROFILE_AVATAR_CHANGED',
      message: `Admin set ${existing.displayName} avatar to ${body.avatarSlug ?? 'none'}`,
    });
    await broadcast();
    return { ok: true };
  });

  app.post('/api/admin/set-drink-state-override', async (req, reply) => {
    const body = z.object({
      profileId: Profile,
      state: DrinkStateOverride,
    }).parse(req.body);

    const [existing] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, body.profileId));
    if (!existing) return reply.code(404).send({ error: 'unknown profile' });

    await db.update(schema.profiles)
      .set({ drinkStateOverride: body.state })
      .where(eq(schema.profiles.id, body.profileId));

    await logEvent({
      actorKind: 'ADMIN',
      source: 'WEB',
      type: 'PROFILE_DRINK_STATE_OVERRIDE',
      actorProfileId: body.profileId,
      message: `Admin set ${existing.displayName} drunk state to ${body.state ?? 'auto'}`,
    });
    await broadcast();
    return { ok: true };
  });
}
