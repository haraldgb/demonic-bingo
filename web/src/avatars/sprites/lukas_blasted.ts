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

// Blasted: X eyes (K block), open mouth + drool, heavy stains on shirt, dropped mug (handle visible on left).
const base = grid([
  '........................',
  '........................',
  '........KKKKKKKK........',
  '.......KBBBBBBBBK.......',
  '......KBBBBbbBBBBK......',
  '......KBBBbKKbBBBK......',
  '......KBBbSSSSbBBK......',
  '......KBSKsssSSKSK......',
  '......KSKKSSSSKKSK......',
  '......KSsKSSSSKsSK......',
  '......KSssSSSSssSK......',
  '.......KSSKKKSSSK.......',
  '........KKSSsSKK........',
  '.........KSsSSK.........',
  '........KHKSSKHK........',
  '.......KHHHSSHHHK.......',
  '......KHHHHHHHHHHK......',
  '.....KHHHHHHHHHHHHK.....',
  '....KHHHHHHHHHHHHHHK....',
  '...KHHKHHhhhhhhHHKHHK...',
  '...KHHKHhhhhhhhHHKHHK...',
  'FFFKHHKHHhhhhhhhHKHHK...',
  'AAAKHHKHhhhhHhhhHKHHK...',
  'AAAKHHKHHhhhhhhHhHKHHK..',
  'AAAKHHKHHHHhhhHhHHKHHK..',
  'KKKKHHKHHhhHHhHHHKHHK...',
  '..KSSKHHHHHHHHHHKSSK....',
  '....KKKKKKKKKKKKKKKK....',
  '....KDDDDDDDKDDDDDDDK...',
  '....KDddDDDDKDDDDddDK...',
  '....KDDDDDDDKDDDDDDDK...',
  '....KDDdDDDDKDDDDdDDK...',
  '....KDDDDDDDKDDDDDDDK...',
  '....KDDDDddDKddDDDDDK...',
  'FFF.KDDDDDDDKDDDDDDDKFFF',
  'AAA.KDDDDDDDKDDDDDDDKAAA',
  'KKK.KDDDDDDDKDDDDDDDKKKK',
  '..KXXXXXXXKKKKXXXXXXXXK.',
  '.KXXXXXXXXKKKKKXXXXXXXXK',
  '.KWWWWWWWWKKKKKWWWWWWWWK',
], MAP, W, H);

export const lukasBlastedSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
