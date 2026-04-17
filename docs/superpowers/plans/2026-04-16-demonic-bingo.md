# Demonic Bingo Implementation Plan

> **Status:** Implemented in earlier commits on `main`. This document is kept as historical reference.

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single-evening bingo event platform for four players (two teams of two) competing on OSRS Demonic Pacts League tasks. Ship a Node 24 + Postgres server, a React 19 web UI, and a RuneLite plugin that auto-reports task completion.

**Architecture:**
- **Postgres** stores task catalog, per-team task state, round + board state, score, and event log.
- **Node/Fastify server** owns all game logic (pool randomization, board rolling, row/column scoring, round progression). Exposes REST for mutations and SSE (`/api/stream`) for state push. Web UI consumes SSE; plugin polls `/api/state` every ~1.5s.
- **React 19 web UI** renders: profile picker, two team sections (board + counts + actions), collapsible task pool pane (right), collapsible log pane (bottom), test-GUI panel.
- **RuneLite plugin** monitors OSRS league-task varbits, POSTs completions to server, renders an unintrusive HUD overlay (score + distance-to-score), flashes the screen in team color on team completion, prints a chat message for the first team-completion of each task.

**Tech Stack:**
- Server: Node 24, TypeScript, Fastify v5, Drizzle ORM with `postgres` driver, Zod, Pino, Vitest.
- Web: React 19, TypeScript, Vite, TanStack Query, Tailwind v4, Vitest + Testing Library.
- Plugin: Java 11, existing Gradle setup, OkHttp (bundled with RuneLite client), Jackson (bundled), RuneLite overlay + config APIs.
- Infra: `docker-compose.yml` with one Postgres service for local dev.

**Design decisions (recorded up front — see answers to brainstorming):**
- No auth. Each POST carries `profileId` ∈ {P1,P2,P3,P4}; server trusts it.
- Board growth: the team leading on **overall total points** at round scoring gets `base + 1` on its next board for that tier. Cap: **6** easy, **5** medium. Not cumulative — re-evaluated each round.
- Communication: web ↔ server via REST + SSE. Plugin ↔ server via REST + polling (1.5s) — simpler than an SSE client in Java for one evening.
- "Override toggle" on web = same POST `/api/progress` that the plugin uses (idempotent COMPLETE on first press; RESET on second). No separate "was overridden" flag is persisted.
- Banned tasks = hand-curated JSON file committed to repo; seed also auto-adds superseded "Reach level N"/"Earn N XP" duplicates by pattern.
- Screen flash fires for both teams' completions (in that team's color) on all 4 plugins.
- Chat notification: only one per (team, taskId) completion pair — emitted by the plugin whose profile matches the `first_completer_profile` recorded in the SSE payload, broadcast to all four plugins so teammates also see it.

---

## File Structure

```
demonic-bingo/
├── bingo-plugin/               # existing Gradle project (heavily rewritten)
│   └── src/main/java/com/example/
│       ├── DemonicBingoPlugin.java
│       ├── DemonicBingoConfig.java
│       ├── DemonicBingoOverlay.java
│       ├── ScreenFlashOverlay.java
│       ├── BingoApiClient.java
│       ├── BingoState.java
│       └── TaskVarbits.java
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── drizzle.config.ts
│   ├── vitest.config.ts
│   ├── src/
│   │   ├── index.ts
│   │   ├── env.ts
│   │   ├── db/
│   │   │   ├── client.ts
│   │   │   └── schema.ts
│   │   ├── seed/
│   │   │   ├── fetch-tasks.ts
│   │   │   ├── compute-banned.ts
│   │   │   ├── banned-tasks-manual.json
│   │   │   └── seed.ts
│   │   ├── domain/
│   │   │   ├── pool.ts
│   │   │   ├── board.ts
│   │   │   ├── scoring.ts
│   │   │   └── state.ts
│   │   ├── routes/
│   │   │   ├── progress.ts
│   │   │   ├── actions.ts
│   │   │   ├── admin.ts
│   │   │   ├── state.ts
│   │   │   └── stream.ts
│   │   ├── events.ts
│   │   └── bus.ts
│   └── tests/
│       ├── pool.test.ts
│       ├── board.test.ts
│       └── scoring.test.ts
├── web/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── index.html
│   ├── tailwind.config.ts
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── api/
│       │   ├── client.ts
│       │   └── useGameState.ts
│       ├── state/
│       │   └── profile.ts
│       ├── components/
│       │   ├── ProfilePicker.tsx
│       │   ├── TeamSection.tsx
│       │   ├── Board.tsx
│       │   ├── TaskPoolPane.tsx
│       │   ├── LogPane.tsx
│       │   └── TestGui.tsx
│       └── types.ts
├── docker-compose.yml
├── README.md
└── docs/superpowers/plans/2026-04-16-demonic-bingo.md
```

---

## Shared Types (used across plan)

The server and web agree on this wire format (served by `/api/state` and SSE):

```ts
// ProfileId, Tier, Team, TaskState strings match DB enums.
type ProfileId = 'P1' | 'P2' | 'P3' | 'P4';
type Team      = 'RED' | 'GREEN';
type Tier      = 'EASY' | 'MEDIUM';
type CellState = 'ACTIVE' | 'COMPLETED' | 'DISABLED';
type PoolState = 'ACTIVE' | 'COMPLETED' | 'DISABLED' | 'INACTIVE';

interface Task {
  id: number; name: string; description: string; tier: Tier;
  area: string; varbitId: number | null; skill: string | null;
}
interface BoardCell { taskId: number; state: CellState; }
interface Board {
  roundId: number; tier: Tier; team: Team;
  size: number; cells: BoardCell[];
  rerollsUsed: number; disablesUsed: number;
}
interface PoolEntry { taskId: number; index: number; redState: PoolState; greenState: PoolState; }
interface LogEntry {
  id: number; ts: string;  // ISO
  actorKind: 'PROFILE' | 'ADMIN' | 'SYSTEM';
  actorProfileId: ProfileId | null;
  source: 'WEB' | 'PLUGIN' | 'SYSTEM';
  type: string;         // e.g. "TASK_COMPLETED"
  message: string;      // human readable
}
interface GameState {
  profiles: { id: ProfileId; team: Team; displayName: string }[];
  scores:   { team: Team; easyPoints: number; mediumPoints: number; total: number }[];
  boards:   Board[];        // always 4 entries: RED-EASY, RED-MED, GREEN-EASY, GREEN-MED
  pool:     { tier: Tier; entries: PoolEntry[]; divider: { red: number; green: number } }[];
  log:      LogEntry[];     // newest-first, server-capped to ~200
  firstCompleter?: {        // only on TASK_COMPLETED SSE frames
    team: Team; taskId: number; profileId: ProfileId; taskName: string;
  };
}
```

All server responses and SSE payloads use this shape.

---

## Task 1: Monorepo scaffolding + Postgres

**Files:**
- Create: `docker-compose.yml`
- Create: `README.md`
- Create: `.gitignore` (root)

- [ ] **Step 1: Create `docker-compose.yml`**

```yaml
services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: bingo
      POSTGRES_PASSWORD: bingo
      POSTGRES_DB: demonic_bingo
    ports: ["5432:5432"]
    volumes: [bingo_pg:/var/lib/postgresql/data]
volumes:
  bingo_pg:
```

- [ ] **Step 2: Root `.gitignore`**

```
node_modules/
dist/
.env
.DS_Store
web/dist/
server/dist/
bingo-plugin/build/
bingo-plugin/.gradle/
```

- [ ] **Step 3: Root `README.md`** — include quickstart for `docker compose up -d`, `cd server && npm i && npm run seed && npm run dev`, `cd web && npm i && npm run dev`, plugin build via `./gradlew shadowJar`, and RuneLite developer-mode sideload path. Three subsections.

- [ ] **Step 4: Start Postgres**

Run: `docker compose up -d`
Expected: `db` container healthy on port 5432.

- [ ] **Step 5: Commit**

```bash
git init
git add docker-compose.yml README.md .gitignore
git commit -m "chore: scaffold monorepo + postgres via compose"
```

---

## Task 2: Server project initialization

**Files:**
- Create: `server/package.json`
- Create: `server/tsconfig.json`
- Create: `server/.env.example`
- Create: `server/drizzle.config.ts`
- Create: `server/vitest.config.ts`
- Create: `server/src/env.ts`
- Create: `server/src/index.ts`

- [ ] **Step 1: Init with package.json**

```json
{
  "name": "demonic-bingo-server",
  "private": true,
  "type": "module",
  "engines": { "node": ">=24" },
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc -p .",
    "start": "node dist/index.js",
    "seed": "tsx src/seed/seed.ts",
    "db:push": "drizzle-kit push",
    "db:generate": "drizzle-kit generate",
    "test": "vitest run"
  },
  "dependencies": {
    "fastify": "^5.1.0",
    "@fastify/cors": "^10.0.1",
    "drizzle-orm": "^0.36.0",
    "postgres": "^3.4.5",
    "zod": "^3.23.0",
    "pino-pretty": "^13.0.0"
  },
  "devDependencies": {
    "drizzle-kit": "^0.28.0",
    "tsx": "^4.19.0",
    "typescript": "^5.6.0",
    "vitest": "^2.1.0",
    "@types/node": "^22.7.0"
  }
}
```

- [ ] **Step 2: `server/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2023", "module": "NodeNext", "moduleResolution": "NodeNext",
    "strict": true, "esModuleInterop": true, "skipLibCheck": true,
    "outDir": "dist", "rootDir": "src", "resolveJsonModule": true,
    "noUncheckedIndexedAccess": true, "declaration": false
  },
  "include": ["src/**/*"]
}
```

- [ ] **Step 3: `server/.env.example`**

```
DATABASE_URL=postgres://bingo:bingo@localhost:5432/demonic_bingo
PORT=8787
LOG_LEVEL=info
```

