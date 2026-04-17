# Bingo Fixes (Batch) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a batch of 10 UX/correctness fixes spanning plugin, server, and web: enemy-team chat, profile dropdown, register-as-profile action, richer admin task list, both-completed blue cells, auto-score on new-round pre-completion, pool tooltips, profile ordering, and missing admin confirmations.

**Architecture:** Each fix is localized to 1–3 files and is independent enough to ship in its own commit. Server wire-format gets one small additive field (`tasks[].banned`), consumed by the web admin filter. Plugin grows one config enum + one config button + one register action. Scoring engine extended from single-team single-pass to multi-team fixed-point loop.

**Tech Stack:** RuneLite Java plugin (Gradle, Lombok, OkHttp, Guice), Fastify + Drizzle (PostgreSQL), React 19 + TypeScript + Tailwind + Zustand, Vitest tests on server + web.

---

## Test & Build Commands

- Server tests: `pnpm -C server test` (pure `findWinningLine` tests do not hit the DB, safe to run)
- Server typecheck/build: `pnpm -C server build`
- Web build: `pnpm -C web build`
- Plugin build: `cd bingo-plugin && ./gradlew build` (or `gradlew.bat build` on Windows cmd)

When a step's "run test" expectation refers to a non-test build command, prefer the build command listed above for the affected subproject.

---

## File Map

Created:
- `bingo-plugin/src/main/java/com/example/ProfileOption.java` — enum for profile dropdown
- `server/tests/scoring-recursive.test.ts` — new test for fixed-point scoring loop

Modified:
- `bingo-plugin/src/main/java/com/example/ScreenFlashOverlay.java` — add enemy-team chat branch
- `bingo-plugin/src/main/java/com/example/DemonicBingoConfig.java` — profileId → enum dropdown, add registerProfile boolean
- `bingo-plugin/src/main/java/com/example/DemonicBingoPlugin.java` — ConfigChanged listener + registerProfile action
- `bingo-plugin/src/main/java/com/example/BingoApiClient.java` — adapt profileId() call site
- `server/src/domain/state.ts` — include `tasks.banned` in wire format; sort profiles by id
- `server/src/domain/scoring.ts` — loop until no winning line on either team
- `server/tests/scoring.test.ts` — unchanged (existing tests keep passing)
- `web/src/types.ts` — add `banned: boolean` to `Task`
- `web/src/components/Board.tsx` — blue color when both teams completed the task
- `web/src/components/TaskPoolPane.tsx` — tooltips on the ● ✓ ⊘ icons
- `web/src/components/ProfilePicker.tsx` — defensive sort by id
- `web/src/components/TeamSection.tsx` — sort team's avatar list by id
- `web/src/components/TestGui.tsx` — show id+area, add multi-filter, add confirmations, sorted profiles

---

## Task 1: Plugin — chat notification also fires for enemy-team task completions

**Context:** `ScreenFlashOverlay.onStateUpdate` currently flashes for both teams but only emits a chat message when the player or a teammate completed the task. The user wants parity: if a message fires for same-team completions, it must also fire for enemy-team completions.

**Files:**
- Modify: `bingo-plugin/src/main/java/com/example/ScreenFlashOverlay.java` (around lines 55–71)

- [ ] **Step 1: Add enemy-team chat branch**

Replace the `if (imTheCompleter) { ... } else if (imTheTeammate) { ... }` block with a three-way branch. New code:

```java
        boolean imTheCompleter = myProfile != null && myProfile.equals(fc.profileId);
        boolean imTheTeammate  = myTeam != null && myTeam.equals(fc.team) && !imTheCompleter;

        String completerName = fc.profileId;
        if (next.profiles != null) {
            for (BingoState.Profile p : next.profiles) {
                if (fc.profileId != null && fc.profileId.equals(p.id)) { completerName = p.displayName; break; }
            }
        }
        final String nameForMsg = completerName;

        if (imTheCompleter) {
            final String msg = "[Demonic Bingo] You completed \"" + fc.taskName + "\" for team " + fc.team;
            clientThread.invoke(() -> client.addChatMessage(ChatMessageType.GAMEMESSAGE, "", msg, null));
        } else if (imTheTeammate) {
            final String msg = "[Demonic Bingo] " + nameForMsg + " completed \"" + fc.taskName + "\" for your team";
            clientThread.invoke(() -> client.addChatMessage(ChatMessageType.GAMEMESSAGE, "", msg, null));
        } else {
            final String msg = "[Demonic Bingo] " + nameForMsg + " completed \"" + fc.taskName + "\" for team " + fc.team;
            clientThread.invoke(() -> client.addChatMessage(ChatMessageType.GAMEMESSAGE, "", msg, null));
        }
```

