import { describe, it, expect } from 'vitest';
import { palette } from '../palette';
import { AVATAR_SLUGS, sprites, neutralSprite } from '../index';

describe('sprite palette indices', () => {
  const all = [neutralSprite, ...AVATAR_SLUGS.flatMap(s => Object.values(sprites[s]!))];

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
