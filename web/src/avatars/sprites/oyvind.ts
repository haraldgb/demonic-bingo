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
  'b': 6,   // blonde mid
  'C': 15,  // cream sweater / chino
  'c': 6,   // warm shadow (reuse blonde mid as a warm mid-tone for sweater shadow)
  'W': 13,  // shirt white collar
  'T': 14,  // shoe dark
  't': 8,   // chino shadow (reuse dark brown for fold shadow)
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