- [ ] **Step 2: Build plugin**

Run: `cd bingo-plugin && ./gradlew build` (or `gradlew.bat build`)
Expected: BUILD SUCCESSFUL.

- [ ] **Step 3: Commit**

```bash
git add bingo-plugin/src/main/java/com/example/ScreenFlashOverlay.java
git commit -m "fix(plugin): chat message for enemy-team task completions too"
```

---

## Task 2: Plugin — profile dropdown via enum

**Context:** `DemonicBingoConfig.profileId()` returns a free-form `String`, so RuneLite renders a text input. Switching to an enum type makes RuneLite render a dropdown automatically. Wire values on server remain "P1".."P4" (we expose `.name()`).

**Files:**
- Create: `bingo-plugin/src/main/java/com/example/ProfileOption.java`
- Modify: `bingo-plugin/src/main/java/com/example/DemonicBingoConfig.java`
- Modify: `bingo-plugin/src/main/java/com/example/DemonicBingoPlugin.java` (the `config.profileId()` call site, line 42, line 60)
- Modify: `bingo-plugin/src/main/java/com/example/BingoApiClient.java` (`config.profileId()` call sites on lines 30, 43)

- [ ] **Step 1: Create `ProfileOption` enum**

Create `bingo-plugin/src/main/java/com/example/ProfileOption.java`:

```java
package com.example;

public enum ProfileOption {
    P1("P1 — Player 1"),
    P2("P2 — Player 2"),
    P3("P3 — Player 3"),
    P4("P4 — Player 4");

    private final String label;
    ProfileOption(String label) { this.label = label; }
    @Override public String toString() { return label; }
}
```

- [ ] **Step 2: Change config return type to the enum**

Edit `bingo-plugin/src/main/java/com/example/DemonicBingoConfig.java`. Replace the file contents:

```java
package com.example;

import net.runelite.client.config.Config;
import net.runelite.client.config.ConfigGroup;
import net.runelite.client.config.ConfigItem;

@ConfigGroup("demonicBingo")
public interface DemonicBingoConfig extends Config {
    @ConfigItem(
        keyName = "profileId", name = "Profile",
        description = "Which player profile this client reports for",
        position = 1
    )
    default ProfileOption profileId() { return ProfileOption.P1; }

    @ConfigItem(
        keyName = "serverUrl", name = "Server URL",
        description = "Base URL of the bingo server",
        position = 2
    )
    default String serverUrl() { return "http://localhost:8787"; }

    @ConfigItem(
        keyName = "registerProfile", name = "Register as profile",
        description = "Push current RSN, levels, and all completed tasks to the server for this profile. Overwrites.",
        position = 3
    )
    default boolean registerProfile() { return false; }
}
```

(This adds task 3's field at the same time — convenient since we're editing the same file.)

- [ ] **Step 3: Adapt `config.profileId()` call sites**

In `bingo-plugin/src/main/java/com/example/DemonicBingoPlugin.java`:

Line 42 (`log.info(...)`):

```java
        log.info("Demonic Bingo started (profile={}, url={})", config.profileId().name(), config.serverUrl());
```

Line 60 (call to `flashOverlay.onStateUpdate`):

```java
            flashOverlay.onStateUpdate(prev, next, config.profileId().name(), client);
```

In `bingo-plugin/src/main/java/com/example/BingoApiClient.java`:

Line 30 (`reportCompleted`):

```java
        String body = gson.toJson(new ProgressBody(config.profileId().name(), taskId, true, "PLUGIN"));
```

Line 43 (`reportHeartbeat`):

```java
        Heartbeat payload = new Heartbeat(config.profileId().name(), totalLevel, combatLevel, rsn);
```

- [ ] **Step 4: Build plugin**

Run: `cd bingo-plugin && ./gradlew build`
Expected: BUILD SUCCESSFUL.

- [ ] **Step 5: Commit**

```bash
git add bingo-plugin/src/main/java/com/example/ProfileOption.java bingo-plugin/src/main/java/com/example/DemonicBingoConfig.java bingo-plugin/src/main/java/com/example/DemonicBingoPlugin.java bingo-plugin/src/main/java/com/example/BingoApiClient.java
git commit -m "feat(plugin): profile config as dropdown enum"
```

