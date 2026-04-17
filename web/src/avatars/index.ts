import type { Sprite } from './types';
import type { EffectiveDrunkState } from './drunk';
import { neutralSprite } from './sprites/neutral';
import { lukasSprite } from './sprites/lukas';
import { haraldSprite } from './sprites/harald';
import { fredrikSprite } from './sprites/fredrik';
import { oyvindSprite } from './sprites/oyvind';

export const AVATAR_SLUGS = ['lukas', 'harald', 'fredrik', 'oyvind'] as const;
export type AvatarSlug = typeof AVATAR_SLUGS[number];

type SpriteSet = Record<EffectiveDrunkState, Sprite>;

function same(s: Sprite): SpriteSet {
  return { sober: s, tipsy: s, drunk: s, blasted: s, sleeping: s };
}

export const sprites: Record<AvatarSlug, SpriteSet> = {
  lukas:    same(lukasSprite),
  harald:   same(haraldSprite),
  fredrik:  same(fredrikSprite),
  oyvind:   same(oyvindSprite),
};

export { neutralSprite };
export type { Sprite };
