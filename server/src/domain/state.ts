import { db, schema } from '../db/client.js';
import { asc, desc, eq, isNotNull, sql } from 'drizzle-orm';
import { rollBoard } from './board.js';
import type { Tier, Team } from './types.js';
import { getFirstCompleter } from '../bus.js';

const BASE = { EASY: 5, MEDIUM: 4 } as const;
const CAP  = { EASY: 6, MEDIUM: 5 } as const;

export async function totalPoints(team: Team): Promise<number> {
  const rows = await db.execute<{ tier: string; wins: string }>(sql`
    SELECT tier, COUNT(*)::int AS wins
    FROM rounds
    WHERE winner_team = ${team} AND ended_at IS NOT NULL
    GROUP BY tier
  `);
  let total = 0;
  for (const r of rows as Array<{ tier: string; wins: string }>) {
    total += Number(r.wins) * (r.tier === 'EASY' ? 1 : 3);
  }
  return total;
}

export async function createRoundWithBoards(tier: Tier): Promise<number> {
  const [redPts, greenPts] = await Promise.all([totalPoints('RED'), totalPoints('GREEN')]);
  const base = BASE[tier];
  const cap  = CAP[tier];
  const redSize   = Math.min(cap, base + (redPts   > greenPts ? 1 : 0));
  const greenSize = Math.min(cap, base + (greenPts > redPts   ? 1 : 0));

  return db.transaction(async tx => {
    const inserted = await tx.insert(schema.rounds).values({ tier }).returning();
    const round = inserted[0];
    if (!round) throw new Error('round insert returned empty');

    const [redRoll, greenRoll] = await Promise.all([
      rollBoard('RED',   tier, redSize),
      rollBoard('GREEN', tier, greenSize),
    ]);

    await tx.insert(schema.boards).values([
      { roundId: round.id, team: 'RED'   as const, size: redSize,   cells: redRoll.taskIds },
      { roundId: round.id, team: 'GREEN' as const, size: greenSize, cells: greenRoll.taskIds },
    ]);

    const toActive = (taskIds: number[], team: Team) =>
      taskIds.map(taskId => ({ team, taskId, state: 'ACTIVE' as const }));
    const actives = [
      ...toActive(redRoll.taskIds,   'RED'),
      ...toActive(greenRoll.taskIds, 'GREEN'),
    ];

    if (actives.length > 0) {
      await tx.insert(schema.teamTaskState).values(actives)
        .onConflictDoUpdate({
          target: [schema.teamTaskState.team, schema.teamTaskState.taskId],
          set: {
            state: sql`CASE
              WHEN ${schema.teamTaskState.state} IN ('COMPLETED','DISABLED')
              THEN ${schema.teamTaskState.state}
              ELSE EXCLUDED.state
            END`,
          },
        });
    }

    await tx.insert(schema.currentRounds)
      .values({ tier, roundId: round.id })
      .onConflictDoUpdate({
        target: schema.currentRounds.tier,
        set: { roundId: round.id },
      });

    return round.id;
  });
}

// ── Wire-format types ──────────────────────────────────────────────────────────

type ProfileId = 'P1' | 'P2' | 'P3' | 'P4';
type TeamVal   = 'RED' | 'GREEN';
type TierVal   = 'EASY' | 'MEDIUM';
type CellState = 'ACTIVE' | 'COMPLETED' | 'DISABLED';
type PoolState = CellState | 'INACTIVE';
type ActorKind = 'PROFILE' | 'ADMIN' | 'SYSTEM';
type Source    = 'WEB' | 'PLUGIN' | 'SYSTEM';

export interface FirstCompleterWire {
  team:      string;
  taskId:    number;
  profileId: string;
  taskName:  string;
}

export interface GameState {
  profiles: {
    id: ProfileId; team: TeamVal; displayName: string;
    totalLevel?: number; combatLevel?: number; rsn?: string;
    avatarSlug?: string | null;
    drinkUnits?: number;
    drinkStateOverride?: string | null;
    completed: { easy: number; medium: number };
  }[];
  scores:   { team: TeamVal; easyPoints: number; mediumPoints: number; total: number }[];
  boards: {
    roundId: number; tier: TierVal; team: TeamVal;
    size: number; rerollsUsed: number; disablesUsed: number;
    cells: { taskId: number; state: CellState }[];
  }[];
  pool: {
    tier: TierVal;
    entries: { taskId: number; index: number; redState: PoolState; greenState: PoolState }[];
    divider: { red: number; green: number };
  }[];
  tasks: { id: number; name: string; description: string; tier: string; area: string; enabledArea: boolean }[];
  log: {
    id: number; ts: string; actorKind: ActorKind;
    actorProfileId: ProfileId | null;
    source: Source; type: string; message: string;
  }[];
  firstCompleter?: FirstCompleterWire;
}

