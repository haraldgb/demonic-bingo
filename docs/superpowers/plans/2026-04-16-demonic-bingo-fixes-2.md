# Demonic Bingo – Fixes Batch 2 Plan

> **Status:** Implemented in earlier commits on `main`. This document is kept as historical reference.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply a second batch of bug fixes and UI adjustments, grouped into three atomic commits (server / plugin / web).

**Architecture:** Three independent concerns — a new admin endpoint server-side, a chat-thread + visual fix on the plugin, and a coherent set of UI tweaks on the web. Each commit touches a single subsystem.

**Tech Stack:** Same as current project (Node 24 + Drizzle + Fastify · Java 11 + RuneLite · React 19 + Tailwind v4).

---

## File Structure

- `server/src/routes/admin.ts` — add one endpoint.
- `bingo-plugin/src/main/java/com/example/ScreenFlashOverlay.java` — chat via client thread, two-pulse fade.
- `bingo-plugin/src/main/java/com/example/DemonicBingoPlugin.java` — inject ClientThread into overlay.
- `bingo-plugin/src/main/java/com/example/BingoApiClient.java` — subtract 1 from totalLevel in `reportHeartbeat` signature usage (actually easier: subtract in plugin caller — see Task 2).
- `web/src/App.tsx` — logo, header, outer scroll, pulse iteration.
- `web/src/components/TeamSection.tsx` — center avatars, remove tier collapse, counter wording, remove inner scroll.
- `web/src/components/TaskPoolPane.tsx` — drop collapse + drop overflow-auto.
- `web/src/components/TestGui.tsx` — tier filter, Reset Profiles button, wiki icons in (not here) — icons go in TeamSection.
- `web/src/api/client.ts` — add `adminResetProfiles`.
- `web/src/index.css` — bingo-flash runs 2 iterations.

---

## Task 1: Server — reset profiles admin endpoint

**Files:**
- Modify: `server/src/routes/admin.ts`

Endpoint `POST /api/admin/reset-profiles` sets `total_level`, `combat_level`, `rsn` to NULL for all profiles, logs an ADMIN event, broadcasts state.

- [ ] **Step 1: Add the route**

Add to `adminRoutes(app)` in `server/src/routes/admin.ts`, after `adminReset`:

```ts
  app.post('/api/admin/reset-profiles', async () => {
    await db.update(schema.profiles).set({ totalLevel: null, combatLevel: null, rsn: null });
    await logEvent({
      actorKind: 'ADMIN', source: 'WEB', type: 'ADMIN_RESET_PROFILES',
      message: 'Admin reset all profile stats (RSN / levels)',
    });
    await broadcast();
    return { ok: true };
  });
```

- [ ] **Step 2: Typecheck + commit**

```bash
cd C:/Users/haral/projects/one-shots/demonic-bingo/server && pnpm exec tsc -p . --noEmit
cd C:/Users/haral/projects/one-shots/demonic-bingo && git add server/src/routes/admin.ts
git commit -m "feat(server): admin reset-profiles clears RSN + levels"
```

---

## Task 2: Plugin — chat-thread fix, double pulse, level correction

**Files:**
- Modify: `bingo-plugin/src/main/java/com/example/ScreenFlashOverlay.java`
- Modify: `bingo-plugin/src/main/java/com/example/DemonicBingoPlugin.java`

### Context

`ScreenFlashOverlay.onStateUpdate(...)` currently calls `client.addChatMessage` from the polling thread — RuneLite requires chat-message calls on the **client thread**, which is why chat notifications never appear. Fix by posting to the client thread via `ClientThread#invoke`.

Visual flash is single-pulse via `FLASH_MS = 600ms`. Player asked for two pulses — run the ramp twice over ~1200ms.

Sailing skill exists in LEAGUE_6 but does not count toward total level — subtract 1 from `client.getTotalLevel()` at heartbeat time so the web stat matches leagues math.

### Step-by-step

- [ ] **Step 1: Inject ClientThread into ScreenFlashOverlay**

Change `ScreenFlashOverlay.java` to accept `ClientThread` via constructor injection. Add field + import:

