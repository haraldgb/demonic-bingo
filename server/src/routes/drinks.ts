import type { FastifyInstance } from 'fastify';
import { z, ZodError } from 'zod';
import { eq } from 'drizzle-orm';
import { db, schema } from '../db/client.js';
import { buildGameState } from '../domain/state.js';
import { logEvent } from '../events.js';
import { publish } from '../bus.js';

const Profile = z.enum(['P1', 'P2', 'P3', 'P4']);
const Delta   = z.union([z.literal(1), z.literal(-1)]);

async function broadcast() { publish('state', await buildGameState()); }

export async function drinksRoutes(app: FastifyInstance) {
  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof ZodError) return reply.code(400).send({ error: 'validation', issues: err.issues });
    reply.send(err);
  });

  app.post('/api/drink-units', async (req, reply) => {
    const body = z.object({ profileId: Profile, delta: Delta }).parse(req.body);

    const [existing] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, body.profileId));
    if (!existing) return reply.code(404).send({ error: 'unknown profile' });

    const next = Math.max(0, existing.drinkUnits + body.delta);

    await db.update(schema.profiles)
      .set({ drinkUnits: next })
      .where(eq(schema.profiles.id, body.profileId));

    await logEvent({
      actorKind: 'PROFILE',
      actorProfileId: body.profileId,
      source: 'WEB',
      type: body.delta > 0 ? 'DRINK_UNIT_ADD' : 'DRINK_UNIT_REMOVE',
      message: `${existing.displayName} ${body.delta > 0 ? 'added' : 'removed'} a drink unit (${existing.drinkUnits} → ${next})`,
    });
    await broadcast();
    return { ok: true, drinkUnits: next };
  });
}
