import type { Sprite } from '../types';
import { grid, bobFrame } from '../charmap';

const W = 24;
const H = 40;

const MAP: Record<string, number> = {
  '.': 0,
  'K': 1,
  'S': 3,
  's': 4,
  'H': 8,   // dark brown hair
  'h': 2,   // darker shadow (deep brown)
  'W': 13,  // shirt white
  'w': 9,   // shirt shadow (light grey)
  'T': 14,  // slacks / shoe dark
  'B': 14,  // button placket dark
};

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
  '.......KSSSSSSSSSK......',
  '........KSSKKSSSK.......',
  '........KKSSSSSKK.......',
  '.........KSSSSSK........',
  '........KKKSSSKKK.......',
  '.......KWWWSSWWWK.......',
  '......KWWWWBBWWWWK......',
  '......KWWWWBBWWWWK......',
  '......KWwWWBBWWWwK......',
  '......KWWWWBBWWWWK......',
  '......KWwWWBBWWWwK......',
  '......KWWWWBBWWWWK......',
  '......KWwWWBBWWWwK......',
  '......KWWWWBBWWWWK......',
  '......KWwWWBBWWWwK......',
  '......KWWWWBBWWWWK......',
  '......KKKKKKKKKKKK......',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '......KTTTTTTKTTTTK.....',
  '.....KKTTTTTTKTTTTKK....',
  '....KTTTTTTTTKKTTTTTTK..',
  '....KTTTTTTTTTKTTTTTTK..',
], MAP, W, H);

export const fredrikSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