---

## Task 3: Plugin — "Register as profile" button action

**Context:** The config field was added in Task 2 (`registerProfile` boolean at position 3). Now wire it: on config-changed to true, reset it to false and trigger a registration action that (a) pushes RSN + levels regardless of throttle, (b) scans every known task varbit and reports completed ones.

RuneLite has no first-class "button" ConfigItem; the boolean-toggle pattern (reset on change, execute action) is the idiomatic workaround.

**Files:**
- Modify: `bingo-plugin/src/main/java/com/example/DemonicBingoPlugin.java`

- [ ] **Step 1: Inject ConfigManager and wire the ConfigChanged subscription**

At the top of `DemonicBingoPlugin.java`, add imports:

```java
import net.runelite.client.events.ConfigChanged;
```

In the `@Inject` field list, add:

```java
    @Inject private ConfigManager configManager;
```

Add a new `@Subscribe` method inside the class (below `onGameTick`):

```java
    @Subscribe
    public void onConfigChanged(ConfigChanged e) {
        if (!"demonicBingo".equals(e.getGroup())) return;
        if (!"registerProfile".equals(e.getKey())) return;
        if (!"true".equals(e.getNewValue())) return;
        // consume the click: reset the toggle and run the action
        configManager.setConfiguration("demonicBingo", "registerProfile", false);
        executor.execute(this::registerProfile);
    }

    private void registerProfile() {
        clientThread.invoke(() -> {
            try {
                if (client.getGameState() != net.runelite.api.GameState.LOGGED_IN) {
                    log.info("registerProfile: not logged in, skipping");
                    return;
                }
                int total = client.getTotalLevel();
                Integer combat = client.getLocalPlayer() != null ? client.getLocalPlayer().getCombatLevel() : null;
                String rsn       = client.getLocalPlayer() != null ? client.getLocalPlayer().getName()        : null;
                final Integer totalF  = total > 1 ? total - 1 : null;
                final Integer combatF = combat;
                final String  rsnF    = rsn;

                // Snapshot currently-set varbits for tracked tasks.
                BingoState s = latestState;
                java.util.List<Integer> completedNow = new java.util.ArrayList<>();
                if (s != null && s.tasks != null) {
                    Integer[] cachedSlotValues = new Integer[TaskVarbits.TASK_VARPS.length];
                    for (BingoState.Task t : s.tasks) {
                        int slot = TaskVarbits.varpSlot(t.id);
                        if (slot < 0 || slot >= TaskVarbits.TASK_VARPS.length) continue;
                        if (cachedSlotValues[slot] == null) {
                            cachedSlotValues[slot] = client.getVarpValue(TaskVarbits.TASK_VARPS[slot]);
                        }
                        int bit = TaskVarbits.bitIndex(t.id);
                        if (((cachedSlotValues[slot] >>> bit) & 1) == 1) {
                            completedNow.add(t.id);
                        }
                    }
                }

                executor.execute(() -> {
                    api.reportHeartbeat(totalF, combatF, rsnF);
                    for (int taskId : completedNow) api.reportCompleted(taskId);
                    log.info("registerProfile: pushed heartbeat + {} completed tasks", completedNow.size());
                });
            } catch (Exception ex) {
                log.warn("registerProfile failed", ex);
            }
        });
    }
```

- [ ] **Step 2: Build plugin**

Run: `cd bingo-plugin && ./gradlew build`
Expected: BUILD SUCCESSFUL.

- [ ] **Step 3: Commit**

```bash
git add bingo-plugin/src/main/java/com/example/DemonicBingoPlugin.java
git commit -m "feat(plugin): register-as-profile button pushes RSN, levels, and completed tasks"
```

---

## Task 4: Server — sort profiles 1→4 in wire format

**Context:** `buildGameState` returns `profiles` in whatever order PostgreSQL picks; the web UI sorts nowhere. Fix at the source so all consumers see P1..P4 order.

**Files:**
- Modify: `server/src/domain/state.ts` (around line 133)

- [ ] **Step 1: Add orderBy to the profiles query**

In `server/src/domain/state.ts`, change:

```typescript
    db.select().from(schema.profiles),
```

to:

```typescript
    db.select().from(schema.profiles).orderBy(asc(schema.profiles.id)),
```

(`asc` is already imported on line 2.)

- [ ] **Step 2: Server typecheck**

Run: `pnpm -C server build`
Expected: clean build, no type errors.

