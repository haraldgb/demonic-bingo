import type { Sprite } from '../types';
import { grid, bobFrame } from '../charmap';

const W = 24;
const H = 40;

const MAP: Record<string, number> = {
  '.': 0,
  'K': 1,
  'S': 3,
  's': 4,
  'H': 7,
  'h': 8,
  'G': 14,
  'T': 14,
  't': 2,
  'X': 14,
  'W': 9,
  'F': 13,
  'A': 6,
  'R': 16,
};

// Blasted: body mug (3w×5h) on left, foot mugs both sides, X eyes, drool, stains.
const base = grid([
  '........................',
  '.......KKKKKKKK.........',
  '......KhHHHhhHHhK.......',
  '.....KHHhhHHHhhHHK......',
  '.....KhHHhHhhHhhHK......',
  '....KHHHSSSSSSSSHHK.....',
  '....KhHSSSSSSSSSSHK.....',
  '....KHSKKKKSSKKKKSHK....',
  '....KhSKGKSSSKGKSShK....',
  '....KHSKKKKKKKKKKSSHK...',
  '....KhSssSSSSssSSHK.....',
  '....KHSssSSssssssHK.....',
  '....KHHSSSKKSSsShhK.....',
  '....KhHSSSSsSSSHHhK.....',
  '....KHhHKSSSSKhHHHK.....',
  '.....KKhhKKKKhhKK.......',
  '......KTTRWRWRWTTTK.....',
  '.....KTTRTRWRWRTRTTK....',
  '....KTTRTTRWRWTRRTTTK...',
  '...KTTKTRTWRWWRTTKTTK...',
  '...KTTKTttWRWWtTRKTTK...',
  'FFFKTTKTRTWWWWTTRKTTK...',
  'AAAKTTKTRtWWWWtRTKTTK...',
  'AAAKTTKTRTWWWWTTRKTTK...',
  'AAAKTTKTttWWWWtTRKTTK...',
  'KKKKTTKTRTWWWWTTTKTTK...',
  '...KSSKTTTWWWWTTTKSSK...',
  '....KKKKKKKKKKKKKKKK....',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTtTTTTTKTTTTTTtK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTtTTTTKTTTTtTTK...',
  'FFF.KTTTTTTTKTTTTTTTKFFF',
  'AAA.KTTTTttTKttTTTTTKAAA',
  'AAA.KTTTTTTTKTTTTTTTKAAA',
  'AAA.KTTTTTTTKTTTTTTTKAAA',
  'KKK.KTTTTTTTKTTTTTTTKKKK',
  '...KXXXXXXXXKKXXXXXXXXK.',
  '..KXXXXXXXXKKKKXXXXXXXXK',
  '..KXXXXXXXXKKKKXXXXXXXXK',
], MAP, W, H);

export const haraldBlastedSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
