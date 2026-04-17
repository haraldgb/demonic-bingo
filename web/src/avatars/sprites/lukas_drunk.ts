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
  'F': 13,  // foam
  'A': 6,   // ale
  'R': 16,  // wine-red stain (unique to drunk state)
};

// Drunk: heavy cheek shadow, half-lidded eyes, 2-col mug held against left arm,
// 4 wine-red stains on hoodie at cols 9, 11, 13, 15 spread across the body.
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
  '........KKSSSsKK........',
  '.........KSSSSK.........',
  '........KHKSSKHK........',
  '.......KHHHSSHHHK.......',
  '......KHHHHHHHHHHK......',
  '.....KHHHHHHHHHHHHK.....',
  '....KHHHHHHHHHHHHHHK....',
  '...KHHKHHhhHHhhHHKHHK...',
  '...KHHKHRHHHHRHHHKHHK...',
  'FFFKHHKHHhhHRhhHHKHHKFFF',
  'AAAKHHKHHHHHHHHHHKHHKAAA',
  'AAAKHHKHHhRHHhhHHKHHKAAA',
  'AAAKHHKHHHHHHRHHHKHHKAAA',
  'KKKKHHKHHhhHHhhHHKHHKKKK',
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

export const lukasDrunkSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