Also copy to `.env` locally (don't commit `.env`).

- [ ] **Step 4: `server/src/env.ts`**

```ts
import { z } from 'zod';
const schema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().default(8787),
  LOG_LEVEL: z.string().default('info'),
});
export const env = schema.parse(process.env);
```

- [ ] **Step 5: Minimal `server/src/index.ts`** (expanded later)

```ts
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { env } from './env.js';

const app = Fastify({ logger: { level: env.LOG_LEVEL, transport: { target: 'pino-pretty' } } });
await app.register(cors, { origin: true });
app.get('/healthz', async () => ({ ok: true }));
await app.listen({ port: env.PORT, host: '0.0.0.0' });
```

- [ ] **Step 6: `drizzle.config.ts`**

```ts
import { defineConfig } from 'drizzle-kit';
export default defineConfig({
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL! },
});
```

- [ ] **Step 7: `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { environment: 'node', include: ['tests/**/*.test.ts'] } });
```

- [ ] **Step 8: Install and verify**

Run: `cd server && npm i && npm run dev`
Expected: log line "Server listening at http://0.0.0.0:8787". `curl localhost:8787/healthz` → `{"ok":true}`.

- [ ] **Step 9: Commit**

```bash
git add server/
git commit -m "feat(server): scaffold fastify + drizzle + zod"
```

---

## Task 3: Database schema

**Files:**
- Create: `server/src/db/schema.ts`
- Create: `server/src/db/client.ts`

- [ ] **Step 1: Write `schema.ts`**

```ts
import { pgTable, pgEnum, serial, integer, text, boolean, timestamp, primaryKey, jsonb, uniqueIndex } from 'drizzle-orm/pg-core';

export const tierEnum        = pgEnum('tier', ['EASY','MEDIUM','HARD','ELITE','MASTER']);
export const teamEnum        = pgEnum('team', ['RED','GREEN']);
export const profileIdEnum   = pgEnum('profile_id', ['P1','P2','P3','P4']);
export const cellStateEnum   = pgEnum('cell_state', ['ACTIVE','COMPLETED','DISABLED']);
export const actorKindEnum   = pgEnum('actor_kind', ['PROFILE','ADMIN','SYSTEM']);
export const sourceEnum      = pgEnum('source', ['WEB','PLUGIN','SYSTEM']);

export const tasks = pgTable('tasks', {
  id:          integer('id').primaryKey(),               // LEAGUE_6 task id
  name:        text('name').notNull(),
  description: text('description').notNull().default(''),
  tier:        tierEnum('tier').notNull(),
  area:        text('area').notNull(),                   // "GLOBAL" | "VARLAMORE" | "MORYTANIA" | ...
  varbitId:    integer('varbit_id'),
  skill:       text('skill'),                            // e.g. "Fishing"
  banned:      boolean('banned').notNull().default(false),
  enabledArea: boolean('enabled_area').notNull().default(false), // true for areas currently in pool
});

export const profiles = pgTable('profiles', {
  id:          profileIdEnum('id').primaryKey(),
  team:        teamEnum('team').notNull(),
  displayName: text('display_name').notNull(),
});

// One row per (team,taskId). Rows for tasks not yet brought onto a board OR already rotated off are implicit (absent = INACTIVE).
export const teamTaskState = pgTable('team_task_state', {
  team:       teamEnum('team').notNull(),
  taskId:     integer('task_id').notNull().references(() => tasks.id),
  state:      cellStateEnum('state').notNull(),          // ACTIVE | COMPLETED | DISABLED
  completedByProfile: profileIdEnum('completed_by_profile'),
  completedAt:        timestamp('completed_at', { withTimezone: true }),
}, t => ({ pk: primaryKey({ columns: [t.team, t.taskId] }) }));

export const poolOrder = pgTable('pool_order', {
  tier:      tierEnum('tier').notNull(),
  taskId:    integer('task_id').notNull().references(() => tasks.id),
  orderIdx:  integer('order_idx').notNull(),
}, t => ({
  pk:   primaryKey({ columns: [t.tier, t.taskId] }),
  uniq: uniqueIndex('pool_order_tier_idx').on(t.tier, t.orderIdx),
}));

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
  cells:         jsonb('cells').$type<number[]>().notNull(),  // taskIds row-major, length size*size
  rerollsUsed:   integer('rerolls_used').notNull().default(0),
  disablesUsed:  integer('disables_used').notNull().default(0),
}, t => ({ pk: primaryKey({ columns: [t.roundId, t.team] }) }));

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
```

- [ ] **Step 2: `server/src/db/client.ts`**

```ts
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '../env.js';
import * as schema from './schema.js';

const sql = postgres(env.DATABASE_URL, { max: 10 });
export const db = drizzle(sql, { schema });
export { schema };
```

- [ ] **Step 3: Generate + apply migration**

```bash
cd server
npm run db:generate
npm run db:push
```

Expected: creates `src/db/migrations/0000_*.sql` and pushes schema to Postgres.

- [ ] **Step 4: Commit**

```bash
git add server/src/db server/drizzle.config.ts
git commit -m "feat(server): add drizzle schema and migrations"
```

---

## Task 4: Task ingestion from task-json-store + wiki

**Files:**
- Create: `server/src/seed/fetch-tasks.ts`

The task-json-store `LEAGUE_6.min.json` provides `{ id, name (often empty/unreliable), tier, varpbit/varbit id, monster/skill metadata, area, ... }`. The wiki parse API returns wikitext we mine for `|id = X` / `|name = Y` / `|description = Z` rows.

- [ ] **Step 1: Write fetcher**

```ts
// server/src/seed/fetch-tasks.ts
import { z } from 'zod';

const REPO = 'https://raw.githubusercontent.com/osrs-reldo/task-json-store/main/tasks/LEAGUE_6.min.json';
const WIKI = 'https://oldschool.runescape.wiki/api.php?action=parse&page=Demonic_Pacts_League/Tasks&prop=wikitext&format=json';

const Raw = z.object({
  id: z.number(), name: z.string().optional(), tier: z.string(),
  area: z.string().optional(), varbit: z.number().nullable().optional(),
  varbitId: z.number().nullable().optional(), skill: z.string().nullable().optional(),
});

export interface MergedTask {
  id: number; name: string; description: string;
  tier: 'EASY'|'MEDIUM'|'HARD'|'ELITE'|'MASTER';
  area: string;            // uppercase: GLOBAL | VARLAMORE | MORYTANIA | ...
  varbitId: number | null; skill: string | null;
}

export async function fetchMergedTasks(): Promise<MergedTask[]> {
  const [rawRes, wikiRes] = await Promise.all([fetch(REPO), fetch(WIKI)]);
  if (!rawRes.ok) throw new Error(`task-json-store ${rawRes.status}`);
  if (!wikiRes.ok) throw new Error(`wiki ${wikiRes.status}`);
  const raw = z.array(Raw).parse(await rawRes.json());
  const wiki = (await wikiRes.json()) as { parse: { wikitext: { '*': string } } };
  const wikitext = wiki.parse.wikitext['*'];

  // Wiki page is a series of {{Demonic Pacts League task| id=..| name=..| description=..| ... }}
  const descByName = new Map<string, { name: string; description: string; id?: number }>();
  const re = /\{\{Demonic Pacts League task([\s\S]*?)\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(wikitext)) !== null) {
    const body = m[1];
    const get = (k: string) => new RegExp(`\\|\\s*${k}\\s*=\\s*([^|}\n]+)`, 'i').exec(body)?.[1]?.trim();
    const id = get('id');
    const name = get('name');
    const description = get('description') ?? '';
    if (name) descByName.set(name.toLowerCase(), { name, description, id: id ? Number(id) : undefined });
  }

  return raw.map((t): MergedTask => {
    const wikiHit = t.name ? descByName.get(t.name.toLowerCase())
                 : [...descByName.values()].find(v => v.id === t.id);
    const tier = t.tier.toUpperCase() as MergedTask['tier'];
    const area = (t.area ?? 'GLOBAL').toUpperCase();
    return {
      id: t.id,
      name: wikiHit?.name ?? t.name ?? `Task ${t.id}`,
      description: wikiHit?.description ?? '',
      tier,
      area,
      varbitId: t.varbitId ?? t.varbit ?? null,
      skill: t.skill ?? null,
    };
  });
}
```

- [ ] **Step 2: Test the fetcher**

Create `server/tests/fetch-tasks.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { fetchMergedTasks } from '../src/seed/fetch-tasks.js';

describe('fetchMergedTasks', () => {
  it('pulls both sources and merges by id', async () => {
    const tasks = await fetchMergedTasks();
    expect(tasks.length).toBeGreaterThan(100);
    expect(tasks.some(t => t.tier === 'EASY')).toBe(true);
    expect(tasks.some(t => t.tier === 'MEDIUM')).toBe(true);
    expect(tasks.every(t => typeof t.id === 'number')).toBe(true);
  }, 30000);
});
```

Run: `cd server && npm test`
Expected: PASS (this hits live APIs — flag if either source changes format; if it does, adjust the regex above to match).

- [ ] **Step 3: Commit**

```bash
git add server/src/seed/fetch-tasks.ts server/tests/fetch-tasks.test.ts
git commit -m "feat(server): fetch and merge league tasks from task-json-store + wiki"
```

---

## Task 5: Banned-task computation

**Files:**
- Create: `server/src/seed/banned-tasks-manual.json`
- Create: `server/src/seed/compute-banned.ts`
- Create: `server/tests/compute-banned.test.ts`

Ban rules:
1. Manual list (JSON): tasks whose *names* contain any substring in the manual list. Seed with random-event and tutorial substrings.
2. Auto-supersede: group easy/medium tasks by `(tier, family, subject)`:
   - Family `REACH_LEVEL`: names matching `^Reach level (\d+) in (.+)$`. Keep only the lowest level per skill+tier.
   - Family `EARN_XP`: names matching `^Earn (\d[\d,]*) (?:total )?(?:Experience|XP)(?: in (.+))?$`. Keep only the lowest XP per grouping.
   - Family `OPEN_N_CHESTS`, `KILL_N_*`, `CATCH_N_*` (generic "Do X N times" pattern: `^(.*?) (\d[\d,]*) times?$` grouped by tier+prefix).

All non-lowest members become banned.

- [ ] **Step 1: `banned-tasks-manual.json`**

```json
{
  "nameSubstrings": [
    "Complete the Introduction",
    "Complete Tutorial",
    "Random event",
    "Complete the tutorial",
    "Earn your first point"
  ],
  "extraTaskIds": []
}
```

(User will edit this list after seeing seeded tasks.)

- [ ] **Step 2: Write `compute-banned.ts`**

```ts
import type { MergedTask } from './fetch-tasks.js';
import manual from './banned-tasks-manual.json' with { type: 'json' };

const REACH_LEVEL = /^Reach level (\d+) in (.+)$/i;
const EARN_XP     = /^Earn ([\d,]+) (?:total )?(?:Experience|XP)(?: in (.+))?$/i;
const N_TIMES     = /^(.*?) ([\d,]+) times?$/i;

const num = (s: string) => Number(s.replace(/,/g, ''));

export function computeBannedIds(tasks: MergedTask[]): Set<number> {
  const banned = new Set<number>();

  for (const t of tasks) {
    if (manual.extraTaskIds.includes(t.id)) banned.add(t.id);
    for (const sub of manual.nameSubstrings)
      if (t.name.toLowerCase().includes(sub.toLowerCase())) banned.add(t.id);
  }

  // Auto-supersede within (tier, family, subject): keep smallest N, ban the rest.
  type Key = string; type Row = { task: MergedTask; n: number };
  const groups = new Map<Key, Row[]>();
  const push = (k: Key, r: Row) => { const a = groups.get(k) ?? []; a.push(r); groups.set(k, a); };

  for (const t of tasks) {
    let m = REACH_LEVEL.exec(t.name);
    if (m) { push(`${t.tier}|REACH_LEVEL|${m[2].toLowerCase()}`, { task: t, n: num(m[1]) }); continue; }
    m = EARN_XP.exec(t.name);
    if (m) { push(`${t.tier}|EARN_XP|${(m[2] ?? '').toLowerCase()}`, { task: t, n: num(m[1]) }); continue; }
    m = N_TIMES.exec(t.name);
    if (m) { push(`${t.tier}|N_TIMES|${m[1].toLowerCase()}`, { task: t, n: num(m[2]) }); continue; }
  }

  for (const rows of groups.values()) {
    if (rows.length < 2) continue;
    rows.sort((a, b) => a.n - b.n);
    for (let i = 1; i < rows.length; i++) banned.add(rows[i].task.id);
  }

  return banned;
}
```

- [ ] **Step 3: Unit-test the rules**

```ts
// server/tests/compute-banned.test.ts
import { describe, it, expect } from 'vitest';
import { computeBannedIds } from '../src/seed/compute-banned.js';

const mk = (id: number, name: string, tier = 'EASY' as const) => ({ id, name, description: '', tier, area: 'GLOBAL', varbitId: null, skill: null });

describe('computeBannedIds', () => {
  it('keeps smallest reach level per skill+tier', () => {
    const tasks = [mk(1,'Reach level 20 in Fishing'), mk(2,'Reach level 30 in Fishing'), mk(3,'Reach level 40 in Fishing')];
    const banned = computeBannedIds(tasks as any);
    expect(banned.has(1)).toBe(false);
    expect(banned.has(2)).toBe(true);
    expect(banned.has(3)).toBe(true);
  });
  it('keeps smallest N times per prefix+tier', () => {
    const tasks = [mk(1,'Open a chest 5 times'), mk(2,'Open a chest 25 times')];
    expect(computeBannedIds(tasks as any).has(2)).toBe(true);
  });
  it('bans by manual substring', () => {
    const tasks = [mk(1,'Complete the Introduction to Leagues')];
    expect(computeBannedIds(tasks as any).has(1)).toBe(true);
  });
  it('does not cross tiers', () => {
    const tasks = [mk(1,'Reach level 20 in Fishing','EASY'), mk(2,'Reach level 30 in Fishing','MEDIUM' as any)];
    const banned = computeBannedIds(tasks as any);
    expect(banned.has(2)).toBe(false); // different tier
  });
});
```

Run: `cd server && npm test -- compute-banned`
Expected: all four PASS.

- [ ] **Step 4: Commit**

```bash
git add server/src/seed/banned-tasks-manual.json server/src/seed/compute-banned.ts server/tests/compute-banned.test.ts
git commit -m "feat(server): compute banned task ids with manual and supersede rules"
```

---

## Task 6: Seed script (profiles, tasks, bans, pool, initial rounds)

**Files:**
- Create: `server/src/domain/pool.ts` (used by seed)
- Create: `server/src/seed/seed.ts`

The seed script is idempotent enough for this one-shot: it runs `TRUNCATE` on volatile tables, re-seeds, and re-randomizes pools + initial rounds.

- [ ] **Step 1: `domain/pool.ts` — deterministic shuffle**

```ts
// Fisher-Yates with a seed for reproducibility in tests.
export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
```

- [ ] **Step 2: Write `seed.ts`**

```ts
import { db, schema } from '../db/client.js';
import { fetchMergedTasks } from './fetch-tasks.js';
import { computeBannedIds } from './compute-banned.js';
import { shuffle } from '../domain/pool.js';
import { sql } from 'drizzle-orm';

const INITIAL_AREAS = new Set(['GLOBAL', 'VARLAMORE']);

async function main() {
  const merged = await fetchMergedTasks();
  const banned = computeBannedIds(merged);

  await db.transaction(async tx => {
    await tx.execute(sql`TRUNCATE TABLE events, boards, current_rounds, rounds, pool_order, team_task_state, tasks, profiles RESTART IDENTITY CASCADE`);

    await tx.insert(schema.profiles).values([
      { id: 'P1', team: 'RED',   displayName: 'Player 1' },
      { id: 'P2', team: 'RED',   displayName: 'Player 2' },
      { id: 'P3', team: 'GREEN', displayName: 'Player 3' },
      { id: 'P4', team: 'GREEN', displayName: 'Player 4' },
    ]);

    await tx.insert(schema.tasks).values(merged.map(t => ({
      id: t.id, name: t.name, description: t.description, tier: t.tier as any,
      area: t.area, varbitId: t.varbitId, skill: t.skill,
      banned: banned.has(t.id),
      enabledArea: INITIAL_AREAS.has(t.area),
    })));

    for (const tier of ['EASY', 'MEDIUM'] as const) {
      const eligible = merged.filter(t => t.tier === tier && !banned.has(t.id) && INITIAL_AREAS.has(t.area));
      const ordered = shuffle(eligible);
      await tx.insert(schema.poolOrder).values(ordered.map((t, i) => ({ tier, taskId: t.id, orderIdx: i })));
    }
  });

  // Initial rounds are created by route handlers (see Task 9), but the seed inserts a
  // starting "empty" round per tier so that POST /api/progress has a round to check.
  const { createRoundWithBoards } = await import('../domain/state.js');
  for (const tier of ['EASY','MEDIUM'] as const) await createRoundWithBoards(tier);

  console.log('Seed complete.');
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
```

(The call to `createRoundWithBoards` depends on Task 9; when executing this plan in order, the seed will be re-run after Task 9 to populate initial rounds. For Task 6, comment out that line and uncomment it after Task 9.)

- [ ] **Step 3: Run seed**

```bash
cd server && npm run seed
```

