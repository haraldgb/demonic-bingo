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

// Blasted: body mug + foot mugs, X eyes, heavy stains, drool.
const base = grid([
  '........................',
  '........................',
  '.........KKKKKKK........',
  '........KhHHHHHHK.......',
  '.......KHHHhhhHHHK......',
  '.......KHhhhhhhHHK......',
  '.......KHSSSSSSSHK......',
  '.......KSKKSSSKKSK......',
  '.......KSKSSSSSKSK......',
  '.......KSssSSSssSK......',
  '.......KSssSSssssK......',
  '........KSSKKSSSK.......',
  '........KKSSSsSKK.......',
  '.........KSsSSSK........',
  '........KKKSSSKKK.......',
  '.......KWWRSSWWWK.......',
  '......KWWWWBBWWRWK......',
  '.....KWRWWWBBWWWWWK.....',
  '....KWWWWWWBBWWWRWWK....',
  '...KWWKWWWWBBWRWWKWWK...',
  '...KWWKWRWWBBWWRWKWWK...',
  'FFFKWWKWwWWBBWWwWKWWK...',
  'AAAKWWKWWRWBBWRWWKWWK...',
  'AAAKWWKWwWWBBWWwWKWWK...',
  'AAAKWWKWWWRBBRWWWKWWK...',
  'KKKKWWKWwWWBBWWwWKWWK...',
  '...KSSKWWWWBBWWWWKSSK...',
  '....KKKKKKKKKKKKKKKK....',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  'FFF.KTTTTTTTKTTTTTTTKFFF',
  'AAA.KTTTTTTTKTTTTTTTKAAA',
  'KKK.KTTTTTTTKTTTTTTTKKKK',
  '...KTTTTTTTTKKTTTTTTTTK.',
  '..KTTTTTTTTTKKKTTTTTTTTK',
  '..KTTTTTTTTTKKKTTTTTTTTK',
], MAP, W, H);

export const fredrikBlastedSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
