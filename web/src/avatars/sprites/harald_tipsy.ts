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
  'F': 13,  // foam
  'A': 6,   // ale
};

// Tipsy: 2-wide mug held at left side (cols 1-2), mild cheek shadow on face.
const base = grid([
  '........................',
  '.......KKKKKKKK.........',
  '......KhHHHhhHHhK.......',
  '.....KHHhhHHHhhHHK......',
  '.....KhHHhHhhHhhHK......',
  '....KHHHSSSSSSSSHHK.....',
  '....KhHSSSSSSSSSSHK.....',
  '....KHSGGKSSKGGSSHK.....',
  '....KhSGSGSSGSGSShK.....',
  '....KHSKGGKKGGKSSHK.....',
  '....KhSsSSSSSSssSHK.....',
  '....KHSssSSSSssSSHK.....',
  '....KHHSSSKKSSSShhK.....',
  '....KhHSSSSSSSSHHhK.....',
  '....KHhHKSSSSKhHHHK.....',
  '.....KKhhKKKKhhKK.......',
  '......KTTTWWWWTTTK......',
  '.....KTTTTWWWWTTTTK.....',
  '....KTTTTTWWWWTTTTTK....',
  '...KTTKTTTWWWWTTTKTTK...',
  '...KTTKTttWWWWtTTKTTK...',
  '...KTTKTTTWWWWTTTKTTK...',
  '.FFKTTKTttWWWWtTTKTTK...',
  '.AAKTTKTTTWWWWTTTKTTK...',
  '.AAKTTKTttWWWWtTTKTTK...',
  '.KKKTTKTTTWWWWTTTKTTK...',
  '...KSSKTTTWWWWTTTKSSK...',
  '....KKKKKKKKKKKKKKKK....',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTtTTTTTKTTTTTTtK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTtTTTTKTTTTtTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTttTKttTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '....KTTTTTTTKTTTTTTTK...',
  '...KXXXXXXXXKKXXXXXXXXK.',
  '..KXXXXXXXXKKKKXXXXXXXXK',
  '..KXXXXXXXXKKKKXXXXXXXXK',
], MAP, W, H);

export const haraldTipsySprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