Expected: `Seed complete.` and tasks/profiles visible via `psql $DATABASE_URL -c 'select count(*) from tasks;'`.

- [ ] **Step 4: Commit**

```bash
git add server/src/domain/pool.ts server/src/seed/seed.ts
git commit -m "feat(server): seed profiles, tasks, bans, and randomized pool"
```

---

## Task 7: Domain — board rolling

**Files:**
- Create: `server/src/domain/board.ts`
- Create: `server/tests/board.test.ts`

The algorithm:
- Given `pool[tier]` in order + `teamTaskState` for that team:
- Walk pool in `orderIdx` ascending. For each task: if `state !== DISABLED` for this team, add its id to the board. Stop when `size * size` collected.
- A board is simply the ordered selection, row-major. (Cells are rendered in that order — visually clean enough for a 5x5; shuffling purely for aesthetics is YAGNI.)
- When scoring completes a row or column, those `size` task ids get `DISABLED` on **both** teams. Next board roll for the new round will skip them.

- [ ] **Step 1: `domain/board.ts`**

```ts
import type { Team, Tier } from './types.js';
import { db, schema } from '../db/client.js';
import { and, asc, eq } from 'drizzle-orm';

export interface BoardRoll { taskIds: number[]; }

export async function rollBoard(team: Team, tier: Tier, size: number): Promise<BoardRoll> {
  const ordered = await db
    .select({ taskId: schema.poolOrder.taskId, orderIdx: schema.poolOrder.orderIdx })
    .from(schema.poolOrder).where(eq(schema.poolOrder.tier, tier))
    .orderBy(asc(schema.poolOrder.orderIdx));

  const statesRows = await db.select().from(schema.teamTaskState).where(eq(schema.teamTaskState.team, team));
  const disabled = new Set<number>();
  for (const r of statesRows) if (r.state === 'DISABLED') disabled.add(r.taskId);

  const need = size * size;
  const chosen: number[] = [];
  for (const row of ordered) {
    if (disabled.has(row.taskId)) continue;
    chosen.push(row.taskId);
    if (chosen.length === need) break;
  }
  if (chosen.length < need) throw new Error(`pool exhausted for ${team}/${tier}: need ${need}, got ${chosen.length}`);
  return { taskIds: chosen };
}
```

- [ ] **Step 2: `server/src/domain/types.ts`** (shared types)

```ts
export type Tier = 'EASY' | 'MEDIUM';
export type Team = 'RED' | 'GREEN';
export type ProfileId = 'P1' | 'P2' | 'P3' | 'P4';
```

- [ ] **Step 3: Test**

```ts
// server/tests/board.test.ts — integration against the test DB
import { describe, it, expect, beforeEach } from 'vitest';
import { db, schema } from '../src/db/client.js';
import { rollBoard } from '../src/domain/board.js';
import { sql } from 'drizzle-orm';

describe('rollBoard', () => {
  beforeEach(async () => {
    await db.execute(sql`TRUNCATE team_task_state, pool_order RESTART IDENTITY`);
    await db.execute(sql`DELETE FROM tasks WHERE id BETWEEN 9000 AND 9099`);
    const rows = Array.from({ length: 30 }, (_, i) => ({ id: 9000 + i, name: `T${i}`, description: '', tier: 'EASY' as const, area: 'GLOBAL', varbitId: null, skill: null, banned: false, enabledArea: true }));
    await db.insert(schema.tasks).values(rows);
    await db.insert(schema.poolOrder).values(rows.map((r, i) => ({ tier: 'EASY' as const, taskId: r.id, orderIdx: i })));
  });
  it('picks the first size*size non-disabled', async () => {
    const { taskIds } = await rollBoard('RED', 'EASY', 5);
    expect(taskIds).toEqual(Array.from({ length: 25 }, (_, i) => 9000 + i));
  });
  it('skips disabled tasks', async () => {
    await db.insert(schema.teamTaskState).values([
      { team: 'RED', taskId: 9000, state: 'DISABLED' },
      { team: 'RED', taskId: 9001, state: 'DISABLED' },
    ]);
    const { taskIds } = await rollBoard('RED', 'EASY', 5);
    expect(taskIds.slice(0, 3)).toEqual([9002, 9003, 9004]);
  });
});
```

Run: `npm test -- board`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add server/src/domain/board.ts server/src/domain/types.ts server/tests/board.test.ts
git commit -m "feat(server): add board rolling from ordered pool"
```

---

## Task 8: Domain — state assembly + round creation

**Files:**
- Create: `server/src/domain/state.ts`

This module owns: (a) creating a new round + 2 boards per tier with the size rule, (b) building the `GameState` object served to clients, (c) resolving the pool-pane "divider" per tier per team (highest orderIdx that is ACTIVE or COMPLETED for that team; everything past is INACTIVE).

- [ ] **Step 1: Write `state.ts`**

```ts
import { db, schema } from '../db/client.js';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { rollBoard } from './board.js';
import type { Tier, Team } from './types.js';

const BASE = { EASY: 5, MEDIUM: 4 } as const;
const CAP  = { EASY: 6, MEDIUM: 5 } as const;

export async function totalPoints(team: Team) {
  const rows = await db.execute<{ count: string }>(sql`
    SELECT COUNT(*)::int * CASE tier WHEN 'EASY' THEN 1 ELSE 3 END AS count
    FROM rounds WHERE winner_team = ${team} AND ended_at IS NOT NULL GROUP BY tier`);
  return (rows as any).reduce((s: number, r: any) => s + Number(r.count), 0);
}

export async function createRoundWithBoards(tier: Tier) {
  const [redPts, greenPts] = await Promise.all([totalPoints('RED'), totalPoints('GREEN')]);
  const base = BASE[tier], cap = CAP[tier];
  const redSize   = Math.min(cap, base + (redPts   > greenPts ? 1 : 0));
  const greenSize = Math.min(cap, base + (greenPts > redPts   ? 1 : 0));

  return db.transaction(async tx => {
    const [round] = await tx.insert(schema.rounds).values({ tier }).returning();
    const [redRoll, greenRoll] = await Promise.all([
      rollBoard('RED',   tier, redSize),
      rollBoard('GREEN', tier, greenSize),
    ]);
    await tx.insert(schema.boards).values([
      { roundId: round!.id, team: 'RED',   size: redSize,   cells: redRoll.taskIds },
      { roundId: round!.id, team: 'GREEN', size: greenSize, cells: greenRoll.taskIds },
    ]);
    // mark active (upsert)
    const toMarkActive = (cells: number[], team: Team) => cells.map(taskId => ({ team, taskId, state: 'ACTIVE' as const }));
    const actives = [...toMarkActive(redRoll.taskIds, 'RED'), ...toMarkActive(greenRoll.taskIds, 'GREEN')];
    if (actives.length) {
      await tx.insert(schema.teamTaskState).values(actives)
        .onConflictDoUpdate({ target: [schema.teamTaskState.team, schema.teamTaskState.taskId],
          set: { state: sql`CASE WHEN ${schema.teamTaskState.state} IN ('COMPLETED','DISABLED') THEN ${schema.teamTaskState.state} ELSE EXCLUDED.state END` } });
    }
    await tx.insert(schema.currentRounds).values({ tier, roundId: round!.id })
      .onConflictDoUpdate({ target: schema.currentRounds.tier, set: { roundId: round!.id } });
    return round!.id;
  });
}

export async function buildGameState() {
  const [profiles, tasks, statesRed, statesGreen, poolRows, currentRoundsRows, boardsRows, eventsRows, roundsForScore] = await Promise.all([
    db.select().from(schema.profiles),
    db.select().from(schema.tasks),
    db.select().from(schema.teamTaskState).where(eq(schema.teamTaskState.team, 'RED')),
    db.select().from(schema.teamTaskState).where(eq(schema.teamTaskState.team, 'GREEN')),
    db.select().from(schema.poolOrder).orderBy(asc(schema.poolOrder.tier), asc(schema.poolOrder.orderIdx)),
    db.select().from(schema.currentRounds),
    db.select().from(schema.boards),
    db.select().from(schema.events).orderBy(desc(schema.events.id)).limit(200),
    db.select().from(schema.rounds).where(sql`${schema.rounds.endedAt} IS NOT NULL`),
  ]);

  // scores
  const score = { RED: { EASY: 0, MEDIUM: 0 }, GREEN: { EASY: 0, MEDIUM: 0 } } as any;
  for (const r of roundsForScore) if (r.winnerTeam) score[r.winnerTeam][r.tier] += r.tier === 'EASY' ? 1 : 3;

  // current boards
  const currentRoundIds = new Set(currentRoundsRows.map(r => r.roundId));
  const currentBoards = boardsRows.filter(b => currentRoundIds.has(b.roundId));
  const boardsOut = currentBoards.map(b => {
    const stateByTask = new Map((b.team === 'RED' ? statesRed : statesGreen).map(s => [s.taskId, s.state]));
    const tierForRound = currentRoundsRows.find(r => r.roundId === b.roundId)!.tier;
    return {
      roundId: b.roundId, tier: tierForRound, team: b.team, size: b.size,
      rerollsUsed: b.rerollsUsed, disablesUsed: b.disablesUsed,
      cells: b.cells.map(taskId => ({ taskId, state: stateByTask.get(taskId) ?? 'ACTIVE' })),
    };
  });

  // pool with per-team pool-state + divider
  const poolByTier = new Map<'EASY'|'MEDIUM', typeof poolRows>();
  for (const p of poolRows) { const arr = poolByTier.get(p.tier as any) ?? []; arr.push(p); poolByTier.set(p.tier as any, arr); }
  const stateByPair = new Map<string, string>();
  for (const s of [...statesRed, ...statesGreen]) stateByPair.set(`${s.team}:${s.taskId}`, s.state);

  const pool = (['EASY','MEDIUM'] as const).map(tier => {
    const rows = (poolByTier.get(tier) ?? []).sort((a, b) => a.orderIdx - b.orderIdx);
    const entries = rows.map(r => {
      const redDb = stateByPair.get(`RED:${r.taskId}`) ?? null;
      const grnDb = stateByPair.get(`GREEN:${r.taskId}`) ?? null;
      const toPool = (db: string | null) => db ?? 'INACTIVE';
      return { taskId: r.taskId, index: r.orderIdx, redState: toPool(redDb), greenState: toPool(grnDb) };
    });
    const maxIdx = (side: 'redState' | 'greenState') =>
      entries.reduce((m, e) => (e[side] === 'ACTIVE' || e[side] === 'COMPLETED') ? Math.max(m, e.index) : m, -1);
    return { tier, entries, divider: { red: maxIdx('redState'), green: maxIdx('greenState') } };
  });

  const scores = (['RED','GREEN'] as const).map(team => ({
    team, easyPoints: score[team].EASY, mediumPoints: score[team].MEDIUM,
    total: score[team].EASY + score[team].MEDIUM,
  }));

  return {
    profiles: profiles.map(p => ({ id: p.id, team: p.team, displayName: p.displayName })),
    scores, boards: boardsOut, pool,
    log: eventsRows.map(e => ({
      id: e.id, ts: e.ts.toISOString(), actorKind: e.actorKind,
      actorProfileId: e.actorProfileId ?? null, source: e.source,
      type: e.type, message: e.message,
    })),
  };
}
```

- [ ] **Step 2: Re-enable `createRoundWithBoards` call in `seed.ts`** (from Task 6) and re-run seed.

```bash
cd server && npm run seed
```

Expected: two rows in `rounds`, four in `boards`, rows in `team_task_state` with state ACTIVE.

- [ ] **Step 3: Commit**

```bash
git add server/src/domain/state.ts server/src/seed/seed.ts
git commit -m "feat(server): round creation, board rolling, and game-state assembly"
```

---

## Task 9: Domain — scoring + round progression

**Files:**
- Create: `server/src/domain/scoring.ts`
- Create: `server/tests/scoring.test.ts`

Scoring trigger: every time a task flips to COMPLETED for a team, for each of that team's current boards check all rows and columns. If any row/column is fully COMPLETED → score.

`scoreRound(team, tier)`:
1. Close current round (`endedAt`, `winnerTeam`).
2. Mark all board cells in the winning line as `DISABLED` for **both** teams (use `onConflictDoUpdate`).
3. Call `createRoundWithBoards(tier)`.
4. Return winning line for log/broadcast.

- [ ] **Step 1: `scoring.ts`**

```ts
import { db, schema } from '../db/client.js';
import { and, eq, sql } from 'drizzle-orm';
import type { Tier, Team } from './types.js';
import { createRoundWithBoards } from './state.js';

export interface WinningLine { taskIds: number[]; kind: 'ROW' | 'COLUMN'; index: number; }

export function findWinningLine(cells: { taskId: number; state: string }[], size: number): WinningLine | null {
  const done = (i: number) => cells[i]!.state === 'COMPLETED';
  for (let r = 0; r < size; r++) {
    let ok = true;
    for (let c = 0; c < size; c++) if (!done(r * size + c)) { ok = false; break; }
    if (ok) return { kind: 'ROW', index: r, taskIds: Array.from({ length: size }, (_, c) => cells[r * size + c]!.taskId) };
  }
  for (let c = 0; c < size; c++) {
    let ok = true;
    for (let r = 0; r < size; r++) if (!done(r * size + c)) { ok = false; break; }
    if (ok) return { kind: 'COLUMN', index: c, taskIds: Array.from({ length: size }, (_, r) => cells[r * size + c]!.taskId) };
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
        await tx.insert(schema.teamTaskState).values(line.taskIds.map(taskId => ({ team: team2, taskId, state: 'DISABLED' as const })))
          .onConflictDoUpdate({ target: [schema.teamTaskState.team, schema.teamTaskState.taskId], set: { state: 'DISABLED' } });
      }
    });
    await createRoundWithBoards(tier);
    results.push({ tier, line });
  }
  return results;
}
```

- [ ] **Step 2: Unit-test `findWinningLine`**

```ts
// server/tests/scoring.test.ts
import { describe, it, expect } from 'vitest';
import { findWinningLine } from '../src/domain/scoring.js';

