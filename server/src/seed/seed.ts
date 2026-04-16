import { db, schema } from '../db/client.js';
import { fetchMergedTasks } from './fetch-tasks.js';
import { computeBannedIds } from './compute-banned.js';
import { shuffle } from '../domain/pool.js';
import { sql } from 'drizzle-orm';

const INITIAL_AREAS = new Set(['GENERAL', 'VARLAMORE']);

async function main() {
  const merged = await fetchMergedTasks();
  const banned = computeBannedIds(merged);

  // Safety: confirm INITIAL_AREAS matches the data
  const areas = new Set(merged.map(t => t.area));
  for (const a of INITIAL_AREAS) {
    if (!areas.has(a)) throw new Error(`INITIAL_AREAS "${a}" not in task areas: ${[...areas].join(',')}`);
  }

  let poolSize = { EASY: 0, MEDIUM: 0 };

  await db.transaction(async tx => {
    await tx.execute(sql`
      TRUNCATE TABLE events, boards, current_rounds, rounds, pool_order, team_task_state, tasks, profiles
      RESTART IDENTITY CASCADE
    `);

    await tx.insert(schema.profiles).values([
      { id: 'P1', team: 'RED',   displayName: 'Player 1' },
      { id: 'P2', team: 'RED',   displayName: 'Player 2' },
      { id: 'P3', team: 'GREEN', displayName: 'Player 3' },
      { id: 'P4', team: 'GREEN', displayName: 'Player 4' },
    ]);

    await tx.insert(schema.tasks).values(
      merged.map(t => ({
        id: t.id,
        name: t.name,
        description: t.description,
        tier: t.tier as any,
        area: t.area,
        skill: t.skill,
        banned: banned.has(t.id),
        enabledArea: INITIAL_AREAS.has(t.area),
      })),
    );

    for (const tier of ['EASY', 'MEDIUM'] as const) {
      const eligible = merged.filter(t => t.tier === tier && !banned.has(t.id) && INITIAL_AREAS.has(t.area));
      const ordered = shuffle(eligible);
      if (ordered.length === 0) throw new Error(`no eligible ${tier} tasks for initial areas`);
      poolSize[tier] = ordered.length;
      await tx.insert(schema.poolOrder).values(ordered.map((t, i) => ({ tier, taskId: t.id, orderIdx: i })));
    }
  });

  // NOTE: createRoundWithBoards() is implemented in Task 8. Re-enable this block after T8 lands.
  // const { createRoundWithBoards } = await import('../domain/state.js');
  // for (const tier of ['EASY', 'MEDIUM'] as const) await createRoundWithBoards(tier);

  console.log(
    `Seed complete. ${merged.length} tasks, ${banned.size} banned, ` +
    `pool: EASY=${poolSize.EASY} MEDIUM=${poolSize.MEDIUM}, ` +
    `starting areas: ${[...INITIAL_AREAS].join('+')}.`,
  );
  process.exit(0);
}

main().catch(err => { console.error(err); process.exit(1); });
