# Pixel Avatars — Design

Full-body pixel-art sprites for the four real participants (Lukas, Harald, Fredrik, Øyvind), rendered in the web app on the profile picker and team section, with a server-persisted profile → avatar mapping editable from the admin panel.

## Goals

- Recognisable stylised sprites matching each participant's described look (hair, clothing, glasses).
- Render in-place breathing animation ("static movement") without external image assets.
- Mapping between ProfileId and avatar is editable at runtime by an admin and shared across all clients.
- Easy to re-dress a character in code later (one-file edit per sprite).

## Non-goals

- Photo-accurate likenesses. Sprites are stylised; identity comes from hair colour/shape, glasses, and clothing silhouette.
- Runtime wardrobe/outfit swapping for end users. (Outfit changes are a code edit, not a UI feature.)
- Layered/composable sprite system. Each sprite is authored as a single flat image.
- Avatars on LogPane / score badges. (Only profile picker + team section in this first pass.)

## Architecture

### Sprite data format

One TypeScript module per character at `web/src/avatars/sprites/<slug>.ts`:

```ts
import type { Sprite } from '../types';

export const lukasSprite: Sprite = {
  w: 24,
  h: 40,
  frames: [
    // frame 0: neutral
    [0, 0, 0, 1, 1, /* ... w*h indices into palette ... */],
    // frame 1: breath (1–2 px torso shift)
    [0, 0, 0, 1, 1, /* ... */],
  ],
};
```

A single shared palette lives at `web/src/avatars/palette.ts`:

```ts
export const palette = [
  '#00000000', // 0 transparent
  '#1a1a1a',   // 1 outline
  '#f2d7a8',   // 2 skin fair
  /* ... ~16 entries total ... */
] as const;
```

All four sprites index into the same palette — cohesive look, tiny bundle.

### `<PixelAvatar>` component

`web/src/avatars/PixelAvatar.tsx`:

```tsx
<PixelAvatar slug="lukas" size={192} />      // height in CSS px, width scales by aspect
<PixelAvatar slug={null} team="RED" size={48} />  // null → team-tinted neutral silhouette
```

- Renders a `<canvas width={w} height={h}>` (native sprite resolution).
- `useEffect` draws the current frame via `ctx.putImageData` from `palette` + `frames[i]`.
- `setInterval(500ms)` toggles `i ∈ {0, 1}` for the breathing bob.
- CSS: `width: size*aspect; height: size; image-rendering: pixelated;` — browser handles the nearest-neighbour upscale.
- Cleanup: clear interval on unmount.

### Sprite catalogue

`web/src/avatars/index.ts` exports a map:

```ts
export const AVATAR_SLUGS = ['lukas', 'harald', 'fredrik', 'oyvind'] as const;
export type AvatarSlug = typeof AVATAR_SLUGS[number];
export const sprites: Record<AvatarSlug, Sprite> = { lukas, harald, fredrik, oyvind };
export const neutralSprite: Sprite = /* ... */;
```

### Avatar content

Each sprite is 24×40 px, authored as a char-grid for readability and converted to palette indices at module load. Example:

```ts
const map = {
  '.': 0, 'K': 1, 'S': 2, 'H': 3, /* ... */
};
const frame0 = `
........................
........KKKKKK..........
.......KHHHHHHK.........
...
`;
```

**Lukas** — blonde centre-part (slightly thin), grey hoodie/crewneck with baggy drape, blue baggy denim, black skate shoes with white soles.

**Harald** — long brown curly hair to shoulders, round glasses (2px lenses + bridge), baggy dark patterned shirt unbuttoned over a tee, loose dark trousers, casual dark shoes.

**Fredrik** — short brown-black wavy hair, crisp white button-up tucked in, dark slacks, polished dark dress shoes. Clean silhouette.

**Øyvind** — blonde side-part swept to the right, cream sweater with white shirt collar peeking, tan chinos, brown loafers.

**Neutral fallback** — mid-grey body in same pose with a small `?` on chest. Rendered with a CSS tint filter to team red/green when `team` prop is supplied.

### Animation