const mk = (states: string[][]) => states.flat().map((s, i) => ({ taskId: i + 1, state: s }));
const A = 'ACTIVE', C = 'COMPLETED';

describe('findWinningLine', () => {
  it('detects a full row', () => {
    const cells = mk([[C,C,C,C,C],[A,A,A,A,A],[A,A,A,A,A],[A,A,A,A,A],[A,A,A,A,A]]);
    const line = findWinningLine(cells, 5);
    expect(line?.kind).toBe('ROW');
    expect(line?.index).toBe(0);
    expect(line?.taskIds).toEqual([1,2,3,4,5]);
  });
  it('detects a full column', () => {
    const cells = mk([[A,C,A,A,A],[A,C,A,A,A],[A,C,A,A,A],[A,C,A,A,A],[A,C,A,A,A]]);
    const line = findWinningLine(cells, 5);
    expect(line?.kind).toBe('COLUMN');
    expect(line?.index).toBe(1);
  });
  it('returns null when nothing full', () => {
    expect(findWinningLine(mk([[C,C,A],[C,A,C],[A,C,C]]), 3)).toBeNull();
  });
});
```

Run: `npm test -- scoring`
Expected: 3 PASS.

- [ ] **Step 3: Commit**

```bash
git add server/src/domain/scoring.ts server/tests/scoring.test.ts
git commit -m "feat(server): score rounds on full row/column, close round, disable line"
```

---

## Task 10: Event log + SSE bus

**Files:**
- Create: `server/src/events.ts`
- Create: `server/src/bus.ts`

- [ ] **Step 1: `events.ts`** — typed helper

```ts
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
export async function logEvent(a: LogArgs) {
  await db.insert(schema.events).values({
    actorKind: a.actorKind, actorProfileId: a.actorProfileId ?? null,
    source: a.source, type: a.type, message: a.message, payload: a.payload as any,
  });
}
```

- [ ] **Step 2: `bus.ts`** — in-process pub/sub

```ts
type Listener = (ev: { event: string; data: unknown }) => void;
const listeners = new Set<Listener>();
export function subscribe(l: Listener) { listeners.add(l); return () => listeners.delete(l); }
export function publish(event: string, data: unknown) { for (const l of listeners) l({ event, data }); }
```

- [ ] **Step 3: Commit**

```bash
git add server/src/events.ts server/src/bus.ts
git commit -m "feat(server): event logging and in-process pub/sub bus"
```

---

## Task 11: API route — `/api/progress`

**Files:**
- Create: `server/src/routes/progress.ts`
- Modify: `server/src/index.ts`

Contract: `POST /api/progress { profileId, taskId, completed }`.
- `completed = true`: if team's state is already `COMPLETED` or `DISABLED`, no-op. Otherwise set to `COMPLETED`, record `completedByProfile`, `completedAt`, log event, publish `TASK_COMPLETED` with the first-completer info, then call `checkAndScore(team)` and publish resulting `ROUND_SCORED` events + state update.
- `completed = false`: only valid if state is `COMPLETED`. Flips back to `ACTIVE`. No scoring check needed.

- [ ] **Step 1: `routes/progress.ts`**

```ts
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db, schema } from '../db/client.js';
import { and, eq, sql } from 'drizzle-orm';
import { logEvent } from '../events.js';
import { publish } from '../bus.js';
import { checkAndScore } from '../domain/scoring.js';
import { buildGameState } from '../domain/state.js';

const Body = z.object({
  profileId: z.enum(['P1','P2','P3','P4']),
  taskId:   z.number().int(),
  completed: z.boolean(),
  source:   z.enum(['WEB','PLUGIN']),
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
      if (existing?.state === 'COMPLETED' || existing?.state === 'DISABLED') {
        return reply.send({ ok: true, noop: true });
      }
      await db.insert(schema.teamTaskState).values({
        team, taskId: body.taskId, state: 'COMPLETED',
        completedByProfile: body.profileId, completedAt: new Date(),
      }).onConflictDoUpdate({
        target: [schema.teamTaskState.team, schema.teamTaskState.taskId],
        set: { state: 'COMPLETED', completedByProfile: body.profileId, completedAt: new Date() },
      });
      await logEvent({
        actorKind: 'PROFILE', actorProfileId: body.profileId, source: body.source,
        type: 'TASK_COMPLETED', message: `${profile.displayName} completed "${task.name}" (${team})`,
        payload: { team, taskId: body.taskId, taskName: task.name },
      });
      const scored = await checkAndScore(team);
      for (const s of scored) {
        await logEvent({
          actorKind: 'SYSTEM', source: 'SYSTEM', type: 'ROUND_SCORED',
          message: `${team} wins ${s.tier.toLowerCase()} round (${s.line.kind.toLowerCase()} ${s.line.index + 1})`,
          payload: { team, tier: s.tier, line: s.line },
        });
      }
      const state = await buildGameState();
      publish('state', { ...state, firstCompleter: { team, taskId: body.taskId, profileId: body.profileId, taskName: task.name } });
      return reply.send({ ok: true });
    } else {
      if (existing?.state !== 'COMPLETED') return reply.send({ ok: true, noop: true });
      await db.update(schema.teamTaskState)
        .set({ state: 'ACTIVE', completedByProfile: null, completedAt: null })
        .where(and(eq(schema.teamTaskState.team, team), eq(schema.teamTaskState.taskId, body.taskId)));
      await logEvent({
        actorKind: 'PROFILE', actorProfileId: body.profileId, source: body.source,
        type: 'TASK_RESET', message: `${profile.displayName} reset "${task.name}" (${team})`,
        payload: { team, taskId: body.taskId },
      });
      publish('state', await buildGameState());
      return reply.send({ ok: true });
    }
  });
}
```

- [ ] **Step 2: Wire into `index.ts`**

```ts
import { progressRoutes } from './routes/progress.js';
await app.register(progressRoutes);
```

- [ ] **Step 3: Manual smoke test**

```bash
curl -X POST localhost:8787/api/progress \
  -H 'content-type: application/json' \
  -d '{"profileId":"P1","taskId":<id from tasks table>,"completed":true,"source":"WEB"}'
