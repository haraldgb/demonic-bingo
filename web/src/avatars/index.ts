import type { Sprite } from './types';
import { neutralSprite } from './sprites/neutral';
import { lukasSprite } from './sprites/lukas';
import { haraldSprite } from './sprites/harald';
import { fredrikSprite } from './sprites/fredrik';
import { oyvindSprite } from './sprites/oyvind';

export const AVATAR_SLUGS = ['lukas', 'harald', 'fredrik', 'oyvind'] as const;
export type AvatarSlug = typeof AVATAR_SLUGS[number];

// Populated per-slug in later tasks. For now all four fall back to neutral.
// Tasks 7–10 will replace these imports.
export const sprites: Record<AvatarSlug, Sprite> = {
  lukas:    lukasSprite,
  harald:   haraldSprite,
  fredrik:  fredrikSprite,
  oyvind:   oyvindSprite,
};

export { neutralSprite };
export type { Sprite };
