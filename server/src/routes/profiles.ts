import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db, schema } from '../db/client.js';
import { logEvent } from '../events.js';

const Body = z.object({
  profileId:   z.enum(['P1', 'P2', 'P3', 'P4']),
  totalLevel:  z.number().int().optional(),
  combatLevel: z.number().int().optional(),
  rsn:         z.string().optional(),
});

// Throttle heartbeat logs: at most once per minute per profile.
const lastHeartbeatLoggedAt = new Map<string, number>();
const HEARTBEAT_LOG_INTERVAL_MS = 60_000;

export async function profileRoutes(app: FastifyInstance) {
  app.post('/api/profiles/heartbeat', async (req, reply) => {
    const body = Body.parse(req.body);

    const [profile] = await db.select().from(schema.profiles)
      .where(eq(schema.profiles.id, body.profileId));
    if (!profile) return reply.code(404).send({ error: 'unknown profile' });

    // Build partial update — only include provided fields.
    const patch: Partial<typeof schema.profiles.$inferInsert> = {};
    if (body.totalLevel  !== undefined) patch.totalLevel  = body.totalLevel;
    if (body.combatLevel !== undefined) patch.combatLevel = body.combatLevel;
    if (body.rsn         !== undefined) patch.rsn         = body.rsn;

    // Detect whether any value actually changed.
    const changed =
      (body.totalLevel  !== undefined && body.totalLevel  !== profile.totalLevel)  ||
      (body.combatLevel !== undefined && body.combatLevel !== profile.combatLevel) ||
      (body.rsn         !== undefined && body.rsn         !== profile.rsn);

    if (Object.keys(patch).length > 0) {
      await db.update(schema.profiles).set(patch).where(eq(schema.profiles.id, body.profileId));
    }

    if (changed) {
      const now = Date.now();
      const last = lastHeartbeatLoggedAt.get(body.profileId) ?? 0;
      if (now - last >= HEARTBEAT_LOG_INTERVAL_MS) {
        lastHeartbeatLoggedAt.set(body.profileId, now);
        const tl = body.totalLevel  ?? profile.totalLevel  ?? '?';
        const cb = body.combatLevel ?? profile.combatLevel ?? '?';
        await logEvent({
          actorKind:      'PROFILE',
          actorProfileId: body.profileId,
          source:         'PLUGIN',
          type:           'HEARTBEAT',
          message:        `${profile.displayName} reported stats (TL=${tl} CB=${cb})`,
        });
      }
    }

    return reply.send({ ok: true });
  });
}