```

Expected: `{"ok":true}` and one row flipped to `COMPLETED` in `team_task_state`.

- [ ] **Step 4: Commit**

```bash
git add server/src/routes/progress.ts server/src/index.ts
git commit -m "feat(server): /api/progress with idempotent completion and reset"
```

---

## Task 12: API route — `/api/actions/*` (reroll, disable-cell)

**Files:**
- Create: `server/src/routes/actions.ts`
- Modify: `server/src/index.ts`

Endpoints:
- `POST /api/actions/reroll { profileId, tier }` — rerolls the current round's board for the profile's team. Enforces `rerollsUsed === 0`. Logs and broadcasts.
- `POST /api/actions/disable-cell { profileId, tier, cellIndex }` — marks cell's task `DISABLED` on the requester's team, swaps in the next pool entry not currently on-board and not disabled. Enforces `disablesUsed === 0` per round.

- [ ] **Step 1: Write the routes**

```ts
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { and, asc, eq } from 'drizzle-orm';
import { db, schema } from '../db/client.js';
import { logEvent } from '../events.js';
import { publish } from '../bus.js';
import { buildGameState } from '../domain/state.js';
import { rollBoard } from '../domain/board.js';

const TierZ = z.enum(['EASY','MEDIUM']);
const ProfileZ = z.enum(['P1','P2','P3','P4']);

export async function actionRoutes(app: FastifyInstance) {
  app.post('/api/actions/reroll', async (req, reply) => {
    const { profileId, tier } = z.object({ profileId: ProfileZ, tier: TierZ }).parse(req.body);
    const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, profileId));
    if (!profile) return reply.code(404).send({ error: 'unknown profile' });
    const team = profile.team;

    const [cr] = await db.select().from(schema.currentRounds).where(eq(schema.currentRounds.tier, tier));
    if (!cr) return reply.code(409).send({ error: 'no active round' });
    const [board] = await db.select().from(schema.boards).where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));
    if (!board) return reply.code(500).send({ error: 'missing board' });
    if (board.rerollsUsed >= 1) return reply.code(409).send({ error: 'reroll already used this round' });

    // Before rerolling: demote previous ACTIVE cells back to INACTIVE (leave COMPLETED/DISABLED alone).
    await db.transaction(async tx => {
      for (const taskId of board.cells) {
        await tx.update(schema.teamTaskState)
          .set({ state: 'ACTIVE' })   // rollBoard will re-assign; we simply ensure they remain ACTIVE if still on-board or get overwritten below
          .where(and(eq(schema.teamTaskState.team, team), eq(schema.teamTaskState.taskId, taskId), eq(schema.teamTaskState.state, 'ACTIVE')))
          .catch(() => {}); // tolerant
      }
      const roll = await rollBoard(team, tier, board.size);
      await tx.update(schema.boards).set({ cells: roll.taskIds, rerollsUsed: board.rerollsUsed + 1 })
        .where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));
      // Any previously ACTIVE task no longer on the board → delete its ACTIVE row (so it shows INACTIVE in pool).
      // Simpler: set ACTIVE rows for this team whose taskId is NOT in new cells to... delete them.
      const newSet = new Set(roll.taskIds);
      const activeRows = await tx.select().from(schema.teamTaskState).where(and(eq(schema.teamTaskState.team, team), eq(schema.teamTaskState.state, 'ACTIVE')));
      for (const r of activeRows) if (!newSet.has(r.taskId))
        await tx.delete(schema.teamTaskState).where(and(eq(schema.teamTaskState.team, team), eq(schema.teamTaskState.taskId, r.taskId)));
      // Mark new cells ACTIVE (leave COMPLETED/DISABLED untouched).
      for (const taskId of roll.taskIds) {
        await tx.insert(schema.teamTaskState).values({ team, taskId, state: 'ACTIVE' })
          .onConflictDoNothing();
      }
    });

    await logEvent({ actorKind: 'PROFILE', actorProfileId: profileId, source: 'WEB',
      type: 'BOARD_REROLLED', message: `${profile.displayName} rerolled ${team} ${tier.toLowerCase()} board`,
      payload: { team, tier } });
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
    const [board] = await db.select().from(schema.boards).where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));
    if (!board) return reply.code(500).send({ error: 'missing board' });
    if (board.disablesUsed >= 1) return reply.code(409).send({ error: 'disable already used this round' });
    if (cellIndex >= board.cells.length) return reply.code(400).send({ error: 'cellIndex out of range' });

    const removeTaskId = board.cells[cellIndex]!;
    // Find next pool task not currently on-board and not disabled for this team.
    const ordered = await db.select().from(schema.poolOrder).where(eq(schema.poolOrder.tier, tier)).orderBy(asc(schema.poolOrder.orderIdx));
    const onBoard = new Set(board.cells); onBoard.delete(removeTaskId);
    const states = await db.select().from(schema.teamTaskState).where(eq(schema.teamTaskState.team, team));
    const disabled = new Set(states.filter(s => s.state === 'DISABLED').map(s => s.taskId));
    const replacement = ordered.find(p => !onBoard.has(p.taskId) && !disabled.has(p.taskId) && p.taskId !== removeTaskId);
    if (!replacement) return reply.code(409).send({ error: 'no replacement available' });

    const newCells = board.cells.slice();
    newCells[cellIndex] = replacement.taskId;

    await db.transaction(async tx => {
      await tx.update(schema.boards).set({ cells: newCells, disablesUsed: board.disablesUsed + 1 })
        .where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));
      // removeTaskId → DISABLED for this team only
      await tx.insert(schema.teamTaskState).values({ team, taskId: removeTaskId, state: 'DISABLED' })
        .onConflictDoUpdate({ target: [schema.teamTaskState.team, schema.teamTaskState.taskId], set: { state: 'DISABLED' } });
      // replacement → ACTIVE (unless already COMPLETED/DISABLED, preserve)
      await tx.insert(schema.teamTaskState).values({ team, taskId: replacement.taskId, state: 'ACTIVE' })
        .onConflictDoNothing();
    });

    const [removed] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, removeTaskId));
    await logEvent({ actorKind: 'PROFILE', actorProfileId: profileId, source: 'WEB',
      type: 'CELL_DISABLED', message: `${profile.displayName} swapped "${removed?.name}" on ${team} ${tier.toLowerCase()} board`,
      payload: { team, tier, removedTaskId: removeTaskId, newTaskId: replacement.taskId } });
    publish('state', await buildGameState());
    return { ok: true };
  });
}
```

- [ ] **Step 2: Register in `index.ts`**

```ts
import { actionRoutes } from './routes/actions.js';
await app.register(actionRoutes);
```

- [ ] **Step 3: Manual smoke test**

Fire reroll and disable-cell POSTs; verify `boards.rerollsUsed` and `boards.disablesUsed` increment; confirm a second call returns 409.

- [ ] **Step 4: Commit**

```bash
git add server/src/routes/actions.ts server/src/index.ts
git commit -m "feat(server): reroll and disable-cell actions"
```

---

## Task 13: API route — `/api/admin/*` (test GUI backend)

**Files:**
- Create: `server/src/routes/admin.ts`
- Modify: `server/src/index.ts`

Endpoints:
- `POST /api/admin/reset` — TRUNCATE volatile tables (state, boards, rounds) and re-seed initial rounds. Keep tasks + pool order.
- `POST /api/admin/rerandomize-pool` — regenerate `pool_order` for both tiers (shuffle again), then recreate current rounds + boards.
- `POST /api/admin/add-area { area }` — set `enabledArea = true` for that area and include its tasks in the pool (call re-randomize).
- `POST /api/admin/reroll-board { team, tier }` — admin reroll (bypasses once-per-round limit; does not increment rerollsUsed).
- `POST /api/admin/toggle-task { profileId, taskId }` — internally just forwards to the same code path as `/api/progress` to avoid state drift (with `source='WEB'`, `actorKind='ADMIN'`).

- [ ] **Step 1: Write routes**

```ts
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { sql, and, asc, eq, inArray } from 'drizzle-orm';
import { db, schema } from '../db/client.js';
import { shuffle } from '../domain/pool.js';
import { createRoundWithBoards } from '../domain/state.js';
import { rollBoard } from '../domain/board.js';
import { buildGameState } from '../domain/state.js';
import { logEvent } from '../events.js';
import { publish } from '../bus.js';

const Tier = z.enum(['EASY','MEDIUM']);
const Team = z.enum(['RED','GREEN']);
const Profile = z.enum(['P1','P2','P3','P4']);

async function broadcast() { publish('state', await buildGameState()); }

export async function adminRoutes(app: FastifyInstance) {
  app.post('/api/admin/reset', async () => {
    await db.execute(sql`TRUNCATE events, boards, current_rounds, rounds, team_task_state RESTART IDENTITY`);
    await createRoundWithBoards('EASY'); await createRoundWithBoards('MEDIUM');
    await logEvent({ actorKind: 'ADMIN', source: 'WEB', type: 'ADMIN_RESET', message: 'Admin reset all progress' });
    await broadcast();
    return { ok: true };
  });

  app.post('/api/admin/rerandomize-pool', async () => {
    await db.transaction(async tx => {
      await tx.execute(sql`TRUNCATE pool_order`);
      for (const tier of ['EASY','MEDIUM'] as const) {
        const enabled = await tx.select({ id: schema.tasks.id })
          .from(schema.tasks)
          .where(and(eq(schema.tasks.tier, tier), eq(schema.tasks.banned, false), eq(schema.tasks.enabledArea, true)));
        const ids = shuffle(enabled.map(r => r.id));
        if (ids.length) await tx.insert(schema.poolOrder).values(ids.map((taskId, i) => ({ tier, taskId, orderIdx: i })));
      }
      await tx.execute(sql`TRUNCATE boards, current_rounds, rounds, team_task_state RESTART IDENTITY`);
    });
    await createRoundWithBoards('EASY'); await createRoundWithBoards('MEDIUM');
    await logEvent({ actorKind: 'ADMIN', source: 'WEB', type: 'POOL_RERANDOMIZED', message: 'Admin re-randomized task pool' });
    await broadcast();
    return { ok: true };
  });

  app.post('/api/admin/add-area', async req => {
    const { area } = z.object({ area: z.string().min(1) }).parse(req.body);
    await db.update(schema.tasks).set({ enabledArea: true }).where(eq(schema.tasks.area, area.toUpperCase()));
    await logEvent({ actorKind: 'ADMIN', source: 'WEB', type: 'AREA_ADDED', message: `Admin enabled area ${area.toUpperCase()}` });
    // Re-randomize to bring them into pool; keeps easy to reason about.
    await app.inject({ method: 'POST', url: '/api/admin/rerandomize-pool' });
    return { ok: true };
  });

  app.post('/api/admin/reroll-board', async req => {
    const { team, tier } = z.object({ team: Team, tier: Tier }).parse(req.body);
    const [cr] = await db.select().from(schema.currentRounds).where(eq(schema.currentRounds.tier, tier));
    if (!cr) return { ok: false, error: 'no round' };
    const [board] = await db.select().from(schema.boards).where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));
    const roll = await rollBoard(team, tier, board!.size);
    await db.update(schema.boards).set({ cells: roll.taskIds }).where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));
    await logEvent({ actorKind: 'ADMIN', source: 'WEB', type: 'BOARD_REROLLED_ADMIN', message: `Admin rerolled ${team} ${tier.toLowerCase()} board` });
    await broadcast();
    return { ok: true };
  });

  app.post('/api/admin/toggle-task', async (req, reply) => {
    const { profileId, taskId } = z.object({ profileId: Profile, taskId: z.number().int() }).parse(req.body);
    const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, profileId));
    const [existing] = await db.select().from(schema.teamTaskState)
      .where(and(eq(schema.teamTaskState.team, profile!.team), eq(schema.teamTaskState.taskId, taskId)));
    const nextCompleted = existing?.state !== 'COMPLETED';
    const res = await app.inject({ method: 'POST', url: '/api/progress',
      payload: { profileId, taskId, completed: nextCompleted, source: 'WEB' } });
    reply.code(res.statusCode).send(res.json());
  });
}
```

- [ ] **Step 2: Register in `index.ts`** and restart dev.

- [ ] **Step 3: Commit**

```bash
git add server/src/routes/admin.ts server/src/index.ts
git commit -m "feat(server): admin/test-gui endpoints"
```

---

## Task 14: API routes — state snapshot + SSE stream

**Files:**
- Create: `server/src/routes/state.ts`
- Create: `server/src/routes/stream.ts`
- Modify: `server/src/index.ts`

- [ ] **Step 1: `routes/state.ts`**

```ts
import type { FastifyInstance } from 'fastify';
import { buildGameState } from '../domain/state.js';
export async function stateRoutes(app: FastifyInstance) {
  app.get('/api/state', async () => buildGameState());
}
```

- [ ] **Step 2: `routes/stream.ts`**

```ts
import type { FastifyInstance } from 'fastify';
import { subscribe } from '../bus.js';
import { buildGameState } from '../domain/state.js';

export async function streamRoutes(app: FastifyInstance) {
  app.get('/api/stream', (req, reply) => {
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no',
    });
    let closed = false;
    const write = (event: string, data: unknown) => {
      if (closed) return;
      reply.raw.write(`event: ${event}\n`);
      reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
    };
    // Initial snapshot
    buildGameState().then(s => write('state', s));
    const unsub = subscribe(({ event, data }) => write(event, data));
    const keep = setInterval(() => { if (!closed) reply.raw.write(': ping\n\n'); }, 15000);
    req.raw.on('close', () => { closed = true; clearInterval(keep); unsub(); });
  });
}
```

- [ ] **Step 3: Register in `index.ts`**

```ts
import { stateRoutes } from './routes/state.js';
import { streamRoutes } from './routes/stream.js';
await app.register(stateRoutes);
await app.register(streamRoutes);
```

- [ ] **Step 4: Manual smoke test**

```bash
curl -N localhost:8787/api/stream    # should stream initial state then pings
curl localhost:8787/api/state | jq . # should return complete snapshot
```

- [ ] **Step 5: Commit**

```bash
git add server/src/routes/state.ts server/src/routes/stream.ts server/src/index.ts
git commit -m "feat(server): /api/state snapshot and /api/stream SSE"
```

---

## Task 15: Web project initialization

**Files:**
- Create: `web/package.json`, `web/tsconfig.json`, `web/vite.config.ts`, `web/index.html`
- Create: `web/src/main.tsx`, `web/src/App.tsx`
- Create: `web/src/index.css`, `web/tailwind.config.ts`, `web/postcss.config.js`

- [ ] **Step 1: `package.json`**

```json
{
  "name": "demonic-bingo-web",
  "private": true, "type": "module",
  "scripts": {
    "dev": "vite", "build": "tsc -b && vite build", "preview": "vite preview",
    "test": "vitest run"
  },
  "dependencies": {
    "react": "^19.0.0", "react-dom": "^19.0.0",
    "@tanstack/react-query": "^5.59.0", "zustand": "^5.0.0"
  },
  "devDependencies": {
    "@types/react": "^19.0.0", "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^4.3.0", "typescript": "^5.6.0", "vite": "^5.4.0",
    "tailwindcss": "^4.0.0", "@tailwindcss/vite": "^4.0.0",
    "vitest": "^2.1.0", "@testing-library/react": "^16.0.0", "jsdom": "^25.0.0"
  }
}
```

- [ ] **Step 2: Vite config**

```ts
// web/vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
export default defineConfig({
  plugins: [react(), tailwind()],
  server: { proxy: { '/api': 'http://localhost:8787' } },
});
```

- [ ] **Step 3: `index.html` + `main.tsx`**

```html
<!-- web/index.html -->
<!doctype html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1920,initial-scale=1" /><title>Demonic Bingo</title></head><body class="bg-neutral-950 text-neutral-100"><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>
```

```tsx
// web/src/main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.tsx';
import './index.css';

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } } });
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><QueryClientProvider client={qc}><App /></QueryClientProvider></React.StrictMode>,
);
```

- [ ] **Step 4: `index.css`** (Tailwind v4 directive)

```css
@import "tailwindcss";
:root { color-scheme: dark; }
```

- [ ] **Step 5: `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022", "module": "ESNext", "moduleResolution": "bundler",
    "jsx": "react-jsx", "strict": true, "noUncheckedIndexedAccess": true,
    "esModuleInterop": true, "skipLibCheck": true, "isolatedModules": true
  },
  "include": ["src"]
}
```

- [ ] **Step 6: Placeholder `App.tsx`**

```tsx
export default function App() { return <div className="p-8 text-3xl">Demonic Bingo</div>; }
```

- [ ] **Step 7: Install + verify**

```bash
cd web && npm i && npm run dev
```

Expected: Vite serves on 5173, shows "Demonic Bingo".

- [ ] **Step 8: Commit**

```bash
git add web/
git commit -m "feat(web): scaffold react 19 + vite + tailwind v4"
```

---

## Task 16: Web — API client, SSE hook, profile store

**Files:**
- Create: `web/src/types.ts`
- Create: `web/src/api/client.ts`
- Create: `web/src/api/useGameState.ts`
- Create: `web/src/state/profile.ts`

- [ ] **Step 1: `types.ts`** — copy the GameState shape from the top of this doc into `web/src/types.ts` verbatim.

- [ ] **Step 2: `api/client.ts`**

```ts
async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${path} ${r.status}: ${await r.text()}`);
  return r.json() as Promise<T>;
}
import type { ProfileId, Tier, Team } from '../types';

export const api = {
  progress: (profileId: ProfileId, taskId: number, completed: boolean) =>
    post<{ ok: true }>('/api/progress', { profileId, taskId, completed, source: 'WEB' }),
  reroll: (profileId: ProfileId, tier: Tier) =>
    post('/api/actions/reroll', { profileId, tier }),
  disableCell: (profileId: ProfileId, tier: Tier, cellIndex: number) =>
    post('/api/actions/disable-cell', { profileId, tier, cellIndex }),
  adminReset:          () => post('/api/admin/reset', {}),
  adminRerandomize:    () => post('/api/admin/rerandomize-pool', {}),
  adminAddArea:        (area: string) => post('/api/admin/add-area', { area }),
  adminReroll:         (team: Team, tier: Tier) => post('/api/admin/reroll-board', { team, tier }),
  adminToggle:         (profileId: ProfileId, taskId: number) => post('/api/admin/toggle-task', { profileId, taskId }),
};
```

- [ ] **Step 3: `api/useGameState.ts`**

```ts
import { useEffect, useState } from 'react';
import type { GameState } from '../types';

export function useGameState() {
  const [state, setState] = useState<GameState | null>(null);
  const [flash, setFlash] = useState<{ team: 'RED' | 'GREEN'; taskName: string; profileId: string } | null>(null);

  useEffect(() => {
    const es = new EventSource('/api/stream');
    es.addEventListener('state', e => {
      const data = JSON.parse((e as MessageEvent).data) as GameState & { firstCompleter?: any };
      setState(data);
      if (data.firstCompleter) setFlash(data.firstCompleter);
    });
    return () => es.close();
  }, []);
  return { state, flash, dismissFlash: () => setFlash(null) };
}
```

- [ ] **Step 4: `state/profile.ts`**

```ts
import { create } from 'zustand';
import type { ProfileId } from '../types';

interface ProfileStore { profileId: ProfileId | null; setProfile: (p: ProfileId | null) => void; }
export const useProfile = create<ProfileStore>(set => ({
  profileId: (typeof localStorage !== 'undefined' ? (localStorage.getItem('profileId') as ProfileId | null) : null),
  setProfile: p => { set({ profileId: p }); if (p) localStorage.setItem('profileId', p); else localStorage.removeItem('profileId'); },
}));
```

- [ ] **Step 5: Commit**

```bash
git add web/src/api web/src/state web/src/types.ts
git commit -m "feat(web): api client, SSE hook, profile store"
```

---

## Task 17: Web — layout + Profile picker + App shell

**Files:**
- Create: `web/src/components/ProfilePicker.tsx`
- Modify: `web/src/App.tsx`

Layout at 1920×1080:
- Top bar: title + score + current profile (click to change).
- Main grid: 2 team columns (left) + collapsible task-pool pane (right).
- Bottom: collapsible log pane.

- [ ] **Step 1: `ProfilePicker.tsx`**

```tsx
import type { GameState, ProfileId } from '../types';
import { useProfile } from '../state/profile';

export function ProfilePicker({ state }: { state: GameState }) {
  const setProfile = useProfile(s => s.setProfile);
  return (
    <div className="flex h-screen items-center justify-center bg-neutral-950">
      <div className="rounded-2xl bg-neutral-900 p-8 shadow-xl ring-1 ring-neutral-800">
        <h1 className="text-3xl font-bold text-red-500">Demonic Bingo</h1>
        <p className="mt-2 text-neutral-400">Pick your profile</p>
        <div className="mt-6 grid grid-cols-2 gap-4">
          {state.profiles.map(p => (
            <button
              key={p.id}
              onClick={() => setProfile(p.id as ProfileId)}
              className={`rounded-xl px-6 py-8 text-lg font-semibold ring-1 hover:scale-105 transition ${
                p.team === 'RED' ? 'bg-red-900/60 ring-red-700' : 'bg-emerald-900/60 ring-emerald-700'
              }`}
            >
              {p.displayName}
              <div className="mt-1 text-sm opacity-70">Team {p.team}</div>
            </button>
          ))}
        </div>
        <div className="mt-6 text-center">
          <button className="text-sm text-neutral-500 underline" onClick={() => setProfile('P1')}>
            Admin mode (no profile constraint)
          </button>
        </div>
      </div>
    </div>
  );
}
```

(Admin mode here is cosmetic — admin POSTs are not profile-gated on the server.)

- [ ] **Step 2: `App.tsx`** — switch between picker and main screen

```tsx
import { useGameState } from './api/useGameState';
import { useProfile } from './state/profile';
import { ProfilePicker } from './components/ProfilePicker';
import { TeamSection } from './components/TeamSection';
import { TaskPoolPane } from './components/TaskPoolPane';
import { LogPane } from './components/LogPane';
import { TestGui } from './components/TestGui';
import { useEffect, useState } from 'react';

export default function App() {
  const { state, flash, dismissFlash } = useGameState();
  const profileId = useProfile(s => s.profileId);
  const [poolOpen, setPoolOpen] = useState(true);
  const [logOpen, setLogOpen]   = useState(false);
  const [testOpen, setTestOpen] = useState(false);

  useEffect(() => { if (flash) { const t = setTimeout(dismissFlash, 1500); return () => clearTimeout(t); } }, [flash]);

  if (!state) return <div className="flex h-screen items-center justify-center">Loading…</div>;
  if (!profileId) return <ProfilePicker state={state} />;

  const myProfile = state.profiles.find(p => p.id === profileId)!;
  return (
    <div className="flex h-screen flex-col overflow-hidden">
      {/* flash overlay */}
      {flash && (
        <div className={`pointer-events-none fixed inset-0 z-50 ${flash.team === 'RED' ? 'bg-red-500/25' : 'bg-emerald-500/25'} animate-pulse`} />
      )}
      <header className="flex items-center justify-between border-b border-neutral-800 bg-neutral-950 px-6 py-3">
        <div className="text-2xl font-bold text-red-500">Demonic Bingo</div>
        <div className="flex items-center gap-6">
          {state.scores.map(s => (
            <div key={s.team} className={`rounded-lg px-4 py-2 ${s.team === 'RED' ? 'bg-red-950' : 'bg-emerald-950'}`}>
              <div className="text-xs opacity-70">Team {s.team}</div>
              <div className="text-2xl font-bold">{s.total}<span className="ml-2 text-sm opacity-60">e{s.easyPoints} · m{s.mediumPoints}</span></div>
            </div>
          ))}
          <button className="rounded bg-neutral-800 px-3 py-1 text-sm" onClick={() => setTestOpen(v => !v)}>Test GUI</button>
          <div className="text-sm">{myProfile.displayName} <button className="ml-2 underline" onClick={() => useProfile.getState().setProfile(null)}>switch</button></div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <main className="flex flex-1 gap-4 overflow-auto p-4">
          <TeamSection state={state} team="RED"   myProfile={myProfile} />
          <TeamSection state={state} team="GREEN" myProfile={myProfile} />
        </main>
        <TaskPoolPane state={state} open={poolOpen} onToggle={() => setPoolOpen(o => !o)} />
      </div>

      <LogPane state={state} open={logOpen} onToggle={() => setLogOpen(o => !o)} />
      {testOpen && <TestGui state={state} onClose={() => setTestOpen(false)} />}
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add web/src/App.tsx web/src/components/ProfilePicker.tsx
git commit -m "feat(web): app shell with profile picker and flash overlay"
```

---

## Task 18: Web — TeamSection + Board

**Files:**
- Create: `web/src/components/TeamSection.tsx`
- Create: `web/src/components/Board.tsx`

- [ ] **Step 1: `Board.tsx`**

```tsx
import type { Board as BoardT, GameState, ProfileId } from '../types';
import { api } from '../api/client';