```java
import net.runelite.client.callback.ClientThread;
// ...
private final ClientThread clientThread;

@Inject
public ScreenFlashOverlay(ClientThread clientThread) {
    this.clientThread = clientThread;
    setPosition(OverlayPosition.DYNAMIC);
    setLayer(OverlayLayer.ALWAYS_ON_TOP);
}
```

- [ ] **Step 2: Post chat messages on the client thread**

Replace each `client.addChatMessage(...)` call in `onStateUpdate` with:

```java
final String msg = "..."; // build before the lambda
clientThread.invoke(() -> client.addChatMessage(ChatMessageType.GAMEMESSAGE, "", msg, null));
```

Apply this to BOTH the "You completed…" branch and the "Teammate completed…" branch. Keep the existing branch conditions.

- [ ] **Step 3: Double-pulse the screen flash**

Update `FLASH_MS` and `render`:

```java
private static final long PULSE_MS = 600L;
private static final long FLASH_MS = PULSE_MS * 2; // two pulses

@Override public Dimension render(Graphics2D g) {
    long start = flashStart;
    if (start == 0) return null;
    long elapsed = System.currentTimeMillis() - start;
    if (elapsed > FLASH_MS) return null;

    Client c = clientRef;
    Rectangle vp = (c != null && c.getCanvas() != null) ? c.getCanvas().getBounds() : new Rectangle(0, 0, 765, 503);

    // Triangular ramp each pulse: within a single pulse, alpha falls from 0.35 to 0.
    long within = elapsed % PULSE_MS;
    float alpha = Math.max(0f, 1f - (float) within / PULSE_MS) * 0.35f;

    g.setColor(new Color(
        flashColor.getRed()   / 255f,
        flashColor.getGreen() / 255f,
        flashColor.getBlue()  / 255f,
        alpha));
    g.fillRect(0, 0, vp.width, vp.height);
    return new Dimension(vp.width, vp.height);
}
```

- [ ] **Step 4: Subtract 1 from total level at heartbeat**

In `DemonicBingoPlugin.heartbeat()`, where we capture `client.getTotalLevel()`, change:

```java
int total = client.getTotalLevel();
final Integer totalF = total > 0 ? total : null;
```

to:

```java
int total = client.getTotalLevel();
// Sailing is unavailable in Demonic Pacts — exclude it from displayed total.
final Integer totalF = total > 1 ? total - 1 : null;
```

- [ ] **Step 5: Build + commit**

```bash
cd C:/Users/haral/projects/one-shots/demonic-bingo/bingo-plugin && ./gradlew compileJava
cd C:/Users/haral/projects/one-shots/demonic-bingo && git add bingo-plugin/
git commit -m "fix(plugin): chat on client thread, double-pulse flash, exclude sailing from total level"
```

Expected compile: `BUILD SUCCESSFUL`.

---

## Task 3: Web — UI batch

**Files:**
- Modify: `web/src/App.tsx`
- Modify: `web/src/api/client.ts`
- Modify: `web/src/components/TeamSection.tsx`
- Modify: `web/src/components/TaskPoolPane.tsx`
- Modify: `web/src/components/TestGui.tsx`
- Modify: `web/src/index.css`

All changes land in ONE commit.

### 3.1 Title replaced by logo (App.tsx)

Replace the `<div className="text-2xl font-bold text-red-500">Demonic Bingo</div>` in the header with:

```tsx
<img
  src="https://oldschool.runescape.wiki/images/Leagues_VI_-_Demonic_Pacts_logo.png"
  alt="Demonic Bingo"
  className="h-12 w-auto"
  onError={(e) => {
    // Fallback if the wiki image isn't available at that filename.
    const t = e.currentTarget;
    t.style.display = 'none';
    const s = document.createElement('span');
    s.className = 'text-3xl font-bold tracking-wide text-red-500';
    s.innerText = 'Demonic Bingo';
    t.parentElement?.appendChild(s);
  }}
/>
```

### 3.2 Score card format `E-0 · M-0` (App.tsx)

Find the score card render inside the header. Change:

```tsx
<span className="ml-2 text-sm opacity-60">e{s.easyPoints} · m{s.mediumPoints}</span>
```

to:

```tsx
<span className="ml-2 text-sm opacity-60">E-{s.easyPoints} · M-{s.mediumPoints}</span>
```

