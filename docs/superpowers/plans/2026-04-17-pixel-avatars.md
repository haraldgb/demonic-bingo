# Pixel Avatars Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship full-body pixel-art avatars for the four participants (Lukas, Harald, Fredrik, Øyvind) with a server-persisted profile-to-avatar mapping editable from the admin panel, plus breathing idle animation.

**Architecture:** Sprites are hand-authored character grids compiled to palette indices at module load. A `<PixelAvatar>` React component renders each sprite onto a native-resolution `<canvas>` and upscales via `image-rendering: pixelated`. A nullable `avatar_slug` column on the `profiles` table stores the mapping; a new `POST /api/admin/set-avatar` admin endpoint writes to it, and the existing state GET exposes it to all clients. Admin UI lives in `TestGui.tsx` as a collapsible section.

**Tech Stack:** React 19 + Vite + Tailwind v4 (web), Fastify + Drizzle + Postgres + Zod (server), Vitest (tests).

**Working directory:** `C:\Users\haral\projects\one-shots\demonic-bingo\.worktrees\pixel-avatars` (branch `claude/pixel-avatars`). All paths below are relative to this directory.

**Reference spec:** `docs/superpowers/specs/2026-04-17-pixel-avatars-design.md`

---

## File Structure

**Created:**
- `web/src/avatars/types.ts` — `Sprite` type.
- `web/src/avatars/palette.ts` — shared color palette.
- `web/src/avatars/charmap.ts` — helpers that compile char-grids to palette-index arrays and synthesize breathing frames.
- `web/src/avatars/sprites/lukas.ts` — Lukas sprite.
- `web/src/avatars/sprites/harald.ts` — Harald sprite.
- `web/src/avatars/sprites/fredrik.ts` — Fredrik sprite.
- `web/src/avatars/sprites/oyvind.ts` — Øyvind sprite.
- `web/src/avatars/sprites/neutral.ts` — neutral fallback sprite.
- `web/src/avatars/index.ts` — public exports (sprites map, slug type).
- `web/src/avatars/PixelAvatar.tsx` — component.
- `web/src/avatars/__tests__/sprites.test.ts` — palette-range smoke test.
- `server/src/routes/__tests__/admin-avatar.test.ts` — endpoint validation test.

**Modified:**
- `server/src/db/schema.ts` — add `avatarSlug` column to `profiles`.
- `server/src/db/migrations/<new>.sql` — generated migration for the column.
- `server/src/domain/state.ts` — include `avatarSlug` in the `GameState.profiles[]` shape.
- `server/src/routes/admin.ts` — add `/api/admin/set-avatar` endpoint.
- `web/src/types.ts` — add `AvatarSlug` type, add `avatarSlug` to `Profile`.
- `web/src/api/client.ts` — add `adminSetAvatar`.
- `web/src/components/ProfilePicker.tsx` — render `PixelAvatar` above each button.
- `web/src/components/TeamSection.tsx` — replace initial-letter circle with `PixelAvatar`.
- `web/src/components/TestGui.tsx` — add collapsible "Avatar mapping" section.

---

## Task 1: DB schema — `avatar_slug` column

**Files:**
- Modify: `server/src/db/schema.ts`
- Create: `server/src/db/migrations/<generated>.sql`

- [ ] **Step 1: Add the column to the schema**

Edit `server/src/db/schema.ts`. In the `profiles` pgTable definition, add a new nullable text column after `rsn`:

```ts
export const profiles = pgTable('profiles', {
  id:          profileIdEnum('id').primaryKey(),
  team:        teamEnum('team').notNull(),
  displayName: text('display_name').notNull(),
  totalLevel:  integer('total_level'),
  combatLevel: integer('combat_level'),
  rsn:         text('rsn'),
  avatarSlug:  text('avatar_slug'),
});
```

- [ ] **Step 2: Generate the migration**

Run from `server/`:

```bash
pnpm run db:generate
```

Expected: a new file appears under `server/src/db/migrations/` (e.g. `0001_<adjective>_<noun>.sql`) containing `ALTER TABLE "profiles" ADD COLUMN "avatar_slug" text;`.

Inspect the file and confirm it only adds one column and does not alter anything else.

- [ ] **Step 3: Apply the migration locally**

If the project is running via docker-compose, the database may already be up. From `server/`:

```bash
pnpm run db:push
```

Expected: drizzle-kit reports a schema push completed (or "no changes" if already applied via push before the generate).

If `db:push` refuses because of drift, apply the generated SQL directly via `psql` or your DB client.

- [ ] **Step 4: Verify**

Confirm the column exists. In the server DB:

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'profiles' AND column_name = 'avatar_slug';
```

Expected: one row, `text`, `YES`.

- [ ] **Step 5: Commit**

```bash
git add server/src/db/schema.ts server/src/db/migrations/
git commit -m "feat(server): add profiles.avatar_slug column"
```

---

## Task 2: Expose `avatarSlug` in the state GET response

**Files:**
- Modify: `server/src/domain/state.ts`

- [ ] **Step 1: Extend the `GameState.profiles` shape**

In `server/src/domain/state.ts` around line 96–100 (`GameState` interface), add `avatarSlug?: string | null` to the profile entry:

```ts
export interface GameState {
  profiles: {
    id: ProfileId; team: TeamVal; displayName: string;
    totalLevel?: number; combatLevel?: number; rsn?: string;
    avatarSlug?: string | null;
    completed: { easy: number; medium: number };
  }[];
  // ...rest unchanged...
}
```

- [ ] **Step 2: Populate it when building state**

In the same file around line 270 (the `profileRows.map(...)` return), add `avatarSlug`:

```ts
profiles: profileRows.map(p => ({
  id:          p.id as ProfileId,
  team:        p.team as TeamVal,
  displayName: p.displayName,
  totalLevel:  p.totalLevel  ?? undefined,
  combatLevel: p.combatLevel ?? undefined,
  rsn:         p.rsn         ?? undefined,
  avatarSlug:  p.avatarSlug  ?? null,
  completed:   completedMap.get(p.id) ?? { easy: 0, medium: 0 },
})),
```

- [ ] **Step 3: Typecheck**

From `server/`:

```bash
pnpm exec tsc -p .
```

Expected: exit 0, no errors.

- [ ] **Step 4: Commit**

```bash
git add server/src/domain/state.ts
git commit -m "feat(server): expose avatarSlug in state response"
```

---

## Task 3: Server endpoint — `POST /api/admin/set-avatar`

**Files:**
- Modify: `server/src/routes/admin.ts`
- Create: `server/tests/admin-avatar.test.ts`

- [ ] **Step 1: Write the failing test**

Create `server/tests/admin-avatar.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import Fastify from 'fastify';
import { adminRoutes } from '../src/routes/admin.js';