- [ ] **Step 3: Commit**

```bash
git add server/src/domain/state.ts
git commit -m "fix(server): sort profiles by id in game state"
```

---

## Task 5: Server — include `tasks.banned` in wire format

**Context:** Admin filter needs to know which tasks are banned. Currently wire omits this field.

**Files:**
- Modify: `server/src/domain/state.ts` (task select on lines 140–147, GameState type on line 112)
- Modify: `web/src/types.ts` (Task interface, line 28)

- [ ] **Step 1: Extend server task select + wire type**

In `server/src/domain/state.ts`, change the task select:

```typescript
    db.select({
      id:          schema.tasks.id,
      name:        schema.tasks.name,
      description: schema.tasks.description,
      tier:        schema.tasks.tier,
      area:        schema.tasks.area,
      enabledArea: schema.tasks.enabledArea,
      banned:      schema.tasks.banned,
    }).from(schema.tasks),
```

And update the `tasks` field type in `GameState` (line 112):

```typescript
  tasks: { id: number; name: string; description: string; tier: string; area: string; enabledArea: boolean; banned: boolean }[];
```

- [ ] **Step 2: Extend web Task type**

In `web/src/types.ts`, update the `Task` interface:

```typescript
export interface Task {
  id: number; name: string; description: string; tier: string; area: string;
  enabledArea: boolean; banned: boolean;
}
```

- [ ] **Step 3: Typecheck both sides**

Run: `pnpm -C server build && pnpm -C web build`
Expected: both clean. (Any usage of Task without banned will still compile since we added a required field — but we only consume Task in a few places and none of them synthesize Task literals; the new field just flows through.)

- [ ] **Step 4: Commit**

```bash
git add server/src/domain/state.ts web/src/types.ts
git commit -m "feat(server): expose tasks.banned in wire format"
```

---

## Task 6: Server — score new rounds with pre-completed lines (fixed-point loop)

**Context:** `createRoundWithBoards` uses `onConflictDoUpdate` to preserve COMPLETED/DISABLED states. After a round ends and a new round is created, the new board for either team can land on a row or column that team has already completed in the past. Currently no check happens, so the stale board sits un-scored. Extend `checkAndScore` so it keeps scanning both teams, both tiers, until no more winning lines exist.

**Files:**
- Modify: `server/src/domain/scoring.ts`
- Create: `server/tests/scoring-recursive.test.ts`

- [ ] **Step 1: Write the failing unit test**

Create `server/tests/scoring-recursive.test.ts`:

```typescript
import { describe, it, expect, vi } from 'vitest';

// Mock db/client so module-level env.ts / Zod parse doesn't fire when DB is absent.
vi.mock('../src/db/client.js', () => ({ db: undefined, schema: undefined }));

import { findWinningLine } from '../src/domain/scoring.js';

const A = 'ACTIVE', C = 'COMPLETED';
const mk = (states: string[][]) => states.flat().map((s, i) => ({ taskId: i + 1, state: s }));

// These are regression checks for the pre-completed-board case: after a round
// ends and a fresh board lands on already-COMPLETED tasks, findWinningLine must
// still report the line so the loop in checkAndScore can score it.
describe('findWinningLine on a "fresh" board of pre-completed cells', () => {
  it('reports the full row when every cell is already COMPLETED', () => {
    const cells = mk([
      [C,C,C,C,C],
      [A,A,A,A,A],
      [A,A,A,A,A],
      [A,A,A,A,A],
      [A,A,A,A,A],
    ]);
    expect(findWinningLine(cells, 5)?.kind).toBe('ROW');
  });

  it('reports a full column on a 4x4 board', () => {
    const cells = mk([
      [A,A,C,A],
      [A,A,C,A],
      [A,A,C,A],
      [A,A,C,A],
    ]);
    const line = findWinningLine(cells, 4);
    expect(line?.kind).toBe('COLUMN');
    expect(line?.index).toBe(2);
  });
});
```

- [ ] **Step 2: Run the new test — it should pass already**

Run: `pnpm -C server test -- scoring-recursive`
Expected: PASS. (`findWinningLine` does not need changes; the test just pins the property we rely on for the loop in Step 3.)

- [ ] **Step 3: Rewrite `checkAndScore` as a fixed-point loop over both teams**

In `server/src/domain/scoring.ts`, replace the `checkAndScore` function (everything from `export async function checkAndScore` onward). New contents — append AFTER the `findWinningLine` function:

