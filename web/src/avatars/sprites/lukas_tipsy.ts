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
  'H': 9,
  'h': 10,
  'D': 11,
  'd': 12,
  'X': 14,
  'W': 13,
  'F': 13,  // foam (white)
  'A': 6,   // ale (blonde mid — amber)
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
  '......KSsSSSSSSsSK......',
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
  '...KHHKHHHHHHHHHHKHHKFF.',
  '...KHHKHHhhHHhhHHKHHKAAK',
  '...KHHKHHHHHHHHHHKHHKAAK',
  '...KHHKHHhhHHhhHHKHHKKKK',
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

export const lukasTipsySprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