// Minimal shim: the endpoint we're testing does not touch any other admin route.
// If the shared module imports its own db client, these tests run against the
// real dev database (docker-compose). That matches the style of the existing
// server/tests/*.test.ts which assume a running DB.

async function makeApp() {
  const app = Fastify();
  await app.register(adminRoutes);
  return app;
}

describe('POST /api/admin/set-avatar', () => {
  it('rejects unknown slug with 400', async () => {
    const app = await makeApp();
    const r = await app.inject({
      method: 'POST',
      url: '/api/admin/set-avatar',
      payload: { profileId: 'P1', avatarSlug: 'lucas' },   // typo on purpose
    });
    expect(r.statusCode).toBe(400);
  });

  it('accepts null', async () => {
    const app = await makeApp();
    const r = await app.inject({
      method: 'POST',
      url: '/api/admin/set-avatar',
      payload: { profileId: 'P1', avatarSlug: null },
    });
    expect(r.statusCode).toBe(200);
  });

  it('accepts a valid slug', async () => {
    const app = await makeApp();
    const r = await app.inject({
      method: 'POST',
      url: '/api/admin/set-avatar',
      payload: { profileId: 'P1', avatarSlug: 'lukas' },
    });
    expect(r.statusCode).toBe(200);
  });

  it('rejects unknown profileId with 400', async () => {
    const app = await makeApp();
    const r = await app.inject({
      method: 'POST',
      url: '/api/admin/set-avatar',
      payload: { profileId: 'P9', avatarSlug: 'lukas' },
    });
    expect(r.statusCode).toBe(400);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

From `server/`:

```bash
pnpm test -- admin-avatar
```

Expected: FAIL — all four tests fail with 404 (route not defined).

- [ ] **Step 3: Add the endpoint**

In `server/src/routes/admin.ts`, inside `export async function adminRoutes(app: FastifyInstance)` (around line 41), add these lines near the top of the function:

```ts
const AvatarSlug = z.enum(['lukas', 'harald', 'fredrik', 'oyvind']);
```

Then add this route handler after the existing handlers, before the closing `}` of `adminRoutes`:

```ts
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
    source: 'WEB',
    type: 'PROFILE_AVATAR_CHANGED',
    actorProfileId: body.profileId,
    message: `Admin set ${existing.displayName} avatar to ${body.avatarSlug ?? 'none'}`,
  });
  await broadcast();
  return { ok: true };
});
```

Note: the zod `.parse()` will throw on invalid input, which Fastify turns into a 400 by default. If the project installs a custom error handler that changes this, check `server/src/index.ts` and adjust — but as written, `.parse()` failure → 400 matches the existing pattern in `reroll-board` and `toggle-task`.

- [ ] **Step 4: Run the tests again to verify they pass**

From `server/`:

```bash
pnpm test -- admin-avatar
```

Expected: all 4 pass.

- [ ] **Step 5: Commit**

```bash
git add server/src/routes/admin.ts server/tests/admin-avatar.test.ts
git commit -m "feat(server): POST /api/admin/set-avatar with validation"
```

---

## Task 4: Avatar module — types, palette, charmap helpers

**Files:**
- Create: `web/src/avatars/types.ts`
- Create: `web/src/avatars/palette.ts`
- Create: `web/src/avatars/charmap.ts`

- [ ] **Step 1: Create the Sprite type**

Create `web/src/avatars/types.ts`:

```ts
export interface Sprite {
  w: number;
  h: number;
  // Each frame is a flat array of length w*h, values are palette indices.
  frames: number[][];
}
```

- [ ] **Step 2: Create the shared palette**

Create `web/src/avatars/palette.ts`:

```ts
// Index 0 must be transparent. All other indices are opaque RGB hex.
// Kept compact so every sprite file reuses the same palette.
export const palette = [
  '#00000000', // 0  transparent
  '#1a1a1a',   // 1  outline / black
  '#3a2a1d',   // 2  deep brown (hair shadow, dark accents)
  '#f4d7b0',   // 3  skin light
  '#d9a87a',   // 4  skin shadow
  '#ffe9a8',   // 5  blonde light
  '#e0b964',   // 6  blonde mid
  '#7a4b2a',   // 7  brown hair mid
  '#5a3320',   // 8  brown hair dark
  '#b8b8b8',   // 9  hoodie grey light
  '#7d7d7d',   // 10 hoodie grey shadow
  '#3a6ea5',   // 11 denim blue
  '#24425f',   // 12 denim dark
  '#ffffff',   // 13 shirt white / shoe sole
  '#2e2e2e',   // 14 shoe black / dark slacks
  '#c9b58a',   // 15 chino tan / cream sweater
] as const;

export type PaletteIndex = number;
```

- [ ] **Step 3: Create charmap helpers**

Create `web/src/avatars/charmap.ts`:

```ts
export function grid(
  rows: string[],
  map: Record<string, number>,
  w: number,
  h: number,
): number[] {
  if (rows.length !== h) {
    throw new Error(`sprite grid: expected ${h} rows, got ${rows.length}`);
  }
  const out = new Array<number>(w * h);
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    if (row.length !== w) {
      throw new Error(`sprite grid: row ${y} has length ${row.length}, expected ${w}`);
    }
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      const idx = map[ch];
      if (idx === undefined) {
        throw new Error(`sprite grid: unknown char '${ch}' at (${x},${y})`);
      }
      out[y * w + x] = idx;
    }
  }
  return out;
}

// Produce a "breathing" second frame by shifting the entire image down by 1px.
// Top row becomes transparent, bottom row is dropped.
export function bobFrame(base: number[], w: number, h: number): number[] {
  const out = new Array<number>(w * h).fill(0);
  for (let y = 1; y < h; y++) {
    for (let x = 0; x < w; x++) {
      out[y * w + x] = base[(y - 1) * w + x];
    }
  }
  return out;
}
```

- [ ] **Step 4: Typecheck**

From `web/`:

```bash
pnpm exec tsc -b
```

Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add web/src/avatars/types.ts web/src/avatars/palette.ts web/src/avatars/charmap.ts
git commit -m "feat(web): avatar sprite types, palette and charmap helpers"
```

---

## Task 5: Neutral fallback sprite

**Files:**
- Create: `web/src/avatars/sprites/neutral.ts`

- [ ] **Step 1: Create the neutral sprite**

Create `web/src/avatars/sprites/neutral.ts`:

```ts
import type { Sprite } from '../types';
import { grid, bobFrame } from '../charmap';

const W = 24;
const H = 40;

const MAP: Record<string, number> = {
  '.': 0,   // transparent
  'K': 1,   // outline
  'G': 10,  // grey body (hoodie-grey-shadow — neutral)
  'g': 9,   // grey body lighter
  '?': 14,  // dark mark for '?' on chest
};

const base = grid([
  '........................',
  '........................',
  '.........KKKKKK.........',
  '........KGGGGGGK........',
  '.......KGGGGGGGGK.......',
  '.......KGgggggggK.......',
  '......KGgggggggggK......',
  '......KGggKggKgggK......',
  '......KGgggggggggK......',
  '......KGgggggggggK......',
  '......KGgggKKgggggK.....',
  '.......KGgggggggK.......',
  '........KKGGGGKK........',
  '.........KGGGGK.........',
  '........KKGGGGKK........',
  '.......KGGKKKKGGK.......',
  '......KGGGGGGGGGGK......',
  '.....KGGGGGGGGGGGGK.....',
  '.....KGGG?GGGGGGGGK.....',
  '.....KGGGG?GGGGGGGK.....',
  '.....KGGGG?GGGGGGGK.....',
  '.....KGGGGGGGGGGGGK.....',
  '.....KGGGG?GGGGGGGK.....',
  '.....KGGGGGGGGGGGGK.....',
  '.....KGGGGGGGGGGGGK.....',
  '.....KGGGGGGGGGGGGK.....',
  '.....KGGGGGGGGGGGGK.....',
  '.....KKKKKKKKKKKKKK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '....KKKKKKKKKKKKKKKK....',
  '...KKKKKKKKKKKKKKKKKK...',
  '...KKKKKKKKKKKKKKKKKK...',
], MAP, W, H);

export const neutralSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
```

- [ ] **Step 2: Typecheck and runtime-validate**

From `web/`:

```bash
pnpm exec tsc -b
```

Expected: exit 0. (The grid dimension check runs only at module load, not compile time — it's exercised in the test in Task 6.)

- [ ] **Step 3: Commit**

```bash
git add web/src/avatars/sprites/neutral.ts
git commit -m "feat(web): neutral fallback avatar sprite"
```

---

## Task 6: `PixelAvatar` component + sprite smoke test

**Files:**
- Create: `web/src/avatars/index.ts` (barrel + slug type)
- Create: `web/src/avatars/PixelAvatar.tsx`
- Create: `web/src/avatars/__tests__/sprites.test.ts`

- [ ] **Step 1: Create the barrel module**

Create `web/src/avatars/index.ts`:

```ts
import type { Sprite } from './types';
import { neutralSprite } from './sprites/neutral';

export const AVATAR_SLUGS = ['lukas', 'harald', 'fredrik', 'oyvind'] as const;
export type AvatarSlug = typeof AVATAR_SLUGS[number];

// Populated per-slug in later tasks. For now all four fall back to neutral.
// Tasks 7–10 will replace these imports.
export const sprites: Record<AvatarSlug, Sprite> = {
  lukas:    neutralSprite,
  harald:   neutralSprite,
  fredrik:  neutralSprite,
  oyvind:   neutralSprite,
};

export { neutralSprite };
export type { Sprite };
```

Note: the task order here installs `PixelAvatar` before any character sprite exists, so we wire everything to `neutralSprite` as a placeholder. Tasks 7–10 replace each slot in `sprites` with the real import. This is an intentional choice — it lets us land the component behind real rendering early and iterate on art in isolation.

- [ ] **Step 2: Create the PixelAvatar component**

Create `web/src/avatars/PixelAvatar.tsx`:

```tsx
import { useEffect, useRef } from 'react';
import type { Team } from '../types';
import { palette } from './palette';
import { sprites, neutralSprite, type AvatarSlug } from './index';

export interface PixelAvatarProps {
  slug: AvatarSlug | null;
  size: number;           // rendered height in CSS pixels
  team?: Team;            // tints the neutral fallback when slug is null
  frameMs?: number;       // animation frame interval
  className?: string;
}

// Parse #RRGGBBAA / #RRGGBB / #RGBA / #RGB to [r, g, b, a].
function parseHex(hex: string): [number, number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (h.length === 4) h = h.split('').map(c => c + c).join('');
  if (h.length === 6) h = h + 'ff';
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const a = parseInt(h.slice(6, 8), 16);
  return [r, g, b, a];
}

const rgba = palette.map(parseHex);

export function PixelAvatar({
  slug,
  size,
  team,
  frameMs = 500,
  className,
}: PixelAvatarProps) {
  const sprite = slug === null ? neutralSprite : sprites[slug];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameIdxRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { w, h, frames } = sprite;
    const img = ctx.createImageData(w, h);

    const draw = () => {
      const data = frames[frameIdxRef.current % frames.length];
      for (let i = 0; i < data.length; i++) {
        const [r, g, b, a] = rgba[data[i]];
        const o = i * 4;
        img.data[o]     = r;
        img.data[o + 1] = g;
        img.data[o + 2] = b;
        img.data[o + 3] = a;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.putImageData(img, 0, 0);
    };

    draw();
    if (frames.length <= 1) return;
    const id = window.setInterval(() => {
      frameIdxRef.current = (frameIdxRef.current + 1) % frames.length;
      draw();
    }, frameMs);
    return () => window.clearInterval(id);
  }, [sprite, frameMs]);

  const { w, h } = sprite;
  const aspect = w / h;
  const width = Math.round(size * aspect);

  // Team tint is only applied for the null/neutral case.
  const tintFilter =
    slug === null && team === 'RED'   ? 'hue-rotate(-20deg) saturate(1.4) sepia(0.4)' :
    slug === null && team === 'GREEN' ? 'hue-rotate(70deg) saturate(1.2)' :
    undefined;

  return (
    <canvas
      ref={canvasRef}
      width={w}
      height={h}
      className={className}
      style={{
        width,
        height: size,
        imageRendering: 'pixelated',
        filter: tintFilter,
      }}
    />
  );
}
```

- [ ] **Step 3: Write the sprite smoke test**

Create `web/src/avatars/__tests__/sprites.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { palette } from '../palette';
import { AVATAR_SLUGS, sprites, neutralSprite } from '../index';

describe('sprite palette indices', () => {
  const all = [neutralSprite, ...AVATAR_SLUGS.map(s => sprites[s])];

  it('each frame has length w*h and all indices are in palette range', () => {
    for (const sprite of all) {
      for (const frame of sprite.frames) {
        expect(frame.length).toBe(sprite.w * sprite.h);
        for (const idx of frame) {
          expect(idx).toBeGreaterThanOrEqual(0);
          expect(idx).toBeLessThan(palette.length);
        }
      }
    }
  });

  it('has at least one frame per sprite', () => {
    for (const sprite of all) {
      expect(sprite.frames.length).toBeGreaterThanOrEqual(1);
    }
  });
});
```

- [ ] **Step 4: Run the test**

From `web/`:

```bash
pnpm test -- sprites
```

Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add web/src/avatars/index.ts web/src/avatars/PixelAvatar.tsx web/src/avatars/__tests__/sprites.test.ts
git commit -m "feat(web): PixelAvatar component + sprite palette smoke test"
```

---

## Task 7: Lukas sprite

**Files:**
- Create: `web/src/avatars/sprites/lukas.ts`
- Modify: `web/src/avatars/index.ts`

**Character cues:** blonde centre-part hair (slightly thin, visible forehead gap), grey hoodie/crewneck with baggy drape, baggy blue denim, black skate shoes with white soles.

- [ ] **Step 1: Create the sprite**

Create `web/src/avatars/sprites/lukas.ts`:

```ts
import type { Sprite } from '../types';
import { grid, bobFrame } from '../charmap';

const W = 24;
const H = 40;

const MAP: Record<string, number> = {
  '.': 0,   // transparent
  'K': 1,   // outline black
  'S': 3,   // skin light
  's': 4,   // skin shadow
  'B': 5,   // blonde light
  'b': 6,   // blonde mid
  'H': 9,   // hoodie grey light
  'h': 10,  // hoodie grey shadow
  'D': 11,  // denim blue
  'd': 12,  // denim dark
  'X': 14,  // shoe black
  'W': 13,  // shoe white sole
};

const base = grid([
  '........................',
  '........................',
  '........KKKKKKKK........',
  '.......KBBBBBBBBK.......',
  '......KBBBBbbBBBBK......',
  '......KBBBbKKbBBBK......',
  '......KBBbSSSSbBBK......',
  '......KBSSSSSSSSSK......',
  '......KSSKSSSSKSSK......',
  '......KSSSSSSSSSSK......',
  '......KSssSSSSssSK......',
  '.......KSSSKKSSSK.......',
  '........KKSSSSKK........',
  '.........KSSSSK.........',
  '........KHKSSKHK........',
  '.......KHHHSSHHHK.......',
  '......KHHHHHHHHHHK......',
  '.....KHHHhhHHhhHHHK.....',
  '.....KHHHHHHHHHHHHK.....',
  '.....KHHhhHHHHhhHHK.....',
  '.....KHHHHHHHHHHHHK.....',
  '.....KHHHhhHHhhHHHK.....',
  '.....KHHHHHHHHHHHHK.....',
  '.....KHHhhHHHHhhHHK.....',
  '.....KHHHHHHHHHHHHK.....',
  '.....KHHHHHHHHHHHHK.....',
  '.....KHHHHHHHHHHHHK.....',
  '.....KKKKKKKKKKKKKK.....',
  '.....KDDDDDDKDDDDDK.....',
  '.....KDddDDDKDDDddK.....',
  '.....KDDDDDDKDDDDDK.....',
  '.....KDDdDDDKDDDdDK.....',
  '.....KDDDDDDKDDDDDK.....',
  '.....KDDDDddKddDDDK.....',
  '.....KDDDDDDKDDDDDK.....',
  '.....KDDDDDDKDDDDDK.....',
  '.....KDDDDDDKDDDDDK.....',
  '....KXXXXXXXKXXXXXXXK...',
  '...KXXXXXXXXKKXXXXXXXK..',
  '...KWWWWWWWWWKWWWWWWWK..',
], MAP, W, H);

export const lukasSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
```

- [ ] **Step 2: Wire it in the barrel**

In `web/src/avatars/index.ts`, replace the `lukas: neutralSprite` line and add the import:

```ts
import { lukasSprite } from './sprites/lukas';
```

```ts
export const sprites: Record<AvatarSlug, Sprite> = {
  lukas:    lukasSprite,
  harald:   neutralSprite,
  fredrik:  neutralSprite,
  oyvind:   neutralSprite,
};
```

- [ ] **Step 3: Run the sprite test**

From `web/`:

```bash
pnpm test -- sprites
```

Expected: PASS (still 2 tests, palette indices all in range).

- [ ] **Step 4: Visual iteration (manual)**

Start the dev server from `web/`:

```bash
pnpm dev
```

Open the app, get to a surface that renders Lukas (ProfilePicker after Task 12). If the sprite looks off (wrong proportions, ambiguous silhouette), iterate on the char-grid in `lukas.ts` until it reads as described. Do not leave the grid in a broken visual state; re-run `pnpm test -- sprites` after each change to confirm indices are still valid.

Note: visual iteration is expected — the grid above is a first-draft. 1–3 iteration passes is normal.

- [ ] **Step 5: Commit**

```bash
git add web/src/avatars/sprites/lukas.ts web/src/avatars/index.ts
git commit -m "feat(web): Lukas pixel avatar sprite"
```

---

## Task 8: Harald sprite

**Files:**
- Create: `web/src/avatars/sprites/harald.ts`
- Modify: `web/src/avatars/index.ts`

**Character cues:** long brown curly hair to shoulders, round glasses (2px lenses + bridge), baggy dark patterned shirt unbuttoned over a tee, loose dark trousers, casual dark shoes.

- [ ] **Step 1: Create the sprite**

Create `web/src/avatars/sprites/harald.ts`:

```ts
import type { Sprite } from '../types';
import { grid, bobFrame } from '../charmap';

const W = 24;
const H = 40;

const MAP: Record<string, number> = {
  '.': 0,
  'K': 1,   // outline
  'S': 3,   // skin
  's': 4,   // skin shadow
  'H': 7,   // brown hair mid
  'h': 8,   // brown hair dark (shadow / curls)
  'G': 14,  // glasses frame (dark)
  'T': 14,  // dark shirt / trouser
  't': 2,   // dark shirt shadow (deep brown)
  'X': 14,  // shoe dark
  'W': 9,   // tee grey under shirt
};

const base = grid([
  '........................',
  '.......KKKKKKKK.........',
  '......KhHHHhhHHhK.......',
  '.....KHHhhHHHhhHHK......',
  '.....KhHHhHhhHhhHK......',
  '....KHHHSSSSSSSSHHK.....',
  '....KhHSSSSSSSSSSHK.....',
  '....KHSGGKSSKGGSSHK.....',
  '....KhSGSGSSGSGSShK.....',
  '....KHSKGGKKGGKSSHK.....',
  '....KhSSSSSSSSSShHK.....',
  '....KHSssSSSSssSSHK.....',
  '....KHHSSSKKSSSShhK.....',
  '....KhHSSSSSSSSHHhK.....',
  '....KHhHKSSSSKhHHHK.....',
  '.....KKhhKKKKhhKK.......',
  '......KTTKKKKTTK........',
  '.....KTTTWWWWTTTK.......',
  '....KTttTWWWWTttTK......',
  '....KTTTTWWWWTTTTK......',
  '....KTTtTWWWWTtTTK......',
  '....KTTTTWWWWTTTTK......',
  '....KTTtTWWWWTtTTK......',
  '....KTTTTWWWWTTTTK......',
  '....KTTtTWWWWTtTTK......',
  '....KTTTTWWWWTTTTK......',
  '....KTTTTTTTTTTTTK......',
  '....KKKKKKKKKKKKKK......',
  '....KTTTTTTKTTTTTK......',
  '....KTtTTTTKTTTTtK......',
  '....KTTTTTTKTTTTTK......',
  '....KTTtTTTKTTTtTK......',
  '....KTTTTTTKTTTTTK......',
  '....KTtTTTTKTTTTtK......',
  '....KTTTTTTKTTTTTK......',
  '....KTTTTTTKTTTTTK......',
  '....KTTTTTTKTTTTTK......',
  '...KXXXXXXXKXXXXXXK.....',
  '..KXXXXXXXXKKXXXXXXK....',
  '..KXXXXXXXXXKXXXXXXK....',
], MAP, W, H);

export const haraldSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
```

- [ ] **Step 2: Wire it in the barrel**

In `web/src/avatars/index.ts`, add the import and replace `harald: neutralSprite`:

```ts
import { haraldSprite } from './sprites/harald';
```

```ts
export const sprites: Record<AvatarSlug, Sprite> = {
  lukas:    lukasSprite,
  harald:   haraldSprite,
  fredrik:  neutralSprite,
  oyvind:   neutralSprite,
};
```

- [ ] **Step 3: Run the sprite test**

From `web/`:

```bash
pnpm test -- sprites
```

Expected: PASS.

- [ ] **Step 4: Visual iteration (manual)**

As Task 7 Step 4. Pay particular attention to: the glasses (should read as two distinct 2-px lenses with a visible bridge), the hair volume (must clearly extend to the shoulders, not just a cap), and the baggy shirt silhouette (wider than skin shoulders).

- [ ] **Step 5: Commit**

```bash
git add web/src/avatars/sprites/harald.ts web/src/avatars/index.ts
git commit -m "feat(web): Harald pixel avatar sprite"
```

---

## Task 9: Fredrik sprite

**Files:**
- Create: `web/src/avatars/sprites/fredrik.ts`
- Modify: `web/src/avatars/index.ts`

**Character cues:** short brown-black wavy hair, crisp white button-up tucked in, dark slacks, polished dark dress shoes, clean silhouette (no baggy folds).

- [ ] **Step 1: Create the sprite**

Create `web/src/avatars/sprites/fredrik.ts`:

```ts
import type { Sprite } from '../types';
import { grid, bobFrame } from '../charmap';

const W = 24;
const H = 40;

const MAP: Record<string, number> = {
  '.': 0,
  'K': 1,
  'S': 3,
  's': 4,
  'H': 8,   // dark brown hair
  'h': 2,   // darker shadow (deep brown)
  'W': 13,  // shirt white
  'w': 9,   // shirt shadow (light grey)
  'T': 14,  // slacks / shoe dark
  'B': 14,  // button placket dark
};

const base = grid([
  '........................',
  '........................',
  '.........KKKKKKK........',
  '........KhHHHHHHK.......',
  '.......KHHHhhhHHHK......',
  '.......KHhhhhhhHHK......',
  '.......KHSSSSSSSHK......',
  '.......KSSKSSSKSSK......',
  '.......KSSSSSSSSSK......',
  '.......KSssSSSssSK......',
  '.......KSSSSSSSSSK......',
  '........KSSKKSSSK.......',
  '........KKSSSSSKK.......',
  '.........KSSSSSK........',
  '........KKKSSSKKK.......',
  '.......KWWWSSWWWK.......',
  '......KWWWWBBWWWWK......',
  '......KWWWWBBWWWWK......',
  '......KWwWWBBWWWwK......',
  '......KWWWWBBWWWWK......',
  '......KWwWWBBWWWwK......',
  '......KWWWWBBWWWWK......',
  '......KWwWWBBWWWwK......',
  '......KWWWWBBWWWWK......',
  '......KWwWWBBWWWwK......',
  '......KWWWWBBWWWWK......',
  '......KKKKKKKKKKKK......',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '.....KKTTTTTTKTTTTKK....',
  '....KTTTTTTTTKKTTTTTTK..',
  '....KTTTTTTTTTKTTTTTTK..',
], MAP, W, H);

export const fredrikSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
```

- [ ] **Step 2: Wire it in the barrel**

In `web/src/avatars/index.ts`:

```ts
import { fredrikSprite } from './sprites/fredrik';
```

```ts
export const sprites: Record<AvatarSlug, Sprite> = {
  lukas:    lukasSprite,
  harald:   haraldSprite,
  fredrik:  fredrikSprite,
  oyvind:   neutralSprite,
};
```

- [ ] **Step 3: Run the sprite test**

From `web/`:

```bash
pnpm test -- sprites
```

Expected: PASS.

- [ ] **Step 4: Visual iteration (manual)**

As previous. Silhouette should read as trim/tucked, not baggy. Button placket (`B` column) should be visible as a vertical dark stripe down the shirt centre.

- [ ] **Step 5: Commit**

```bash
git add web/src/avatars/sprites/fredrik.ts web/src/avatars/index.ts
git commit -m "feat(web): Fredrik pixel avatar sprite"
```

---

## Task 10: Øyvind sprite

**Files:**
- Create: `web/src/avatars/sprites/oyvind.ts`
- Modify: `web/src/avatars/index.ts`

**Character cues:** blonde side-part swept to the right (viewer-left), cream sweater with white shirt collar peeking at the neck, tan chinos, brown-ish loafers.

- [ ] **Step 1: Create the sprite**

Create `web/src/avatars/sprites/oyvind.ts`:

```ts
import type { Sprite } from '../types';
import { grid, bobFrame } from '../charmap';

const W = 24;
const H = 40;

const MAP: Record<string, number> = {
  '.': 0,
  'K': 1,
  'S': 3,
  's': 4,
  'B': 5,   // blonde light
  'b': 6,   // blonde mid (shadow side)
  'C': 15,  // cream sweater / chino
  'c': 6,   // warm shadow (reuse blonde mid as a warm mid-tone for sweater shadow; keeps palette small)
  'W': 13,  // shirt white collar
  'T': 14,  // shoe dark
  't': 8,   // chino shadow (reuse dark brown for chino fold shadow)
};

const base = grid([
  '........................',
  '........................',
  '........KKKKKKK.........',
  '.......KBBBBBBBK........',
  '......KBBBBBBBBbK.......',
  '......KBBBBBBBbbK.......',
  '......KBBBbbbbSBK.......',
  '......KBSSSSSSSSK.......',
  '......KSSKSSSSKSK.......',
  '......KSSSSSSSSSK.......',
  '......KSssSSSSssK.......',
  '......KSSSKKSSSSK.......',
  '.......KKSSSSSSK........',
  '........KSSSSSK.........',
  '.......KWKSSSKWK........',
  '......KCCWKKWCCK........',
  '.....KCCCCWWCCCCK.......',
  '.....KCCccCCCCccCK......',
  '.....KCCCCCCCCCCCK......',
  '.....KCCcCCCCCCCcK......',
  '.....KCCCCCCCCCCCK......',
  '.....KCCccCCCCccCK......',
  '.....KCCCCCCCCCCCK......',
  '.....KCCcCCCCCCCcK......',
  '.....KCCCCCCCCCCCK......',
  '.....KCCCCCCCCCCCK......',
  '.....KCCCCCCCCCCCK......',
  '.....KKKKKKKKKKKKK......',
  '.....KCCCCCCKCCCCK......',
  '.....KCCtCCCKCCtCK......',
  '.....KCCCCCCKCCCCK......',
  '.....KCCCtCCKCCCCK......',
  '.....KCCCCCCKCCtCK......',
  '.....KCCCCCCKCCCCK......',
  '.....KCCCCCCKCCCCK......',
  '.....KCCCCCCKCCCCK......',
  '.....KCCCCCCKCCCCK......',
  '....KKTTTTTTKKTTTTK.....',
  '...KTTTTTTTTKKTTTTTK....',
  '...KTTTTTTTTTKTTTTTK....',
], MAP, W, H);

export const oyvindSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
```

- [ ] **Step 2: Wire it in the barrel**

In `web/src/avatars/index.ts`:

```ts
import { oyvindSprite } from './sprites/oyvind';
```

```ts
export const sprites: Record<AvatarSlug, Sprite> = {
  lukas:    lukasSprite,
  harald:   haraldSprite,
  fredrik:  fredrikSprite,
  oyvind:   oyvindSprite,
};
```

- [ ] **Step 3: Run the sprite test**

From `web/`:

```bash
pnpm test -- sprites
```

Expected: PASS.

- [ ] **Step 4: Visual iteration (manual)**

As previous. The hair should read as asymmetric (part offset to viewer-left), and the white collar should be visible as a small V at the neck between the cream sweater body.

- [ ] **Step 5: Commit**

```bash
git add web/src/avatars/sprites/oyvind.ts web/src/avatars/index.ts
git commit -m "feat(web): Oyvind pixel avatar sprite"
```

---

## Task 11: Web types + API client method

**Files:**
- Modify: `web/src/types.ts`
- Modify: `web/src/api/client.ts`

- [ ] **Step 1: Add AvatarSlug to types**

In `web/src/types.ts`, add near the top with the other type aliases:

```ts
export type AvatarSlug = 'lukas' | 'harald' | 'fredrik' | 'oyvind';
```

Then extend the `Profile` interface (currently lines 8–12) to include `avatarSlug`:

```ts
export interface Profile {
  id: ProfileId; team: Team; displayName: string;
  totalLevel?: number; combatLevel?: number; rsn?: string;
  avatarSlug?: AvatarSlug | null;
  completed: ProfileCompleted;
}
```

- [ ] **Step 2: Add adminSetAvatar to the API client**

In `web/src/api/client.ts`, add `AvatarSlug` to the imports and a new method inside the `api` object:

```ts
import type { ProfileId, Tier, Team, AvatarSlug } from '../types';
```

```ts
adminSetAvatar: (profileId: ProfileId, avatarSlug: AvatarSlug | null) =>
  post('/api/admin/set-avatar', { profileId, avatarSlug }),
```

Place it with the other `admin*` methods.

- [ ] **Step 3: Typecheck**

From `web/`:

```bash
pnpm exec tsc -b
```

Expected: exit 0.

- [ ] **Step 4: Commit**

```bash
git add web/src/types.ts web/src/api/client.ts
git commit -m "feat(web): AvatarSlug type + adminSetAvatar api"
```

---

## Task 12: Render PixelAvatar in ProfilePicker

**Files:**
- Modify: `web/src/components/ProfilePicker.tsx`

- [ ] **Step 1: Add PixelAvatar above each button**

In `web/src/components/ProfilePicker.tsx`, import the component and add it inside the button:

```tsx
import { PixelAvatar } from "../avatars/PixelAvatar";
```

Replace the existing button body with a vertical stack:

```tsx
{state.profiles.map((p) => (
  <button
    key={p.id}
    onClick={() => setProfile(p.id as ProfileId)}
    className={`flex flex-col items-center rounded-xl px-6 py-6 text-lg font-semibold ring-1 transition hover:scale-105 ${
      p.team === "RED"
        ? "bg-red-900/60 ring-red-700"
        : "bg-emerald-900/60 ring-emerald-700"
    }`}
  >
    <PixelAvatar slug={p.avatarSlug ?? null} team={p.team} size={160} />
    <div className="mt-2">{p.displayName}</div>
    <div className="mt-1 text-sm opacity-70">Team {p.team}</div>
  </button>
))}
```

- [ ] **Step 2: Typecheck**

From `web/`:

```bash
pnpm exec tsc -b
```

Expected: exit 0.

- [ ] **Step 3: Visual check**

Run `pnpm dev`, open the profile picker. Expected: each of the 4 buttons shows a 160-px-tall pixel avatar above the name. If any profile has no `avatarSlug` set yet (the fresh DB default), it shows the tinted neutral silhouette. The sprite bobs every 500 ms.

- [ ] **Step 4: Commit**

```bash
git add web/src/components/ProfilePicker.tsx
git commit -m "feat(web): render PixelAvatar in ProfilePicker"
```

---

## Task 13: Render PixelAvatar in TeamSection

**Files:**
- Modify: `web/src/components/TeamSection.tsx`

- [ ] **Step 1: Replace the initial-letter circle**

In `web/src/components/TeamSection.tsx`, import the component:

```tsx
import { PixelAvatar } from '../avatars/PixelAvatar';
```

Then in the local `Avatar` component (around lines 23–35), replace the "circle avatar" div with:

```tsx
{/* pixel avatar */}
<div className={`h-12 rounded-md ring-2 transition-transform hover:scale-105 ${ringColor} flex items-center justify-center bg-neutral-800 overflow-hidden`}>
  <PixelAvatar slug={profile.avatarSlug ?? null} team={team} size={48} />
</div>
```

Remove the `initial` constant (no longer used) if the TypeScript compiler complains.

- [ ] **Step 2: Typecheck**

From `web/`:

```bash
pnpm exec tsc -b
```

Expected: exit 0. If `initial` is reported as unused, delete the line.

- [ ] **Step 3: Visual check**

Run `pnpm dev`, confirm the team section shows small pixel avatars (48 px tall) instead of initial-letter circles. Hover should still show the callout with stats.

- [ ] **Step 4: Commit**

```bash
git add web/src/components/TeamSection.tsx
git commit -m "feat(web): render PixelAvatar in TeamSection"
```

---

## Task 14: Admin-panel avatar mapping section

**Files:**
- Modify: `web/src/components/TestGui.tsx`

- [ ] **Step 1: Add a collapsible section**

In `web/src/components/TestGui.tsx`, add imports at the top:

```tsx
import { AVATAR_SLUGS, type AvatarSlug } from '../avatars';
```

Add state for the expand toggle inside the `TestGui` component, alongside the existing `useState` calls:

```tsx
const [avatarOpen, setAvatarOpen] = useState(false);
```

Insert this block immediately after the opening of the modal content `<div>` (right after the header row around line 50, before the existing action button row at line 52):

```tsx
{/* Avatar mapping (collapsible) */}
<div className="mb-3 rounded bg-neutral-800/60 ring-1 ring-neutral-700">
  <button
    onClick={() => setAvatarOpen(v => !v)}
    className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold"
  >
    <span>{avatarOpen ? '▾' : '▸'} Avatar mapping</span>
    <span className="text-xs opacity-60">which sprite shows for each profile</span>
  </button>
  {avatarOpen && (
    <div className="space-y-1 border-t border-neutral-700 p-3">
      {state.profiles.map(p => (
        <div key={p.id} className="flex items-center justify-between gap-3 text-sm">
          <span>
            <span className="opacity-60">{p.id}</span>{' '}
            <span className="font-medium">{p.displayName}</span>{' '}
            <span className="opacity-60">({p.team})</span>
          </span>
          <select
            value={p.avatarSlug ?? ''}
            onChange={e => {
              const v = e.target.value;
              const slug: AvatarSlug | null = v === '' ? null : (v as AvatarSlug);
              void api.adminSetAvatar(p.id, slug);
            }}
            className="rounded bg-neutral-900 px-2 py-1 text-sm ring-1 ring-neutral-700"
          >
            <option value="">— (none)</option>
            {AVATAR_SLUGS.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      ))}
    </div>
  )}
</div>
```

- [ ] **Step 2: Typecheck**

From `web/`:

```bash
pnpm exec tsc -b
```

Expected: exit 0.

- [ ] **Step 3: Functional check**

Run `pnpm dev`. Open admin panel. Click "▸ Avatar mapping" — should expand. Change the dropdown for P1 to "lukas" — the profile picker (if currently on that view) or team section should re-render with Lukas's sprite after the state refetch. Reload the page — the mapping persists (confirmed via server). Change back to "— (none)" — the neutral silhouette returns.

- [ ] **Step 4: Commit**

```bash
git add web/src/components/TestGui.tsx
git commit -m "feat(web): avatar mapping collapsible in admin panel"
```

---

## Task 15: Final verification

- [ ] **Step 1: Full web typecheck**

From `web/`:

```bash
pnpm exec tsc -b
```

Expected: exit 0.

- [ ] **Step 2: Full web test suite**

From `web/`:

```bash
pnpm test
```

Expected: all tests pass (the sprites test is the only one we added in web).

- [ ] **Step 3: Full server typecheck**

From `server/`:

```bash
pnpm exec tsc -p .
```

Expected: exit 0.

- [ ] **Step 4: Full server test suite**

From `server/`:

```bash
pnpm test
```

Expected: all tests pass, including the new admin-avatar tests and the pre-existing server tests.

- [ ] **Step 5: End-to-end manual check**

Run both apps (`pnpm dev` in `server/` and `web/`). Walk through:

1. Fresh profile picker — all 4 profiles show neutral tinted silhouettes (avatarSlug is NULL in DB).
2. Open admin panel, expand Avatar mapping, set P1→lukas, P2→harald, P3→fredrik, P4→oyvind.
3. Return to profile picker — all 4 profiles now show their real sprites, breathing.
4. Pick a profile, enter the board — team section avatars are small versions of the same sprites.
5. Reload the page — mapping persists (server-side), all 4 sprites are still in place.
6. Unset P1 in admin — it reverts to the tinted neutral silhouette in both picker and team section.

- [ ] **Step 6: No commit needed — verification only**

---

## Self-Review Notes

- **Spec coverage:** Architecture (Tasks 4–6), avatar content (Tasks 5, 7–10), data model / DB (Task 1), state GET (Task 2), admin endpoint (Task 3), web types + API (Task 11), ProfilePicker (Task 12), TeamSection (Task 13), admin UI (Task 14), testing (Tasks 3, 6). All covered.
- **Placeholder scan:** No "TBD" / "implement later" / "fill in details". Sprite grids are concrete. Visual-iteration steps in Tasks 7–10 are explicit acknowledgements that pixel art requires tweaking; they are not placeholders — the initial grid is real.
- **Type consistency:** `AvatarSlug = 'lukas' | 'harald' | 'fredrik' | 'oyvind'` used consistently in server (zod), server state, web types, web api client, web component. `avatar_slug` is the DB column, `avatarSlug` is the TS camel-case mirror — matches existing `display_name` / `displayName` precedent.
- **Execution ordering note:** The neutral sprite (Task 5) + barrel (Task 6) land first, wired with all 4 slots pointing at neutral. Tasks 7–10 swap one slot at a time; the app compiles at every step, and any individual sprite task can be committed and smoke-tested without the others. ProfilePicker/TeamSection integration (Tasks 12–13) can ship before all 4 sprites are authored — it just renders neutral silhouettes for the unmapped slugs.