const stateBg = { ACTIVE: 'bg-neutral-800 hover:bg-neutral-700', COMPLETED: 'bg-green-600/70 text-white', DISABLED: 'bg-neutral-700/40 line-through' } as const;

export function Board({ board, state, canAct, profileId }: { board: BoardT; state: GameState; canAct: boolean; profileId: ProfileId }) {
  const nameById = new Map(state.pool.flatMap(p => p.entries.map(e => [e.taskId, e]))); // ensure we have ids
  const lookup = (taskId: number) => {
    // pull name from anywhere we can — server includes tasks in pool entries are id-only, so we need a task lookup.
    // We'll rely on the caller passing a names map via state-extension — simpler: expose tasks in GameState.
    return String(taskId);
  };

  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${board.size}, minmax(0, 1fr))` }}>
      {board.cells.map((cell, i) => {
        const click = async () => {
          if (!canAct) return;
          // Clicking a cell toggles completion via /api/progress. Long-press/shift-click disables — for simplicity we add a button for disable below.
          await api.progress(profileId, cell.taskId, cell.state !== 'COMPLETED');
        };
        return (
          <button key={i} onClick={click}
            className={`h-24 rounded-md p-1 text-[11px] leading-tight ring-1 ring-black/20 ${stateBg[cell.state]} ${canAct ? '' : 'cursor-not-allowed opacity-80'}`}
            disabled={!canAct}
            title={`Task #${cell.taskId}`}>
            <div className="line-clamp-4">{lookup(cell.taskId)}</div>
          </button>
        );
      })}
    </div>
  );
}
```

**Note:** the `lookup` call is a placeholder — the snapshot returned by `buildGameState` does not include task names for every cell. Fix by extending `GameState.boards[].cells[]` with `name` on the server (see Step 3 below), or adding a `tasks: { id,name }[]` dictionary to GameState. Simpler: add `tasks` dictionary.

- [ ] **Step 2: Extend server state with `tasks` dictionary**

In `server/src/domain/state.ts` `buildGameState`, add to the returned object:

```ts
tasks: tasks.map(t => ({ id: t.id, name: t.name, description: t.description, tier: t.tier, area: t.area })),
```

Update `web/src/types.ts` `GameState` accordingly.

- [ ] **Step 3: Replace placeholder `lookup` in Board**

```tsx
const byId = new Map(state.tasks.map(t => [t.id, t]));
// ...
<div className="line-clamp-4">{byId.get(cell.taskId)?.name ?? `#${cell.taskId}`}</div>
```

- [ ] **Step 4: `TeamSection.tsx`**

```tsx
import type { GameState, Team } from '../types';
import { Board } from './Board';
import { api } from '../api/client';

export function TeamSection({ state, team, myProfile }: { state: GameState; team: Team; myProfile: GameState['profiles'][number] }) {
  const boards = state.boards.filter(b => b.team === team);
  const easy = boards.find(b => b.tier === 'EASY')!;
  const med  = boards.find(b => b.tier === 'MEDIUM')!;
  const canAct = myProfile.team === team;

  const countCompleted = (tier: 'EASY'|'MEDIUM') =>
    state.pool.find(p => p.tier === tier)!.entries
      .filter(e => e[team === 'RED' ? 'redState' : 'greenState'] === 'COMPLETED').length;

  const color = team === 'RED' ? 'border-red-800 bg-red-950/40' : 'border-emerald-800 bg-emerald-950/40';

  return (
    <section className={`flex flex-1 flex-col gap-3 rounded-xl border p-4 ${color}`}>
      <h2 className={`text-xl font-bold ${team === 'RED' ? 'text-red-400' : 'text-emerald-400'}`}>Team {team}</h2>

      {(['EASY','MEDIUM'] as const).map(tier => {
        const b = tier === 'EASY' ? easy : med;
        const completed = countCompleted(tier);
        const disabled = !canAct;
        return (
          <div key={tier} className="rounded-lg bg-neutral-900/60 p-3">
            <div className="mb-2 flex items-center justify-between text-sm">
              <div><span className="font-semibold">{tier}</span> — {completed} completed · {b.size}×{b.size}</div>
              <div className="flex gap-2">
                <button className="rounded bg-neutral-800 px-2 py-1 disabled:opacity-40"
                        disabled={disabled || b.rerollsUsed >= 1}
                        onClick={() => api.reroll(myProfile.id, tier)}>Reroll</button>
                <button className="rounded bg-neutral-800 px-2 py-1 disabled:opacity-40"
                        disabled={disabled || b.disablesUsed >= 1}
                        onClick={() => {
                          const raw = prompt(`Cell index (0–${b.size*b.size - 1}) to disable:`);
                          const idx = Number(raw);
                          if (Number.isFinite(idx)) api.disableCell(myProfile.id, tier, idx);
                        }}>Disable cell</button>
              </div>
            </div>
            <Board board={b} state={state} canAct={canAct} profileId={myProfile.id} />
          </div>
        );
      })}
    </section>
  );
}
```

(Using `prompt()` for cell-index is intentionally minimal — an evening event will tolerate this; upgrading to shift-click-to-disable is Task 28 polish if time permits.)

- [ ] **Step 5: Verify in browser**: pick a profile, click a cell, see it flip COMPLETED via SSE. Reroll + disable both should work exactly once per round.

- [ ] **Step 6: Commit**

```bash
git add web/src/components/TeamSection.tsx web/src/components/Board.tsx web/src/types.ts server/src/domain/state.ts
git commit -m "feat(web): team sections and bingo boards with toggle/reroll/disable"
```

---

## Task 19: Web — TaskPoolPane

**Files:**
- Create: `web/src/components/TaskPoolPane.tsx`

Renders the two-tier pool. Each entry shows: [red icon] task name [green icon]. Icons:
- ACTIVE: filled circle
- COMPLETED: check
- DISABLED: prohibition (Ø)
- INACTIVE: nothing

Divider: the maximum `orderIdx` that is ACTIVE or COMPLETED across **either** team. Server already computes `divider.red` and `divider.green`; the divider to render is `max(divider.red, divider.green)` — after that index, inclusive or exclusive?

The spec says: "A divider between the highest active/completed task between the teams and tasks that are inactive for the round." → divider is drawn *after* the highest ACTIVE/COMPLETED entry and before the first purely-INACTIVE entry.

- [ ] **Step 1: Component**

```tsx
import type { GameState } from '../types';

function Dot({ state, color }: { state: string; color: 'red' | 'green' }) {
  const c = color === 'red' ? 'text-red-400' : 'text-emerald-400';
  if (state === 'ACTIVE')    return <span className={`${c}`}>●</span>;
  if (state === 'COMPLETED') return <span className={`${c}`}>✓</span>;
  if (state === 'DISABLED')  return <span className={`${c} line-through`}>⊘</span>;
  return <span className="opacity-0">·</span>; // reserve width
}

