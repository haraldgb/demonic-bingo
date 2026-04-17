import type { Sprite } from './types';
import type { EffectiveDrunkState } from './drunk';
import { neutralSprite } from './sprites/neutral';
import { lukasSprite } from './sprites/lukas';
import { lukasTipsySprite } from './sprites/lukas_tipsy';
import { lukasDrunkSprite } from './sprites/lukas_drunk';
import { lukasBlastedSprite } from './sprites/lukas_blasted';
import { haraldSprite } from './sprites/harald';
import { haraldTipsySprite } from './sprites/harald_tipsy';
import { haraldDrunkSprite } from './sprites/harald_drunk';
import { haraldBlastedSprite } from './sprites/harald_blasted';
import { haraldSleepingSprite } from './sprites/harald_sleeping';
import { fredrikSprite } from './sprites/fredrik';
import { fredrikTipsySprite } from './sprites/fredrik_tipsy';
import { fredrikDrunkSprite } from './sprites/fredrik_drunk';
import { fredrikBlastedSprite } from './sprites/fredrik_blasted';
import { oyvindSprite } from './sprites/oyvind';
import { oyvindTipsySprite } from './sprites/oyvind_tipsy';
import { oyvindDrunkSprite } from './sprites/oyvind_drunk';
import { oyvindBlastedSprite } from './sprites/oyvind_blasted';

export const AVATAR_SLUGS = ['lukas', 'harald', 'fredrik', 'oyvind'] as const;
export type AvatarSlug = typeof AVATAR_SLUGS[number];

type SpriteSet = Record<EffectiveDrunkState, Sprite>;

function same(s: Sprite): SpriteSet {
  return { sober: s, tipsy: s, drunk: s, blasted: s, sleeping: s };
}

export const sprites: Record<AvatarSlug, SpriteSet> = {
  lukas: {
    sober:    lukasSprite,
    tipsy:    lukasTipsySprite,
    drunk:    lukasDrunkSprite,
    blasted:  lukasBlastedSprite,
    sleeping: lukasBlastedSprite,
  },
  harald: {
    sober:    haraldSprite,
    tipsy:    haraldTipsySprite,
    drunk:    haraldDrunkSprite,
    blasted:  haraldBlastedSprite,
    sleeping: haraldSleepingSprite,
  },
  fredrik: {
    sober:    fredrikSprite,
    tipsy:    fredrikTipsySprite,
    drunk:    fredrikDrunkSprite,
    blasted:  fredrikBlastedSprite,
    sleeping: fredrikBlastedSprite,
  },
  oyvind: {
    sober:    oyvindSprite,
    tipsy:    oyvindTipsySprite,
    drunk:    oyvindDrunkSprite,
    blasted:  oyvindBlastedSprite,
    sleeping: oyvindBlastedSprite,
  },
};

export { neutralSprite };
export type { Sprite };