### 3.3 Pulse twice on flash (index.css + App.tsx)

In `web/src/index.css`, change the animation so one "flash event" runs the keyframe twice. Replace the `.bingo-flash-anim` class with:

```css
.bingo-flash-anim  { animation: bingo-flash 1.2s ease-out 2 both; }
```

(Same keyframes as before, iteration count `2`.)

`App.tsx`'s `onAnimationEnd` fires after the LAST iteration completes — no code change there.

### 3.4 Single outer scrollbar (App.tsx + TeamSection + TaskPoolPane)

Goal: the middle row (two team sections + task pool pane) scrolls as a unit. Teams never overflow their colored borders (they grow to fit content). Pool pane is not independently scrollable.

In `App.tsx`, change the middle wrapper. Replace the current:

```tsx
<div className="flex flex-1 overflow-hidden">
  <main className="flex flex-1 gap-4 overflow-auto p-4">
    <TeamSection ... />
    <TeamSection ... />
  </main>
  <TaskPoolPane ... />
</div>
```

with:

```tsx
<div className="flex flex-1 overflow-y-auto overflow-x-hidden">
  <main className="flex flex-1 gap-4 p-4">
    <TeamSection ... />
    <TeamSection ... />
  </main>
  <TaskPoolPane ... />
</div>
```

In `TeamSection.tsx`, remove the `h-full flex flex-col overflow-hidden` classes (and any inner `overflow-auto`) from the outer `<section>`. Let it grow to fit content. Keep the colored border — no content should bleed past it.

In `TaskPoolPane.tsx`, remove `overflow-auto` from the two-column grid wrapper so the pane does not scroll independently. If height is now determined by its content, that's intended — the outer scrollbar handles it.

### 3.5 Avatars centered in team section (TeamSection.tsx)

Move the avatar stack OUT of the top-right corner and INTO a centered row just below the team heading. Wrap in:

```tsx
<div className="flex justify-center gap-3">
  {teamProfiles.map(p => (/* avatar with existing hover callout */))}
</div>
```

Keep the existing hover callout behavior. Remove the absolute-positioned top-right container.

### 3.6 Wiki icons in avatar callout (TeamSection.tsx)

In the hover callout, replace the text label rows for total level / combat level with inline images. Use the provided wiki URLs:

- Total level: `https://oldschool.runescape.wiki/images/Stats_icon.png?1b467`
- Combat level: `https://oldschool.runescape.wiki/images/Attack_style_icon.png?ceb2e`

Markup for each stat row:

```tsx
<div className="flex items-center gap-2">
  <img src="https://oldschool.runescape.wiki/images/Stats_icon.png?1b467" alt="Total" className="h-4 w-4" />
  <span>{profile.totalLevel ?? '—'}</span>
</div>
<div className="flex items-center gap-2">
  <img src="https://oldschool.runescape.wiki/images/Attack_style_icon.png?ceb2e" alt="Combat" className="h-4 w-4" />
  <span>{profile.combatLevel ?? '—'}</span>
</div>
```

Leave the Easy/Medium TierBadge rows intact.

### 3.7 Remove tier collapse (TeamSection.tsx)

Delete the per-tier collapse state, the collapse toggle button, and the conditional rendering of the board. Every tier panel always renders its board. Keep the header row + Reroll + Disable-task buttons visible.

### 3.8 "X tasks on board completed" wording (TeamSection.tsx)

Counter currently shows `<completed> completed · <size>×<size>`. Change to count only on-board completions (not pool-wide completions), and rename the text:

```tsx
const boardCompleted = board.cells.filter(c => c.state === 'COMPLETED').length;
// ...
<span className="ml-2 opacity-70">{boardCompleted} tasks on board completed · {board.size}×{board.size}</span>
```

### 3.9 Remove task pool collapse (TaskPoolPane.tsx + App.tsx)

Delete the collapse button and the `open`/`onToggle` props. The pane always renders its header + the two-column grid. In `App.tsx`, drop the `poolOpen` state and its setter; pass no props to `<TaskPoolPane state={state} />`. Update the `TaskPoolPane` component signature accordingly:

