import type { Sprite } from '../types';
import { grid, bobFrame } from '../charmap';

const W = 24;
const H = 40;

const MAP: Record<string, number> = {
  '.': 0,
  'K': 1,
  'S': 3,
  's': 4,
  'H': 8,
  'h': 2,
  'W': 13,
  'w': 9,
  'T': 14,
  'B': 14,
  'F': 13,
  'A': 6,
  'R': 16,
};

// Drunk: dual mugs (cols 0-2 and 21-23), wine-red stains across the white shirt, heavier cheek shadows.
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
  '.......KSssSSSssSK......',
  '........KSSKKSSSK.......',
  '........KKSSSSSKK.......',
  '.........KSSSSSK........',
  '........KKKSSSKKK.......',
  '.......KWWWSSWWWK.......',
  '......KWWWWBBWWWWK......',
  '.....KWWWWWBBWWWWWK.....',
  '....KWWWWWWBBWWWWWWK....',
  '...KWWKWWWWBBWWWWKWWK...',
  '...KWWKWRWWBBWWRWKWWK...',
  'FFFKWWKWWWWBBWWWWKWWKFFF',
  'AAAKWWKWwWRBBRWwWKWWKAAA',
  'AAAKWWKWWWWBBWWWWKWWKAAA',
  'AAAKWWKWwRWBBWRwWKWWKAAA',
  'KKKKWWKWWWWBBWWWWKWWKKKK',
  '...KSSKWWWWBBWWWWKSSK...',
  '....KKKKKKKKKKKKKKKK....',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '...KTTTTTTTTKKTTTTTTTTK.',
  '..KTTTTTTTTTKKKTTTTTTTTK',
  '..KTTTTTTTTTKKKTTTTTTTTK',
], MAP, W, H);

export const fredrikDrunkSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
