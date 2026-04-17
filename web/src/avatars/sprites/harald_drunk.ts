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
  'R': 16,  // wine-red stain
};

// Drunk: 3-wide mugs on both sides, wine-red stains across shirt, heavier cheek shadows.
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
  '....KhSssSSSSssSSHK.....',
  '....KHSssSSSSssSSHK.....',
  '....KHHSSSKKSSSShhK.....',
  '....KhHSSSSSSSSHHhK.....',
  '....KHhHKSSSSKhHHHK.....',
  '.....KKhhKKKKhhKK.......',
  '......KTTTWWWWTTTK......',
  '.....KTTTTWWWWTTTTK.....',
  '....KTTTTTWWWWTTTTTK....',
  '...KTTKTTTWWWWTTTKTTK...',
  '...KTTKTRtWWWWtRTKTTK...',
  'FFFKTTKTTTWWWWTTTKTTKFFF',
  'AAAKTTKTttWWWWtTTKTTKAAA',
  'AAAKTTKTTRWWWWRTTKTTKAAA',
  'AAAKTTKTttWWWWtTTKTTKAAA',
  'KKKKTTKTTTWWWWTTTKTTKKKK',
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

export const haraldDrunkSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