```typescript
async function scoreTierTeamOnce(
  team: Team,
  tier: Tier,
): Promise<WinningLine | null> {
  const [cr] = await db.select().from(schema.currentRounds).where(eq(schema.currentRounds.tier, tier));
  if (!cr) return null;
  const [board] = await db.select().from(schema.boards).where(and(eq(schema.boards.roundId, cr.roundId), eq(schema.boards.team, team)));
  if (!board) return null;

  const states = await db.select().from(schema.teamTaskState).where(eq(schema.teamTaskState.team, team));
  const stateByTask = new Map(states.map(s => [s.taskId, s.state]));
  const cellsWithState = board.cells.map(taskId => ({ taskId, state: stateByTask.get(taskId) ?? 'ACTIVE' }));

  const line = findWinningLine(cellsWithState, board.size);
  if (!line) return null;

  await db.transaction(async tx => {
    await tx.update(schema.rounds)
      .set({ winnerTeam: team, endedAt: new Date() })
      .where(eq(schema.rounds.id, cr.roundId));

    for (const team2 of ['RED', 'GREEN'] as const) {
      await tx.insert(schema.teamTaskState)
        .values(line.taskIds.map(taskId => ({ team: team2, taskId, state: 'DISABLED' as const })))
        .onConflictDoUpdate({
          target: [schema.teamTaskState.team, schema.teamTaskState.taskId],
          set: { state: 'DISABLED' },
        });
    }
  });

  await createRoundWithBoards(tier);
  return line;
}

// Loops across both teams + both tiers until no winning line is found.
// Bounded to 20 iterations; practical maximum is small since every score
// strips tasks from the pool (DISABLED).
export async function checkAndScore(_triggeredBy: Team): Promise<Array<{ tier: Tier; line: WinningLine }>> {
  const results: Array<{ tier: Tier; line: WinningLine }> = [];
  let iter = 0;
  let changed = true;
  while (changed && iter < 20) {
    changed = false;
    iter++;
    for (const tier of ['EASY', 'MEDIUM'] as const) {
      for (const team of ['RED', 'GREEN'] as const) {
        const line = await scoreTierTeamOnce(team, tier);
        if (line) {
          results.push({ tier, line });
          changed = true;
        }
      }
    }
  }
  return results;
}
```

Delete the old `checkAndScore` block (the one with the single-team `for (const tier of ['EASY', 'MEDIUM'] as const)` loop) so only the new one remains.

- [ ] **Step 4: Run all server tests**

Run: `pnpm -C server test`
Expected: all green (scoring.test.ts + the new scoring-recursive.test.ts).

- [ ] **Step 5: Typecheck**

Run: `pnpm -C server build`
Expected: clean.

- [ ] **Step 6: Commit**

```bash
git add server/src/domain/scoring.ts server/tests/scoring-recursive.test.ts
git commit -m "fix(server): score boards that start with a pre-completed line"
```

---

## Task 7: Web — both-teams-completed cells render blue

**Context:** In `Board.tsx`, `STATE_CLS.COMPLETED` is green. When both teams have completed the same task, we want blue. The Board only knows its own team's cell state — we look up the other team's state from `state.pool`.

**Files:**
- Modify: `web/src/components/Board.tsx`

- [ ] **Step 1: Build a `taskId → {red,green}` pool-state map inside Board**

In `web/src/components/Board.tsx`, after the existing `byId` line inside the `Board` component (around line 66), add:

```typescript
  const poolStates = new Map<number, { red: string; green: string }>();
  for (const p of state.pool) {
    for (const e of p.entries) {
      poolStates.set(e.taskId, { red: e.redState, green: e.greenState });
    }
  }
```

- [ ] **Step 2: Apply blue class when both teams have completed the task**

In the cell render (the `className={...}` for the `<button>` around lines 120–130), replace the `STATE_CLS[cell.state]` expression so a bothCompleted cell overrides to blue. Compute before returning:

```typescript
          const ps = poolStates.get(cell.taskId);
          const bothCompleted = cell.state === 'COMPLETED' && ps?.red === 'COMPLETED' && ps?.green === 'COMPLETED';
          const stateCls = bothCompleted
            ? 'bg-sky-700/80 text-white'
            : STATE_CLS[cell.state];
```

And use `${stateCls}` in place of `${STATE_CLS[cell.state]}` on the className line.

- [ ] **Step 3: Web typecheck/build**

Run: `pnpm -C web build`
Expected: clean.

- [ ] **Step 4: Manual smoke (note, not required for commit)**