Two frames per sprite. Frame 1 differs from frame 0 by a 1–2 px downward shift of the torso-and-legs region (head stays fixed), simulating shoulders rising and falling. 500 ms interval → ~1 Hz breath. No blink in v1 (can add later as a third frame cycle).

## Data model & persistence

### DB migration

Add a nullable column to `profiles`:

```ts
// server/src/db/schema.ts
export const profiles = pgTable('profiles', {
  // ...existing columns...
  avatarSlug: text('avatar_slug'),    // null | 'lukas' | 'harald' | 'fredrik' | 'oyvind'
});
```

Migration approach is decided at implementation time by reading the existing `server/` layout: if the repo uses versioned SQL migrations, add one; if it uses `drizzle-kit push` at dev time with no prod yet, extend the schema and push. Default value for existing rows is `NULL`.

### Server API

New admin route in `server/src/routes/admin.ts` (or wherever profile admin already lives):

```
PATCH /admin/profiles/:id
  body: { avatarSlug: 'lukas' | 'harald' | 'fredrik' | 'oyvind' | null }
  → 204 on success
  → 400 if :id is not a valid ProfileId
  → 400 if avatarSlug is not in the allowed set (or null)
```

Validation:

```ts
const ALLOWED = new Set(['lukas', 'harald', 'fredrik', 'oyvind']);
if (body.avatarSlug !== null && !ALLOWED.has(body.avatarSlug)) {
  return res.status(400).json({ error: 'unknown avatar slug' });
}
```

On success, append an event to the log: `type: 'profile.avatar.changed'`, message `"<displayName> avatar set to <slug|none>"`.

### State response

`avatarSlug` added to the `Profile` shape in the state GET response. Web type updated to match:

```ts
// web/src/types.ts
export type AvatarSlug = 'lukas' | 'harald' | 'fredrik' | 'oyvind';
export interface Profile {
  // ...existing fields...
  avatarSlug?: AvatarSlug | null;
}
```

## UI integration

### ProfilePicker

Above each profile button, render `<PixelAvatar slug={p.avatarSlug ?? null} team={p.team} size={192} />`. displayName stays as the button label below. When `avatarSlug` is null, the neutral silhouette renders tinted to the team colour.

### TeamSection

Replace the existing initial-letter circle (`TeamSection.tsx:25–26` area) with `<PixelAvatar slug={profile.avatarSlug ?? null} team={profile.team} size={48} />`. Keep the letter fallback if a consumer unexpectedly has no team (defensive).

### Admin panel

`TestGui.tsx` gets a new collapsible section pinned at the top:

```
▸ Avatar mapping       (collapsed by default)
```

Expanded view = 4 rows, one per profile in P1..P4 order:

```
Player 1 (RED)    [ — ▼ ]
Player 2 (RED)    [ Lukas ▼ ]
...
```

`<select>` options: `—` (null), Lukas, Harald, Fredrik, Øyvind. `onChange` fires `api.adminSetAvatar(profileId, slug | null)` which PATCHes the server. State refetch happens via the existing mechanism (already used by other admin buttons).

## Testing

Keep it light — this is mostly visual:

- Unit: sprite module loads without throwing (palette indices all in range).
- Unit: `PixelAvatar` renders a canvas of the expected size for a given slug.
- Unit: admin PATCH endpoint rejects an invalid slug with 400; accepts a valid one with 204.

Visual verification: run the dev server, open profile picker, visually confirm all four avatars render + bob; open admin panel, change a mapping, confirm picker updates after state refetch.

## Risks & open questions

- **Likeness quality.** I am hand-authoring these pixel grids. Expect stylised cartoon characters that read as "the guy with blonde centre-part hoodie" rather than photo-likenesses. If the result is unsatisfactory, iteration is cheap (edit one file per character).
- **Migration tooling.** The spec assumes we match the existing migration pattern in `server/`. If the project uses `drizzle-kit push` at dev time and nothing in prod yet, we may add the column via push rather than a versioned migration. Confirm during implementation.
- **State refresh latency.** Admin PATCH → state refetch means a brief flicker between old and new avatar. Acceptable for v1.
