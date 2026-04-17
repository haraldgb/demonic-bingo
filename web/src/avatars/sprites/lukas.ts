import type { Sprite } from '../types';
import { grid, bobFrame } from '../charmap';

const W = 24;
const H = 40;

const MAP: Record<string, number> = {
  '.': 0,   // transparent
  'K': 1,   // outline black
  'S': 3,   // skin light
  's': 4,   // skin shadow
  'B': 5,   // blonde light
  'b': 6,   // blonde mid
  'H': 9,   // hoodie grey light
  'h': 10,  // hoodie grey shadow
  'D': 11,  // denim blue
  'd': 12,  // denim dark
  'X': 14,  // shoe black
  'W': 13,  // shoe white sole
};

const base = grid([
  '........................',
  '........................',
  '........KKKKKKKK........',
  '.......KBBBBBBBBK.......',
  '......KBBBBbbBBBBK......',
  '......KBBBbKKbBBBK......',
  '......KBBbSSSSbBBK......',
  '......KBSSSSSSSSSK......',
  '......KSSKSSSSKSSK......',
  '......KSSSSSSSSSSK......',
  '......KSssSSSSssSK......',
  '.......KSSSKKSSSK.......',
  '........KKSSSSKK........',
  '.........KSSSSK.........',
  '........KHKSSKHK........',
  '.......KHHHSSHHHK.......',
  '......KHHHHHHHHHHK......',
  '.....KHHHHHHHHHHHHK.....',
  '....KHHHHHHHHHHHHHHK....',
  '...KHHKHHhhHHhhHHKHHK...',
  '...KHHKHHHHHHHHHHKHHK...',
  '...KHHKHHhhHHhhHHKHHK...',
  '...KHHKHHHHHHHHHHKHHK...',
  '...KHHKHHhhHHhhHHKHHK...',
  '...KHHKHHHHHHHHHHKHHK...',
  '...KHHKHHhhHHhhHHKHHK...',
  '...KSSKHHHHHHHHHHKSSK...',
  '....KKKKKKKKKKKKKKKK....',
  '....KDDDDDDDKDDDDDDDK...',
  '....KDddDDDDKDDDDddDK...',
  '....KDDDDDDDKDDDDDDDK...',
  '....KDDdDDDDKDDDDdDDK...',
  '....KDDDDDDDKDDDDDDDK...',
  '....KDDDDddDKddDDDDDK...',
  '....KDDDDDDDKDDDDDDDK...',
  '....KDDDDDDDKDDDDDDDK...',
  '....KDDDDDDDKDDDDDDDK...',
  '...KXXXXXXXXKKXXXXXXXXK.',
  '..KXXXXXXXXKKKKXXXXXXXXK',
  '..KWWWWWWWWKKKKWWWWWWWWK',
], MAP, W, H);

export const lukasSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
