import { pgTable, pgEnum, serial, integer, text, boolean, timestamp, primaryKey, jsonb, uniqueIndex } from 'drizzle-orm/pg-core';

export const tierEnum        = pgEnum('tier', ['EASY','MEDIUM','HARD','ELITE','MASTER']);
export const teamEnum        = pgEnum('team', ['RED','GREEN']);
export const profileIdEnum   = pgEnum('profile_id', ['P1','P2','P3','P4']);
export const cellStateEnum   = pgEnum('cell_state', ['ACTIVE','COMPLETED','DISABLED','SCORED']);
export const actorKindEnum   = pgEnum('actor_kind', ['PROFILE','ADMIN','SYSTEM']);
export const sourceEnum      = pgEnum('source', ['WEB','PLUGIN','SYSTEM']);

// id is the league task sortId (0..1591), matching wiki `id=` and the completion
// bit position across the 50 TASK_VARPS (see plugin).
export const tasks = pgTable('tasks', {
  id:          integer('id').primaryKey(),
  name:        text('name').notNull(),
  description: text('description').notNull().default(''),
  tier:        tierEnum('tier').notNull(),
  area:        text('area').notNull(),
  skill:       text('skill'),
  banned:      boolean('banned').notNull().default(false),
  enabledArea: boolean('enabled_area').notNull().default(false),
});

export const profiles = pgTable('profiles', {
  id:          profileIdEnum('id').primaryKey(),
  team:        teamEnum('team').notNull(),
  displayName: text('display_name').notNull(),
  totalLevel:  integer('total_level'),
  combatLevel: integer('combat_level'),
  rsn:         text('rsn'),
  avatarSlug:  text('avatar_slug'),
  drinkUnits:         integer('drink_units').notNull().default(0),
  drinkStateOverride: text('drink_state_override'),
});

export const teamTaskState = pgTable('team_task_state', {
  team:       teamEnum('team').notNull(),
  taskId:     integer('task_id').notNull().references(() => tasks.id),
  state:      cellStateEnum('state').notNull(),
  completedByProfile: profileIdEnum('completed_by_profile'),
  completedAt:        timestamp('completed_at', { withTimezone: true }),
}, t => [primaryKey({ columns: [t.team, t.taskId] })]);

export const poolOrder = pgTable('pool_order', {
  tier:      tierEnum('tier').notNull(),
  taskId:    integer('task_id').notNull().references(() => tasks.id),
  orderIdx:  integer('order_idx').notNull(),
}, t => [
  primaryKey({ columns: [t.tier, t.taskId] }),
  uniqueIndex('pool_order_tier_idx').on(t.tier, t.orderIdx),
]);

export const rounds = pgTable('rounds', {
  id:         serial('id').primaryKey(),
  tier:       tierEnum('tier').notNull(),
  startedAt:  timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  endedAt:    timestamp('ended_at',   { withTimezone: true }),
  winnerTeam: teamEnum('winner_team'),
});

export const boards = pgTable('boards', {
  roundId:       integer('round_id').notNull().references(() => rounds.id),
  team:          teamEnum('team').notNull(),
  size:          integer('size').notNull(),
  cells:         jsonb('cells').$type<number[]>().notNull(),
  rerollsUsed:   integer('rerolls_used').notNull().default(0),
  disablesUsed:  integer('disables_used').notNull().default(0),
}, t => [primaryKey({ columns: [t.roundId, t.team] })]);

export const currentRounds = pgTable('current_rounds', {
  tier:    tierEnum('tier').primaryKey(),
  roundId: integer('round_id').notNull().references(() => rounds.id),
});

export const events = pgTable('events', {
  id:             serial('id').primaryKey(),
  ts:             timestamp('ts', { withTimezone: true }).notNull().defaultNow(),
  actorKind:      actorKindEnum('actor_kind').notNull(),
  actorProfileId: profileIdEnum('actor_profile_id'),
  source:         sourceEnum('source').notNull(),
  type:           text('type').notNull(),
  message:        text('message').notNull(),
  payload:        jsonb('payload'),
});