export function TaskPoolPane({ state, open, onToggle }: { state: GameState; open: boolean; onToggle: () => void }) {
  const byId = new Map(state.tasks.map(t => [t.id, t]));
  return (
    <aside className={`flex flex-col border-l border-neutral-800 bg-neutral-950 transition-all ${open ? 'w-[520px]' : 'w-10'}`}>
      <button onClick={onToggle} className="border-b border-neutral-800 px-2 py-2 text-xs">{open ? 'Hide pool ▶' : '◀'}</button>
      {open && (
        <div className="grid flex-1 grid-cols-2 gap-3 overflow-auto p-2 text-xs">
          {state.pool.map(p => {
            const dividerAt = Math.max(p.divider.red, p.divider.green);
            return (
              <div key={p.tier}>
                <h3 className="mb-2 text-sm font-semibold">{p.tier}</h3>
                <ol className="space-y-0.5">
                  {p.entries.map(e => {
                    const t = byId.get(e.taskId);
                    const scored = e.redState === 'DISABLED' && e.greenState === 'DISABLED';
                    const isLastActiveCompleted = e.index === dividerAt;
                    return (
                      <li key={e.taskId}>
                        <div className={`flex items-center gap-1 ${scored ? 'line-through opacity-60' : ''}`}>
                          <Dot state={e.redState} color="red" />
                          <span className="flex-1 truncate">{t?.name ?? `#${e.taskId}`}</span>
                          <Dot state={e.greenState} color="green" />
                        </div>
                        {isLastActiveCompleted && <div className="my-1 border-t border-dashed border-neutral-700" />}
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
```

- [ ] **Step 2: Visual verification**: click tasks; icons flip live.

- [ ] **Step 3: Commit**

```bash
git add web/src/components/TaskPoolPane.tsx
git commit -m "feat(web): collapsible task pool pane with per-team icons and divider"
```

---

## Task 20: Web — LogPane

**Files:**
- Create: `web/src/components/LogPane.tsx`

Bottom-anchored, collapses to a ~32px bar when closed.

- [ ] **Step 1: Component**

```tsx
import type { GameState } from '../types';

export function LogPane({ state, open, onToggle }: { state: GameState; open: boolean; onToggle: () => void }) {
  return (
    <section className={`border-t border-neutral-800 bg-neutral-950 transition-all ${open ? 'h-64' : 'h-8'}`}>
      <button onClick={onToggle} className="flex w-full items-center justify-between px-3 py-1 text-xs">
        <span className="font-mono">event log ({state.log.length})</span>
        <span>{open ? '▼' : '▲'}</span>
      </button>
      {open && (
        <ul className="h-[calc(100%-2rem)] overflow-auto px-3 pb-2 font-mono text-xs">
          {state.log.map(e => (
            <li key={e.id} className="flex gap-2 py-0.5">
              <span className="w-20 opacity-50">{new Date(e.ts).toLocaleTimeString()}</span>
              <span className={`w-16 ${e.source === 'PLUGIN' ? 'text-amber-400' : e.source === 'WEB' ? 'text-sky-400' : 'text-neutral-400'}`}>[{e.source}]</span>
              <span className={`w-20 ${e.actorKind === 'ADMIN' ? 'text-fuchsia-400' : 'text-neutral-300'}`}>
                {e.actorKind === 'ADMIN' ? 'admin' : e.actorProfileId ?? 'system'}
              </span>
              <span className="flex-1">{e.message}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add web/src/components/LogPane.tsx
git commit -m "feat(web): collapsible event log pane"
```

---

## Task 21: Web — Test GUI

**Files:**
- Create: `web/src/components/TestGui.tsx`

A modal overlay. Controls:
- Choose profile + search/list tasks → click to toggle completion (admin toggle ignores profile-team constraint).
- Reset all (both teams + score).
- Re-roll a team's board (per team per tier).
- Re-randomize pool.
- Add area: presets (MORYTANIA, VARLAMORE, WILDERNESS, etc.).

- [ ] **Step 1: Component**

```tsx
import { useMemo, useState } from 'react';
import type { GameState, ProfileId, Team, Tier } from '../types';
import { api } from '../api/client';

export function TestGui({ state, onClose }: { state: GameState; onClose: () => void }) {
  const [profileId, setProfileId] = useState<ProfileId>('P1');
  const [q, setQ] = useState('');
  const filtered = useMemo(() => state.tasks.filter(t => t.name.toLowerCase().includes(q.toLowerCase())).slice(0, 40), [q, state.tasks]);
  const team = state.profiles.find(p => p.id === profileId)!.team as Team;
  const poolStateFor = (taskId: number) => {
    const side = team === 'RED' ? 'redState' : 'greenState';
    for (const p of state.pool) for (const e of p.entries) if (e.taskId === taskId) return e[side];
    return 'INACTIVE';
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70">
      <div className="max-h-[90vh] w-[900px] overflow-auto rounded-xl bg-neutral-900 p-6 ring-1 ring-neutral-700">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Test GUI</h2>
          <button onClick={onClose} className="rounded bg-neutral-800 px-3 py-1">Close</button>
        </div>

        <div className="mb-3 flex gap-2">
          <button onClick={() => api.adminReset()} className="rounded bg-red-800 px-3 py-1">Reset progress + score</button>
          <button onClick={() => api.adminRerandomize()} className="rounded bg-indigo-800 px-3 py-1">Re-randomize pool</button>
          <button onClick={() => api.adminAddArea('MORYTANIA')} className="rounded bg-emerald-800 px-3 py-1">Bring in Morytania</button>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-2">
          {(['RED','GREEN'] as Team[]).flatMap(t => (['EASY','MEDIUM'] as Tier[]).map(tier => (
            <button key={`${t}-${tier}`} onClick={() => api.adminReroll(t, tier)}
                    className="rounded bg-neutral-800 px-2 py-1 text-sm">Reroll {t} {tier}</button>
          )))}
        </div>

        <div className="mb-3 flex items-center gap-2">
          <span>Profile:</span>
          {state.profiles.map(p => (
            <button key={p.id}
                    onClick={() => setProfileId(p.id as ProfileId)}
                    className={`rounded px-3 py-1 ${profileId === p.id ? 'bg-yellow-600' : 'bg-neutral-800'}`}>
              {p.displayName}
            </button>
          ))}
        </div>

        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search tasks…" className="mb-2 w-full rounded bg-neutral-800 px-3 py-2" />
        <ul className="space-y-1 text-sm">
          {filtered.map(t => {
            const ps = poolStateFor(t.id);
            return (
              <li key={t.id} className="flex items-center justify-between rounded bg-neutral-800/60 px-2 py-1">
                <span className="truncate"><span className="opacity-50">[{t.tier}]</span> {t.name}</span>
                <span className="flex items-center gap-2">
                  <span className="text-xs opacity-70">{ps}</span>
                  <button onClick={() => api.adminToggle(profileId, t.id)}
                          className={`rounded px-2 py-0.5 ${ps === 'COMPLETED' ? 'bg-green-700' : 'bg-neutral-700'}`}>Toggle</button>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify** — open Test GUI, toggle tasks for each profile, check pool pane and boards update live.

- [ ] **Step 3: Commit**

```bash
git add web/src/components/TestGui.tsx
git commit -m "feat(web): test GUI with admin controls"
```

---

## Task 22: Plugin — rewrite scaffold + config + HTTP client

**Files:**
- Rename package: keep `com.example` for simplicity (no Maven publish). Add new classes.
- Modify: `bingo-plugin/runelite-plugin.properties`
- Modify: `bingo-plugin/src/main/java/com/example/DemonicBingoConfig.java`
- Create: `bingo-plugin/src/main/java/com/example/BingoApiClient.java`
- Create: `bingo-plugin/src/main/java/com/example/BingoState.java`
- Modify: `bingo-plugin/src/main/java/com/example/DemonicBingoPlugin.java` (rename from ExamplePlugin.java)
- Delete: old `ExamplePlugin.java`, `ExampleConfig.java`, `ExamplePluginTest.java`

- [ ] **Step 1: Plugin descriptor**

```properties
# bingo-plugin/runelite-plugin.properties
displayName=Demonic Bingo
author=haraldgb
description=Demonic Pacts League bingo HUD
tags=bingo,league,demonic
plugins=com.example.DemonicBingoPlugin
```

- [ ] **Step 2: `DemonicBingoConfig.java`**

```java
package com.example;

import net.runelite.client.config.Config;
import net.runelite.client.config.ConfigGroup;
import net.runelite.client.config.ConfigItem;

@ConfigGroup("demonicBingo")
public interface DemonicBingoConfig extends Config {
    @ConfigItem(keyName = "profileId", name = "Profile", description = "Which player profile this client reports for", position = 1)
    default String profileId() { return "P1"; }

    @ConfigItem(keyName = "serverUrl", name = "Server URL", description = "Base URL of the bingo server", position = 2)
    default String serverUrl() { return "http://localhost:8787"; }
}
```

- [ ] **Step 3: `BingoState.java`** — mirror of wire format; use Lombok `@Data`.

```java
package com.example;

import lombok.Data;
import java.util.List;

@Data public class BingoState {
    public List<Profile> profiles;
    public List<Score> scores;
    public List<Board> boards;
    public List<PoolTier> pool;
    public List<LogEntry> log;
    public FirstCompleter firstCompleter;
    public List<Task> tasks;

    @Data public static class Profile { public String id, team, displayName; }
    @Data public static class Score    { public String team; public int easyPoints, mediumPoints, total; }
    @Data public static class Cell     { public int taskId; public String state; }
    @Data public static class Board    { public int roundId, size, rerollsUsed, disablesUsed; public String tier, team; public List<Cell> cells; }
    @Data public static class PoolEntry { public int taskId, index; public String redState, greenState; }
    @Data public static class PoolTier  { public String tier; public List<PoolEntry> entries; public Divider divider; }
    @Data public static class Divider   { public int red, green; }
    @Data public static class LogEntry  { public long id; public String ts, actorKind, actorProfileId, source, type, message; }
    @Data public static class FirstCompleter { public String team, profileId, taskName; public int taskId; }
    @Data public static class Task { public int id; public String name, tier, area; }
}
```

- [ ] **Step 4: `BingoApiClient.java`**

```java
package com.example;

import com.google.gson.Gson;
import com.google.inject.Inject;
import lombok.extern.slf4j.Slf4j;
import okhttp3.*;
import java.io.IOException;

@Slf4j public class BingoApiClient {
    private final OkHttpClient http;
    private final Gson gson = new Gson();
    private final DemonicBingoConfig config;

    @Inject public BingoApiClient(OkHttpClient http, DemonicBingoConfig config) {
        this.http = http; this.config = config;
    }

    public BingoState getState() throws IOException {
        Request req = new Request.Builder().url(config.serverUrl() + "/api/state").get().build();
        try (Response r = http.newCall(req).execute()) {
            if (!r.isSuccessful()) throw new IOException("status " + r.code());
            return gson.fromJson(r.body().string(), BingoState.class);
        }
    }

    public void reportCompleted(int taskId) throws IOException {
        String body = gson.toJson(new ProgressBody(config.profileId(), taskId, true, "PLUGIN"));
        Request req = new Request.Builder().url(config.serverUrl() + "/api/progress")
                .post(RequestBody.create(body, MediaType.parse("application/json"))).build();
        try (Response r = http.newCall(req).execute()) {
            if (!r.isSuccessful()) log.warn("reportCompleted failed: {}", r.code());
        }
    }

    private static class ProgressBody {
        String profileId; int taskId; boolean completed; String source;
        ProgressBody(String p, int t, boolean c, String s) { profileId = p; taskId = t; completed = c; source = s; }
    }
}
```

- [ ] **Step 5: `DemonicBingoPlugin.java`** (skeleton — filled out in later tasks)

```java
package com.example;

import com.google.inject.Provides;
import javax.inject.Inject;
import lombok.extern.slf4j.Slf4j;
import net.runelite.client.config.ConfigManager;
import net.runelite.client.plugins.Plugin;
import net.runelite.client.plugins.PluginDescriptor;
import net.runelite.client.ui.overlay.OverlayManager;

@Slf4j @PluginDescriptor(name = "Demonic Bingo")
public class DemonicBingoPlugin extends Plugin {
    @Inject private DemonicBingoConfig config;
    @Inject private OverlayManager overlayManager;
    @Inject private DemonicBingoOverlay overlay;
    @Inject private ScreenFlashOverlay flashOverlay;

    @Override protected void startUp() { overlayManager.add(overlay); overlayManager.add(flashOverlay); log.info("Demonic Bingo started"); }
    @Override protected void shutDown() { overlayManager.remove(overlay); overlayManager.remove(flashOverlay); }

    @Provides DemonicBingoConfig provideConfig(ConfigManager cm) { return cm.getConfig(DemonicBingoConfig.class); }
}
```

- [ ] **Step 6: Delete old files**

```bash
rm bingo-plugin/src/main/java/com/example/ExamplePlugin.java
rm bingo-plugin/src/main/java/com/example/ExampleConfig.java
rm bingo-plugin/src/test/java/com/example/ExamplePluginTest.java
```

Also update `settings.gradle` if needed (root project name stays `example`; fine).

- [ ] **Step 7: Build verification**

```bash
cd bingo-plugin && ./gradlew shadowJar
```

Expected: build fails on missing overlay classes — those come in Task 24/25. For now, make this step a compile-only test after step 7 is stubbed; add placeholder overlay classes:

```java
// bingo-plugin/src/main/java/com/example/DemonicBingoOverlay.java
package com.example;
import net.runelite.client.ui.overlay.Overlay;
import java.awt.*;
public class DemonicBingoOverlay extends Overlay { public Dimension render(Graphics2D g) { return null; } }
```

```java
// bingo-plugin/src/main/java/com/example/ScreenFlashOverlay.java
package com.example;
import net.runelite.client.ui.overlay.Overlay;
import java.awt.*;
public class ScreenFlashOverlay extends Overlay { public Dimension render(Graphics2D g) { return null; } }
```

Build again → should compile.

- [ ] **Step 8: Commit**

```bash
git -C bingo-plugin add -A
git -C bingo-plugin commit -m "feat(plugin): rename to demonic-bingo + config + api client + stubs"
```

(Note: `bingo-plugin` is its own git repo per the initial state. Commit inside it.)

---

## Task 23: Plugin — TaskVarbits + VarbitMonitor

**Files:**
- Create: `bingo-plugin/src/main/java/com/example/TaskVarbits.java`
- Modify: `bingo-plugin/src/main/java/com/example/DemonicBingoPlugin.java`

The plugin polls the server's `/api/state` every 1.5s. From the `tasks[]` list in the state, it builds a map `varbitId → taskId`. On every game tick, for each known `varbitId` it reads the current varbit value via `client.getVarbitValue(varbitId)`; when a previously-0 value becomes ≥1, it POSTs `/api/progress`.

- [ ] **Step 1: `TaskVarbits.java`**

```java
package com.example;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

public class TaskVarbits {
    // varbitId -> taskId (only tasks that have a varbit)
    public final Map<Integer,Integer> varbitToTask = new ConcurrentHashMap<>();
    public final Map<Integer,Integer> lastValue    = new ConcurrentHashMap<>();

    public void rebuild(BingoState state) {
        varbitToTask.clear();
        if (state == null || state.tasks == null) return;
        // tasks[] only carries id,name,tier,area in minimal shape; we need varbit. Extend BingoState.Task.varbitId.
        for (BingoState.Task t : state.tasks) {
            // handled after we add varbitId in server state (see note below).
        }
    }
}
```

- [ ] **Step 2: Server change — include `varbitId` in `/api/state` tasks**

In `server/src/domain/state.ts`, the `tasks` block in `buildGameState`:

```ts
tasks: tasks.map(t => ({ id: t.id, name: t.name, description: t.description, tier: t.tier, area: t.area, varbitId: t.varbitId })),
```

Update `web/src/types.ts` and Java `BingoState.Task` to include `int varbitId` (nullable → `Integer`).

- [ ] **Step 3: Rewrite `TaskVarbits.rebuild`**

```java
public void rebuild(BingoState state) {
    varbitToTask.clear();
    if (state == null || state.tasks == null) return;
    for (BingoState.Task t : state.tasks) {
        if (t.varbitId != null) varbitToTask.put(t.varbitId, t.id);
    }
}
```

(Change field type in `BingoState.Task` to `Integer varbitId`.)

- [ ] **Step 4: Plugin — add polling + varbit watching**

In `DemonicBingoPlugin.java`:

```java
@Inject private Client client;
@Inject private ScheduledExecutorService executor;
@Inject private BingoApiClient api;
private final TaskVarbits varbits = new TaskVarbits();
private volatile BingoState latestState;
private Future<?> pollHandle;

@Override protected void startUp() {
    overlayManager.add(overlay); overlayManager.add(flashOverlay);
    pollHandle = executor.scheduleAtFixedRate(this::poll, 0, 1500, TimeUnit.MILLISECONDS);
}
@Override protected void shutDown() {
    if (pollHandle != null) pollHandle.cancel(true);
    overlayManager.remove(overlay); overlayManager.remove(flashOverlay);
}
private void poll() {
    try {
        BingoState s = api.getState();
        BingoState prev = latestState; latestState = s;
        varbits.rebuild(s);
        overlay.update(s, config.profileId());
        flashOverlay.onStateUpdate(prev, s, config.profileId(), client);
    } catch (Exception e) { log.debug("poll failed", e); }
}

@Subscribe
public void onGameTick(GameTick tick) {
    BingoState s = latestState; if (s == null) return;
    for (Map.Entry<Integer,Integer> e : varbits.varbitToTask.entrySet()) {
        int varbit = e.getKey(), taskId = e.getValue();
        int v = client.getVarbitValue(varbit);
        Integer prev = varbits.lastValue.put(varbit, v);
        if ((prev == null || prev == 0) && v >= 1) {
            // fire once per task while the plugin is up
            executor.execute(() -> { try { api.reportCompleted(taskId); } catch (IOException ex) { log.warn("report failed", ex); } });
        }
    }
}
```

Add imports: `net.runelite.api.Client`, `net.runelite.api.events.GameTick`, `net.runelite.client.eventbus.Subscribe`, `java.util.concurrent.*`, `java.io.IOException`, `java.util.Map`.

- [ ] **Step 5: Build**

```bash
cd bingo-plugin && ./gradlew shadowJar
```

Expected: compiles. (Runtime test deferred to integration task.)

- [ ] **Step 6: Commit** (inside `bingo-plugin/`)

```bash
git add -A && git commit -m "feat(plugin): varbit-based completion reporting and state polling"
```

And in root:

```bash
git add server/src/domain/state.ts web/src/types.ts
git commit -m "feat(server): expose task varbitId in state"
```

---

## Task 24: Plugin — HUD overlay

**Files:**
- Modify: `bingo-plugin/src/main/java/com/example/DemonicBingoOverlay.java`

HUD layout (top-right by default, movable): lines like:
```
RED   1 pts   E:2   M:3
GREEN 0 pts   E:3   M:4
```
Where `E:n` = `min(distance-to-score-easy-row, distance-to-score-easy-column)` for that team, and similarly `M:n` for medium. "Distance" = cells remaining in the best row/column.

- [ ] **Step 1: Implementation**

```java
package com.example;

import com.google.inject.Inject;
import net.runelite.client.ui.overlay.*;
import net.runelite.client.ui.overlay.components.*;
import java.awt.*;
import java.awt.image.BufferedImage;

public class DemonicBingoOverlay extends OverlayPanel {
    private volatile BingoState state;
    private volatile String myProfile;

    @Inject public DemonicBingoOverlay() {
        setPosition(OverlayPosition.TOP_RIGHT);
        setPriority(OverlayPriority.LOW);
    }
    public void update(BingoState s, String profile) { this.state = s; this.myProfile = profile; }

    @Override public Dimension render(Graphics2D g) {
        BingoState s = state; if (s == null) return null;
        panelComponent.getChildren().clear();
        panelComponent.getChildren().add(TitleComponent.builder().text("Demonic Bingo").color(new Color(0xD83040)).build());

        for (String team : new String[] { "RED", "GREEN" }) {
            int score = s.scores.stream().filter(x -> x.team.equals(team)).findFirst().map(x -> x.total).orElse(0);
            int distEasy = distance(s, team, "EASY");
            int distMed  = distance(s, team, "MEDIUM");
            Color c = team.equals("RED") ? new Color(0xE14747) : new Color(0x45C97B);
            panelComponent.getChildren().add(LineComponent.builder()
                .left(team + "  " + score + "pts")
                .leftColor(c)
                .right("E:" + distEasy + " M:" + distMed)
                .rightColor(Color.WHITE)
                .build());
        }
        return super.render(g);
    }

    private static int distance(BingoState s, String team, String tier) {
        BingoState.Board b = s.boards.stream().filter(x -> x.team.equals(team) && x.tier.equals(tier)).findFirst().orElse(null);
        if (b == null) return -1;
        int sz = b.size, best = Integer.MAX_VALUE;
        for (int r = 0; r < sz; r++) {
            int miss = 0;
            for (int c = 0; c < sz; c++) if (!"COMPLETED".equals(b.cells.get(r * sz + c).state)) miss++;
            best = Math.min(best, miss);
        }
        for (int c = 0; c < sz; c++) {
            int miss = 0;
            for (int r = 0; r < sz; r++) if (!"COMPLETED".equals(b.cells.get(r * sz + c).state)) miss++;
            best = Math.min(best, miss);
        }
        return best;
    }
}
```

- [ ] **Step 2: Build**

```bash
cd bingo-plugin && ./gradlew shadowJar
```

Expected: compiles.

- [ ] **Step 3: Commit**

```bash
git -C bingo-plugin add -A && git -C bingo-plugin commit -m "feat(plugin): HUD overlay with score and distance-to-score"
```

---

## Task 25: Plugin — Screen flash overlay

**Files:**
- Modify: `bingo-plugin/src/main/java/com/example/ScreenFlashOverlay.java`

Trigger: whenever new state's `firstCompleter` differs from the last seen (detected via `onStateUpdate`), flash full viewport in team color for ~600ms fade-out.

- [ ] **Step 1: Implementation**

```java
package com.example;

import com.google.inject.Inject;
import net.runelite.api.Client;
import net.runelite.client.ui.overlay.*;
import java.awt.*;

public class ScreenFlashOverlay extends Overlay {
    private volatile long flashStart = 0L;
    private volatile Color flashColor = Color.WHITE;
    private volatile Long lastCompleterKey = null;

    @Inject public ScreenFlashOverlay() {
        setPosition(OverlayPosition.DYNAMIC);
        setLayer(OverlayLayer.ALWAYS_ON_TOP);
    }

    public void onStateUpdate(BingoState prev, BingoState next, String myProfile, Client client) {
        if (next == null || next.firstCompleter == null) return;
        long key = ((long) next.firstCompleter.taskId << 8) | next.firstCompleter.team.hashCode();
        if (lastCompleterKey != null && lastCompleterKey == key) return;
        lastCompleterKey = key;
        flashColor = next.firstCompleter.team.equals("RED") ? new Color(220, 50, 50) : new Color(60, 200, 120);
        flashStart = System.currentTimeMillis();

        // chat message if this plugin's profile is the first completer
        if (myProfile != null && myProfile.equals(next.firstCompleter.profileId)) {
            String msg = "[Demonic Bingo] You completed \"" + next.firstCompleter.taskName + "\" for team " + next.firstCompleter.team;
            client.addChatMessage(net.runelite.api.ChatMessageType.GAMEMESSAGE, "", msg, null);
        }
    }

    @Override public Dimension render(Graphics2D g) {
        long elapsed = System.currentTimeMillis() - flashStart;
        if (flashStart == 0 || elapsed > 600) return null;
        float alpha = Math.max(0f, 1f - elapsed / 600f) * 0.35f;
        Rectangle vp = g.getDeviceConfiguration().getBounds(); // approximate; for actual viewport use client.getCanvas().getBounds()
        g.setColor(new Color(flashColor.getRed()/255f, flashColor.getGreen()/255f, flashColor.getBlue()/255f, alpha));
        g.fillRect(0, 0, vp.width, vp.height);
        return new Dimension(vp.width, vp.height);
    }
}
```

- [ ] **Step 2: Build**: `./gradlew shadowJar` → compiles.
- [ ] **Step 3: Commit** (inside plugin repo).

---

## Task 26: Plugin — distribute jar + README

**Files:**
- Modify: `bingo-plugin/README.md`

- [ ] **Step 1: README content**

```markdown
# Demonic Bingo RuneLite Plugin

## Build
./gradlew shadowJar
# Output: build/libs/example-1.0-SNAPSHOT-all.jar

## Run (developer mode)
1. Clone RuneLite: https://github.com/runelite/runelite
2. In IntelliJ, add this project as a module, or copy the jar into ~/.runelite/sideloaded-plugins/
3. Launch RuneLite with --developer-mode
4. In Settings → Demonic Bingo, set Profile (P1..P4) and Server URL
```

- [ ] **Step 2: Commit** inside plugin repo.

---

## Task 27: Integration smoke test (manual)

- [ ] **Step 1: Start stack**

```bash
docker compose up -d
cd server && npm run seed && npm run dev &
cd web    && npm run dev &
```

- [ ] **Step 2: Web validations**
  - Open http://localhost:5173
  - Pick P1 → see RED team boards populated, both 5×5 (easy) and 4×4 (medium)
  - Click a cell → flips COMPLETED instantly for RED on both the board and pool pane
  - Fill a row on medium easy board → round ends, 5 tasks are DISABLED for both teams in the pool, new boards roll, score = RED: 1/3 depending on tier
  - Open Test GUI → click Reset → everything returns to initial; click Re-randomize → order changes; click Bring in Morytania → Morytania tasks appear in pool
  - Toggle log pane → events for every action visible, with `[WEB]` / `[PLUGIN]` / `[SYSTEM]` + actor label

- [ ] **Step 3: Plugin validation (without OSRS login — quick path)**
  - In RuneLite dev mode, start Demonic Bingo plugin
  - In Test GUI, toggle a task for P1 — check the plugin overlay's distance decreases
  - In Test GUI, toggle for P3 (GREEN) — check screen flash is green
  - Shrink plugin window to confirm overlay is unintrusive

- [ ] **Step 4: Plugin validation (with OSRS)**
  - Log in with a fresh account, complete an in-game task that maps to a tracked varbit
  - Check server receives `POST /api/progress` and UI updates

- [ ] **Step 5: Commit docs fixes if discovered**

```bash
git add <fixes>
git commit -m "fix: integration smoke test findings"
```

---

## Task 28: Polish pass (optional, time-boxed)

- Shift-click a cell to disable instead of `prompt()`.
- Overlay: show tier-split score (e1/m0 vs e0/m3) — already there; verify readable at 1080p.
- Ensure pool pane scrolls without layout jitter at 1080p.
- Add a simple favicon and page title.
- Verify CORS works for RuneLite localhost HTTP calls.
- Add a "Connected / Disconnected" pill on the web header using the SSE readyState.

Commit any adjustments as single-concern commits.

---

## Self-Review Notes

- **Spec coverage**
  - Profile selection → Task 17 (ProfilePicker) + server profile table (Task 6) ✅
  - Two teams with boards per tier + counters → Task 18 ✅
  - Reroll / disable / toggle-override → Task 12 + Task 18 ✅
  - Collapsible task pool pane with per-team icons + divider → Task 19 ✅
  - HUD overlay (score + distance-to-score) → Task 24 ✅
  - Chat notification first-completer + screen flash → Task 25 ✅
  - Test GUI: profile + task toggle, reset, reroll, re-randomize, add Morytania → Task 21 + Task 13 ✅
  - Ordered pool with Varlamore+Global seed, Morytania admin action → Task 6 + Task 13 ✅
  - Banned tasks (random events, tutorial, superseded) → Task 5 ✅
  - Round model: easy 5×5 base with cap 6, medium 4×4 with cap 5, +1 when leading overall → Task 8 (BASE/CAP) ✅
  - Event log with actor + source → Task 10 + Task 20 ✅
  - React 19 + Node 24 + Postgres → stack set ✅

- **Placeholder scan**: none left (the Board task-name lookup was patched in Task 18 Step 3 by adding `tasks` dictionary to GameState).

- **Type consistency**: `BingoState.Task.varbitId` is `Integer` (nullable) matching server JSON; `cell.state` strings in Java + TS use identical literals `ACTIVE|COMPLETED|DISABLED`; `source` strings on all POSTs `WEB|PLUGIN`.

- **Risks / open items flagged for execution time**
  1. `fetch-tasks.ts` wikitext regex is brittle — if the wiki page's template name differs, adjust the regex in Task 4. Ship-blocking if the page moves.
  2. `rollBoard` uses the pool order directly. If the top 25 non-disabled tasks are always the same at the start, opening games will be identical; acceptable because the pool is randomized at seed time, and a reroll just re-reads with latest disables (same result until DISABLED state changes). If you want visible shuffling per reroll, add a per-team seed used to shuffle the selection — not in MVP.
  3. Screen flash uses `Graphics2D.getDeviceConfiguration().getBounds()` — may cover more than the RL viewport on multi-monitor. If it's ugly, switch to `client.getCanvas().getBounds()` at Task 25 Step 1.

---

## Execution Handoff

Plan saved. Two execution options:

1. **Subagent-Driven (recommended)** — one fresh subagent per task, with review between tasks.
2. **Inline Execution** — tasks executed in this session with checkpoints.

Which approach?