Spin the dev stack if convenient and observe: mark one task COMPLETED for RED and same task COMPLETED for GREEN via admin toggle — both RED and GREEN cells for that task should render blue, not green.

- [ ] **Step 5: Commit**

```bash
git add web/src/components/Board.tsx
git commit -m "feat(web): render cells blue when both teams have completed the task"
```

---

## Task 8: Web — task pool icon tooltips

**Context:** In `TaskPoolPane.tsx`, the `Dot` component renders `●`, `✓`, `⊘`, and a hidden `·`. Users can't tell what each icon means. Add `title` tooltips.

**Files:**
- Modify: `web/src/components/TaskPoolPane.tsx` (Dot component, lines 3–9)

- [ ] **Step 1: Add titles to each Dot variant**

Replace the Dot function in `web/src/components/TaskPoolPane.tsx`:

```tsx
function Dot({ state, color }: { state: PoolState; color: 'red' | 'green' }) {
  const c = color === 'red' ? 'text-red-400' : 'text-emerald-400';
  const teamLabel = color === 'red' ? 'Red' : 'Green';
  if (state === 'ACTIVE')    return <span className={c} title={`${teamLabel}: active on the board`}>●</span>;
  if (state === 'COMPLETED') return <span className={c} title={`${teamLabel}: completed`}>✓</span>;
  if (state === 'DISABLED')  return <span className={`${c} line-through`} title={`${teamLabel}: disabled (not in play)`}>⊘</span>;
  return <span className="opacity-0" title={`${teamLabel}: not yet in play`}>·</span>;
}
```

- [ ] **Step 2: Web typecheck/build**

