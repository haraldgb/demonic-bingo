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
  'F': 13,
  'A': 6,
};

const base = grid([
  '........................',
  '........................',
  '........KKKKKKKK........',
  '.......KBBBBBBBBK.......',
  '......KBBBBbbBBBBK......',
  '......KBBBbKKbBBBK......',
  '......KBBbSSSSbBBK......',
  '......KBSSsssSSSSK......',
  '......KSsKSSSSKsSK......',
  '......KSssSSSSssSK......',
  '......KSssSSssssSK......',
  '.......KSSKKKSSSK.......',
  '........KKSSSSKs........',
  '.........KSSSSK.........',
  '........KHKSSKHK........',
  '.......KHHHSSHHHK.......',
  '......KHHHHHHHHHHK......',
  '.....KHHHHHHHHHHHHK.....',
  '....KHHHHHHHHHHHHHHK....',
  '...KHHKHHhhHHhhHHKHHK...',
  '...KHHKHHHHhhHHHHKHHK...',
  '...KHHKHHhhhhhhHHKHHK...',
  '...KHHKHHHHhhHHHHKHHK...',
  '...KHHKHHhhHHhhhHKHHK...',
  '...KHHKHHHHHHhhHHKHHKFF.',
  '...KHHKHHhhHHhhHHKHHKAAK',
  '...KSSKHHHHHHHHHHKSSKAAK',
  '....KKKKKKKKKKKKKKKKKKK.',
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

export const lukasDrunkSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