export async function buildGameState(): Promise<GameState> {
  const [
    profileRows,
    roundRows,
    currentRoundRows,
    boardRows,
    poolRows,
    stateRows,
    taskRows,
    eventRows,
    profileCompletedRows,
  ] = await Promise.all([
    db.select().from(schema.profiles),
    db.select().from(schema.rounds)
      .where(isNotNull(schema.rounds.endedAt)),
    db.select().from(schema.currentRounds),
    db.select().from(schema.boards),
    db.select().from(schema.poolOrder).orderBy(asc(schema.poolOrder.orderIdx)),
    db.select().from(schema.teamTaskState),
    db.select({
      id:          schema.tasks.id,
      name:        schema.tasks.name,
      description: schema.tasks.description,
      tier:        schema.tasks.tier,
      area:        schema.tasks.area,
      enabledArea: schema.tasks.enabledArea,
    }).from(schema.tasks),
    db.select().from(schema.events)
      .orderBy(desc(schema.events.ts))
      .limit(200),
    db.select({
      profileId: schema.teamTaskState.completedByProfile,
      tier:      schema.tasks.tier,
      count:     sql<number>`COUNT(*)::int`,
    })
      .from(schema.teamTaskState)
      .innerJoin(schema.tasks, eq(schema.teamTaskState.taskId, schema.tasks.id))
      .where(eq(schema.teamTaskState.state, 'COMPLETED'))
      .groupBy(schema.teamTaskState.completedByProfile, schema.tasks.tier),
  ]);

  // ── scores ──────────────────────────────────────────────────────────────────
  const scoreMap = new Map<TeamVal, { easyPoints: number; mediumPoints: number }>([
    ['RED',   { easyPoints: 0, mediumPoints: 0 }],
    ['GREEN', { easyPoints: 0, mediumPoints: 0 }],
  ]);
  for (const r of roundRows) {
    if (!r.winnerTeam) continue;
    const team = r.winnerTeam as TeamVal;
    const entry = scoreMap.get(team);
    if (!entry) continue;
    if (r.tier === 'EASY')   entry.easyPoints   += 1;
    if (r.tier === 'MEDIUM') entry.mediumPoints  += 3;
  }
  const scores = (['RED', 'GREEN'] as TeamVal[]).map(team => {
    const e = scoreMap.get(team)!;
    return { team, easyPoints: e.easyPoints, mediumPoints: e.mediumPoints, total: e.easyPoints + e.mediumPoints };
  });

  // ── current round id → tier lookup ──────────────────────────────────────────
  // currentRounds: tier -> roundId. We need roundId -> tier for board annotation.
  const currentRoundIdToTier = new Map<number, TierVal>();
  for (const cr of currentRoundRows) {
    currentRoundIdToTier.set(cr.roundId, cr.tier as TierVal);
  }

  // ── team_task_state index: "team:taskId" -> state ───────────────────────────
  const stateIndex = new Map<string, CellState>();
  for (const s of stateRows) {
    stateIndex.set(`${s.team}:${s.taskId}`, s.state as CellState);
  }

  // ── boards ──────────────────────────────────────────────────────────────────
  const boards: GameState['boards'] = [];
  for (const b of boardRows) {
    const tier = currentRoundIdToTier.get(b.roundId);
    if (!tier) continue; // not a current round — skip

    const cells = (b.cells as number[]).map(taskId => ({
      taskId,
      state: stateIndex.get(`${b.team}:${taskId}`) ?? ('ACTIVE' as CellState),
    }));

    boards.push({
      roundId:      b.roundId,
      tier,
      team:         b.team as TeamVal,
      size:         b.size,
      rerollsUsed:  b.rerollsUsed,
      disablesUsed: b.disablesUsed,
      cells,
    });
  }

  // ── pool ────────────────────────────────────────────────────────────────────
  const tiers: TierVal[] = ['EASY', 'MEDIUM'];
  const pool: GameState['pool'] = tiers.map(tier => {
    const entries = poolRows
      .filter(p => p.tier === tier)
      .map(p => {
        const redState:   PoolState = stateIndex.get(`RED:${p.taskId}`)   ?? 'INACTIVE';
        const greenState: PoolState = stateIndex.get(`GREEN:${p.taskId}`) ?? 'INACTIVE';
        return { taskId: p.taskId, index: p.orderIdx, redState, greenState };
      });

    // divider: max orderIdx where state is ACTIVE or COMPLETED; -1 if none
    let redDivider   = -1;
    let greenDivider = -1;
    for (const e of entries) {
      if (e.redState   === 'ACTIVE' || e.redState   === 'COMPLETED') {
        if (e.index > redDivider)   redDivider   = e.index;
      }
      if (e.greenState === 'ACTIVE' || e.greenState === 'COMPLETED') {
        if (e.index > greenDivider) greenDivider = e.index;
      }
    }

    return {
      tier,
      entries,
      divider: { red: redDivider, green: greenDivider },
    };
  });

  // ── log ─────────────────────────────────────────────────────────────────────
  const log: GameState['log'] = eventRows.map(e => ({
    id:             e.id,
    ts:             e.ts.toISOString(),
    actorKind:      e.actorKind as ActorKind,
    actorProfileId: (e.actorProfileId ?? null) as ProfileId | null,
    source:         e.source as Source,
    type:           e.type,
    message:        e.message,
  }));

  // ── per-profile completed counts ────────────────────────────────────────────
  // profileId → { easy, medium }
  const completedMap = new Map<string, { easy: number; medium: number }>();
  for (const r of profileCompletedRows) {
    if (!r.profileId) continue;
    const entry = completedMap.get(r.profileId) ?? { easy: 0, medium: 0 };
    if (r.tier === 'EASY')   entry.easy   += r.count;
    if (r.tier === 'MEDIUM') entry.medium += r.count;
    completedMap.set(r.profileId, entry);
  }

  const fc = getFirstCompleter();

  return {
    profiles: profileRows.map(p => ({
      id:          p.id as ProfileId,
      team:        p.team as TeamVal,
      displayName: p.displayName,
      totalLevel:  p.totalLevel  ?? undefined,
      combatLevel: p.combatLevel ?? undefined,
      rsn:         p.rsn         ?? undefined,
      avatarSlug:          p.avatarSlug         ?? null,
      drinkUnits:          p.drinkUnits,
      drinkStateOverride:  p.drinkStateOverride  ?? null,
      completed:           completedMap.get(p.id) ?? { easy: 0, medium: 0 },
    })),
    scores,
    boards,
    pool,
    tasks: taskRows,
    log,
    firstCompleter: fc ? { team: fc.team, taskId: fc.taskId, profileId: fc.profileId, taskName: fc.taskName } : undefined,
  };
}
