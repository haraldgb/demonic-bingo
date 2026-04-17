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
  'R': 16,
};

// Blasted: body mug left, foot mugs both sides, X eyes, drool, stains.
const base = grid([
  '........................',
  '........................',
  '........KKKKKKK.........',
  '.......KBBBBBBBK........',
  '......KBBBBBBBBbK.......',
  '......KBBBBBBBbbK.......',
  '......KBBBbbbbSBK.......',
  '......KBSSSSSSSSK.......',
  '......KSKKSSSSKKK.......',
  '......KSKSSSSSSKK.......',
  '......KSssSSSsssK.......',
  '......KSSSKKSSsSK.......',
  '.......KKSSsSSSK........',
  '........KSsSSSK.........',
  '.......KWKSSSKWK........',
  '......KCCWWWWCCK........',
  '.....KCCCWWWWCCCK.......',
  '....KCCCCWWWWCCCCK......',
  '....KCRCCCCCRCCCCRCK....',
  '...KCCKCRCCCCCCRCKCCK...',
  '...KCCKCCCRCCCCCCKCCK...',
  'FFFKCCKCRCCCRCCCRKCCK...',
  'AAAKCCKCcCCCCCCcKKCCK...',
  'AAAKCCKCRCCCCRCRCKCCK...',
  'AAAKCCKCcRCCCCCcCKCCK...',
  'KKKKCCKCCCCCCCCCCKCCK...',
  '...KSSKCCCCCCCCCCKSSK...',
  '....KKKKKKKKKKKKKKKK....',
  '....KCCCCCCCKCCCCCCCK...',
  '....KCCtCCCCKCCCCCCtK...',
  '....KCCCCCCCKCCCCCCCK...',
  '....KCCCCtCCKCCtCCCCK...',
  'FFF.KCCCCCCCKCCCCCCCKFFF',
  'AAA.KCCCCCtCKCtCCCCCKAAA',
  'AAA.KCCCCCCCKCCCCCCCKAAA',
  'AAA.KCCCCCCCKCCCCCCCKAAA',
  'KKK.KCCCCCCCKCCCCCCCKKKK',
  '...KTTTTTTTTKKTTTTTTTTK.',
  '..KTTTTTTTTTKKKTTTTTTTTK',
  '..KTTTTTTTTTKKKTTTTTTTTK',
], MAP, W, H);

export const oyvindBlastedSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