Run: `pnpm -C web build`
Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add web/src/components/TaskPoolPane.tsx
git commit -m "feat(web): tooltips on task pool state icons"
```

---

## Task 9: Web — defensive profile sort in picker, avatars, and admin

**Context:** Task 4 fixes the order server-side. Keep render sites safe against any future drift by doing a stable sort by `id` at the top of each list.

**Files:**
- Modify: `web/src/components/ProfilePicker.tsx` (around line 27)
- Modify: `web/src/components/TeamSection.tsx` (around line 81)
- Modify: `web/src/components/TestGui.tsx` (around line 99)

- [ ] **Step 1: Sort in ProfilePicker**

Change `state.profiles.map(p => (` in `web/src/components/ProfilePicker.tsx` to:

```tsx
          {[...state.profiles].sort((a, b) => a.id.localeCompare(b.id)).map((p) => (
```

- [ ] **Step 2: Sort in TeamSection avatar list**

Change:

```tsx
  const teamProfiles = state.profiles.filter(p => p.team === team);
```

to:

```tsx
  const teamProfiles = state.profiles
    .filter(p => p.team === team)
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id));
```

- [ ] **Step 3: Sort in TestGui profile selector**

Change `state.profiles.map(p => (` inside the Profile section of `web/src/components/TestGui.tsx` (around line 99) to:

```tsx
          {[...state.profiles].sort((a, b) => a.id.localeCompare(b.id)).map(p => (
```

- [ ] **Step 4: Web build**

Run: `pnpm -C web build`
Expected: clean.

- [ ] **Step 5: Commit**

```bash
git add web/src/components/ProfilePicker.tsx web/src/components/TeamSection.tsx web/src/components/TestGui.tsx
git commit -m "fix(web): sort profiles P1→P4 in picker, avatars, and admin"
```

---

## Task 10: Web — admin panel task list: id + area + multi-filter

**Context:** Enrich the task list in `TestGui.tsx`: show each task's `id` and `area`, and add a checkbox group that multi-filters by category (INACTIVE / ACTIVE / DISABLED / COMPLETED / BANNED). Default state: INACTIVE and BANNED off, the other three on.

Each task is classified into zero or more categories:
- `BANNED` iff `task.banned`
- otherwise, collect states across both teams from `state.pool` (both INACTIVE if not in pool) and for each distinct state, add that category

The task renders if any of its categories intersect the enabled set. Empty categories after BANNED short-circuit means the BANNED filter is the only thing showing banned tasks.

**Files:**
- Modify: `web/src/components/TestGui.tsx`

- [ ] **Step 1: Replace `TestGui` implementation**

Replace the whole file `web/src/components/TestGui.tsx` with:

```tsx
import { useMemo, useState } from 'react';
import type { GameState, ProfileId, Team, Tier, PoolState } from '../types';
import { api } from '../api/client';

type FilterKey = 'INACTIVE' | 'ACTIVE' | 'COMPLETED' | 'DISABLED' | 'BANNED';
const FILTER_ORDER: FilterKey[] = ['INACTIVE', 'ACTIVE', 'COMPLETED', 'DISABLED', 'BANNED'];
const DEFAULT_FILTERS: Record<FilterKey, boolean> = {
  INACTIVE: false, ACTIVE: true, COMPLETED: true, DISABLED: true, BANNED: false,
};

function withConfirm(msg: string, fn: () => void | Promise<unknown>) {
  return () => { if (confirm(msg)) void fn(); };
}

export function TestGui({ state, onClose }: { state: GameState; onClose: () => void }) {
  const [profileId, setProfileId] = useState<ProfileId>('P1');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState<Record<FilterKey, boolean>>(DEFAULT_FILTERS);

  const selectedProfile = state.profiles.find(p => p.id === profileId);
  const team = (selectedProfile?.team ?? 'RED') as Team;
  const sideKey = team === 'RED' ? 'redState' : 'greenState';

  // taskId → { red, green } pool state
  const poolStates = useMemo(() => {
    const m = new Map<number, { red: PoolState; green: PoolState }>();
    for (const p of state.pool) for (const e of p.entries) m.set(e.taskId, { red: e.redState, green: e.greenState });
    return m;
  }, [state.pool]);

  function categoriesFor(task: { id: number; banned: boolean }): Set<FilterKey> {
    const cats = new Set<FilterKey>();
    if (task.banned) { cats.add('BANNED'); return cats; }
    const ps = poolStates.get(task.id);
    if (!ps) { cats.add('INACTIVE'); return cats; }
    for (const s of [ps.red, ps.green]) {
      if (s === 'ACTIVE')    cats.add('ACTIVE');
      if (s === 'COMPLETED') cats.add('COMPLETED');
      if (s === 'DISABLED')  cats.add('DISABLED');
      if (s === 'INACTIVE')  cats.add('INACTIVE');
    }
    return cats;
  }

  const ALLOWED_TIERS = new Set(['EASY', 'MEDIUM']);
  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    const enabled = FILTER_ORDER.filter(k => filters[k]);
    return state.tasks.filter(t => {
      if (!ALLOWED_TIERS.has(t.tier)) return false;
      if (qq !== '' && !t.name.toLowerCase().includes(qq)) return false;
      const cats = categoriesFor(t);
      return enabled.some(k => cats.has(k));
    });
  }, [q, state.tasks, filters, poolStates]);

  const poolStateFor = (taskId: number) => {
    const ps = poolStates.get(taskId);
    if (!ps) return 'INACTIVE';
    return ps[sideKey === 'redState' ? 'red' : 'green'];
  };

  const toggleFilter = (k: FilterKey) => setFilters(prev => ({ ...prev, [k]: !prev[k] }));

  const profilesSorted = [...state.profiles].sort((a, b) => a.id.localeCompare(b.id));

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="max-h-[90vh] w-[900px] overflow-auto rounded-xl bg-neutral-900 p-6 ring-1 ring-neutral-700"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Admin panel</h2>
          <button
            onClick={onClose}
            className="rounded bg-neutral-800 px-3 py-1 transition-colors hover:bg-neutral-700"
          >
            Close
          </button>
        </div>

        <div className="mb-3 flex gap-2">
          <button
            onClick={withConfirm('Reset all progress AND score?', () => api.adminReset())}
            className="rounded bg-red-800 px-3 py-1 transition-colors hover:bg-red-700 active:scale-[.98]"
          >
            Reset progress + score
          </button>
          <button
            onClick={withConfirm('Reset all profile stats (RSN, levels)?', () => api.adminResetProfiles())}
            className="rounded bg-rose-800 px-3 py-1 transition-colors hover:bg-rose-700 active:scale-[.98]"
          >
            Reset profiles
          </button>
          <button
            onClick={withConfirm('Re-randomize the task pool? This restarts current rounds.', () => api.adminRerandomize())}
            className="rounded bg-indigo-800 px-3 py-1 transition-colors hover:bg-indigo-700 active:scale-[.98]"
          >
            Re-randomize pool
          </button>
          <button
            onClick={withConfirm('Add Karamja tasks to the pool? This restarts current rounds.', () => api.adminAddArea('KARAMJA'))}
            className="rounded bg-emerald-800 px-3 py-1 transition-colors hover:bg-emerald-700 active:scale-[.98]"
          >
            Bring in Karamja
          </button>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-2">
          {(['RED', 'GREEN'] as Team[]).flatMap(t =>
            (['EASY', 'MEDIUM'] as Tier[]).map(tier => (
              <button
                key={`${t}-${tier}`}
                onClick={withConfirm(`Reroll ${t} ${tier} board?`, () => api.adminReroll(t, tier))}
                className="rounded bg-neutral-800 px-2 py-1 text-sm transition-colors hover:bg-neutral-700 active:scale-[.98]"
              >
                Reroll {t} {tier}
              </button>
            )),
          )}
        </div>

        <div className="mb-3 flex items-center gap-2">
          <span className="text-sm opacity-70">Profile:</span>
          {profilesSorted.map(p => (
            <button
              key={p.id}
              onClick={() => setProfileId(p.id as ProfileId)}
              className={`rounded px-3 py-1 transition-colors ${
                profileId === p.id
                  ? 'bg-yellow-600 text-neutral-900'
                  : 'bg-neutral-800 hover:bg-neutral-700'
              }`}
            >
              {p.displayName}
            </button>
          ))}
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-3 text-xs">
          <span className="opacity-70">Show:</span>
          {FILTER_ORDER.map(k => (
            <label key={k} className="flex cursor-pointer items-center gap-1">
              <input
                type="checkbox"
                checked={filters[k]}
                onChange={() => toggleFilter(k)}
              />
              <span>{k.charAt(0) + k.slice(1).toLowerCase()}</span>
            </label>
          ))}
        </div>

        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Search tasks…"
          className="mb-1 w-full rounded bg-neutral-800 px-3 py-2"
        />
        <p className="mb-2 text-xs opacity-50">Showing {filtered.length} tasks.</p>

        <ul className="space-y-1 text-sm">
          {filtered.map(t => {
            const ps = poolStateFor(t.id);
            return (
              <li
                key={t.id}
                className="flex items-center justify-between rounded bg-neutral-800/60 px-2 py-1"
              >
                <span className="min-w-0 flex-1 truncate">
                  <span className="mr-2 opacity-40">#{t.id}</span>
                  <span className="mr-2 opacity-50">[{t.tier}]</span>
                  <span className="mr-2 opacity-60">{t.area}</span>
                  {t.name}
                  {t.banned && <span className="ml-2 rounded bg-red-900 px-1 text-[10px]">BANNED</span>}
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-xs opacity-70">{ps}</span>
                  <button
                    onClick={() => void api.adminToggle(profileId, t.id)}
                    className={`rounded px-2 py-0.5 transition-colors ${
                      ps === 'COMPLETED'
                        ? 'bg-green-700 hover:bg-green-600'
                        : 'bg-neutral-700 hover:bg-neutral-600'
                    }`}
                  >
                    Toggle
                  </button>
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

- [ ] **Step 2: Web build**

Run: `pnpm -C web build`
Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add web/src/components/TestGui.tsx
git commit -m "feat(web): admin task list shows id+area, multi-filter, more confirmations"
```

---

## Self-Review (completed by plan author)

**Spec coverage** — walking the user's list:
1. Enemy-team chat — Task 1 ✓
2. Dropdown profile — Task 2 ✓
3. Register-as-profile button — Task 3 ✓
4. Admin task list: area/id/multi-filter — Task 10 ✓
5. Both-teams blue — Task 7 ✓
6. Auto-score pre-completed boards — Task 6 ✓
7. Pool icon tooltips — Task 8 ✓
8. Profile sort 1→4 — Tasks 4 (server) + 9 (defensive web) ✓
9. Confirmations on re-randomize / karamja / rerolls — Task 10 ✓ (folded into same file rewrite)

All nine user requirements covered.

**Placeholder scan** — no TBD / TODO / "handle edge cases" / "similar to" phrases. Every code step contains actual code.

**Type consistency**
- Plugin `config.profileId()` now returns `ProfileOption`, all call sites updated to `.name()` (plugin Task 2 steps 3).
- Server `tasks[]` wire type adds `banned: boolean`; web `Task` interface matches (Task 5).
- Scoring `checkAndScore(team)` retains signature; parameter renamed to `_triggeredBy` but unused — callers in `progress.ts` and `actions.ts` pass `team` positionally, still compiles.

No issues found.

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-04-17-bingo-fixes-batch.md`. Two execution options:

1. **Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.
2. **Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?
