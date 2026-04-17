import type { Sprite } from '../types';
import { grid, bobFrame } from '../charmap';

const W = 24;
const H = 40;

const MAP: Record<string, number> = {
  '.': 0,
  'K': 1,
  'S': 3,
  's': 4,
  'B': 5,
  'b': 6,
  'C': 15,
  'c': 6,
  'W': 13,
  'T': 14,
  't': 8,
  'F': 13,
  'A': 6,
};

// Tipsy: 2-wide mug on left side (cols 1-2), mild cheek shadow.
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
  '......KSsSSSSSsSK.......',
  '......KSssSSSSssK.......',
  '......KSSSKKSSSSK.......',
  '.......KKSSSSSSK........',
  '........KSSSSSK.........',
  '.......KWKSSSKWK........',
  '......KCCWWWWCCK........',
  '.....KCCCWWWWCCCK.......',
  '....KCCCCWWWWCCCCK......',
  '....KCCCCCCCCCCCCCCK....',
  '...KCCKCCCCCCCCCCKCCK...',
  '...KCCKCcCCCCCCcCKCCK...',
  '...KCCKCCCCCCCCCCKCCK...',
  '.FFKCCKCCCCccCCCCKCCK...',
  '.AAKCCKCCCCCCCCCCKCCK...',
  '.AAKCCKCcCCCCCCcCKCCK...',
  '.KKKCCKCCCCCCCCCCKCCK...',
  '...KSSKCCCCCCCCCCKSSK...',
  '....KKKKKKKKKKKKKKKK....',
  '....KCCCCCCCKCCCCCCCK...',
  '....KCCtCCCCKCCCCCCtK...',
  '....KCCCCCCCKCCCCCCCK...',
  '....KCCCCtCCKCCtCCCCK...',
  '....KCCCCCCCKCCCCCCCK...',
  '....KCCCCCtCKCtCCCCCK...',
  '....KCCCCCCCKCCCCCCCK...',
  '....KCCCCCCCKCCCCCCCK...',
  '....KCCCCCCCKCCCCCCCK...',
  '...KTTTTTTTTKKTTTTTTTTK.',
  '..KTTTTTTTTTKKKTTTTTTTTK',
  '..KTTTTTTTTTKKKTTTTTTTTK',
], MAP, W, H);

export const oyvindTipsySprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
