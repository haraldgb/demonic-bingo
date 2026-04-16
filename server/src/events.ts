import { db, schema } from './db/client.js';
import type { ProfileId } from './domain/types.js';

interface LogArgs {
  actorKind: 'PROFILE' | 'ADMIN' | 'SYSTEM';
  actorProfileId?: ProfileId | null;
  source: 'WEB' | 'PLUGIN' | 'SYSTEM';
  type: string;
  message: string;
  payload?: unknown;
}

export async function logEvent(a: LogArgs): Promise<void> {
  await db.insert(schema.events).values({
    actorKind: a.actorKind,
    actorProfileId: a.actorProfileId ?? null,
    source: a.source,
    type: a.type,
    message: a.message,
    payload: (a.payload ?? null) as any,
  });
}