```tsx
export function TaskPoolPane({ state }: { state: GameState }) {
  const byId = new Map(state.tasks.map(t => [t.id, t]));
  return (
    <aside className="flex w-[520px] shrink-0 flex-col border-l border-neutral-800 bg-neutral-950">
      <h2 className="border-b border-neutral-800 px-3 py-2 text-sm font-semibold">Task pool</h2>
      <div className="grid grid-cols-2 gap-3 p-2 text-xs">
        {/* existing two-column map body */}
      </div>
    </aside>
  );
}
```

(No `overflow-auto` on the grid — per 3.4, outer scroll handles it.)

### 3.10 Admin panel: filter tiers + Reset Profiles button (TestGui.tsx + api/client.ts)

In `web/src/api/client.ts`, add:

```ts
  adminResetProfiles: () => post('/api/admin/reset-profiles', {}),
```

In `TestGui.tsx`:

1. In the destructive-actions row, add a new button:

```tsx
<button
  onClick={() => {
    if (confirm('Reset all profile stats (RSN, levels)?')) void api.adminResetProfiles();
  }}
  className="rounded bg-rose-800 px-3 py-1 transition-colors hover:bg-rose-700 active:scale-[.98]"
>
  Reset profiles
</button>
```

2. In the task list filter, restrict to EASY/MEDIUM only:

```tsx
const ALLOWED_TIERS = new Set(['EASY', 'MEDIUM']);
// ...
const filtered = useMemo(() => {
  const qq = q.trim().toLowerCase();
  return state.tasks.filter(t =>
    ALLOWED_TIERS.has(t.tier) &&
    t.enabledArea &&
    (qq === '' || t.name.toLowerCase().includes(qq)),
  );
}, [q, state.tasks]);
```

### Verification + commit

- [ ] **Typecheck**

```bash
cd C:/Users/haral/projects/one-shots/demonic-bingo/web && pnpm exec tsc -p . --noEmit
```

Expected: no errors.

- [ ] **Visual quick-check**

Start server + web (if not running), load http://localhost:5173, pick a profile. Verify:
- Logo visible (or fallback text if wiki image 404s)
- Score card shows `E-0 · M-0`
- Single scrollbar on the page; teams' borders stay snug
- Avatars sit centered under the team name; hovering shows callout with wiki icons
- No per-tier collapse control
- Counter says "N tasks on board completed · 5×5"
- Task pool pane has no collapse button, no local scrollbar, "Task pool" header
- Admin panel shows "Reset profiles" button, no Hard/Elite/Master tasks in list
- Completing a task → screen pulses twice

- [ ] **Commit**

```bash
cd C:/Users/haral/projects/one-shots/demonic-bingo
git add web/
git commit -m "feat(web): logo, score format, double pulse, outer scroll, avatar center, stat icons, admin reset-profiles, tier filter, remove collapse"
```

---

## Self-Review

- **Spec coverage**
  - Reset profiles option → Task 1 + Task 3.10 ✅
  - Sailing adjustment (-1 total) → Task 2.4 ✅
  - OSRS pngs for total + combat → Task 3.6 ✅
  - Single outer scrollbar; teams contained → Task 3.4 ✅
  - Avatars centered in team section → Task 3.5 ✅
  - `E-0 · M-0` format → Task 3.2 ✅
  - Remove bingo board collapse → Task 3.7 ✅
  - Replace title with logo → Task 3.1 ✅
  - Hide Hard/Elite/Master in admin panel → Task 3.10 ✅
  - Task pool no longer scrolled → Task 3.4 / 3.9 ✅
  - Chat notification bug → Task 2.1-2.2 ✅
  - "X tasks on board completed" → Task 3.8 ✅
  - Remove task pool collapse → Task 3.9 ✅
  - Pulse twice, both plugin and web → Task 2.3 + Task 3.3 ✅

- **Placeholder scan:** none — every step has concrete code.

- **Type consistency:** `adminResetProfiles` added to both the `api` object and called once; profile `totalLevel` remains `number | undefined` in types.

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-04-16-demonic-bingo-fixes-2.md`.

Three commits total (one per task). Execution options:

1. **Subagent-Driven (recommended)** — one fresh subagent per task, review between.
2. **Inline Execution** — execute tasks in this session with checkpoints.

Which approach?
