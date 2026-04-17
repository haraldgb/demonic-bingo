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
  'A': 6,   // ale (amber)
};

// Tipsy: subtle cheek blush on rows 9–10, small mug held at left side
// (foam + 1-col ale body directly adjacent to left-arm outer outline at col 3).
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
  '...KHHKHHHHHHHHHHKHHK...',
  '...KHHKHHhhHHhhHHKHHK...',
  '..FKHHKHHHHHHHHHHKHHK...',
  '..AKHHKHHhhHHhhHHKHHK...',
  '..AKHHKHHHHHHHHHHKHHK...',
  '..KKHHKHHhhHHhhHHKHHK...',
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
