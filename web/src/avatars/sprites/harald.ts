import type { Sprite } from '../types';
import { grid, bobFrame } from '../charmap';

const W = 24;
const H = 40;

const MAP: Record<string, number> = {
  '.': 0,
  'K': 1,   // outline
  'S': 3,   // skin
  's': 4,   // skin shadow
  'H': 7,   // brown hair mid
  'h': 8,   // brown hair dark (shadow / curls)
  'G': 14,  // glasses frame (dark)
  'T': 14,  // dark shirt / trouser
  't': 2,   // dark shirt shadow (deep brown)
  'X': 14,  // shoe dark
  'W': 9,   // tee grey under shirt
};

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
  '....KhSSSSSSSSSShHK.....',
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
  '...KTTKTttWWWWtTTKTTK...',
  '...KTTKTTTWWWWTTTKTTK...',
  '...KTTKTttWWWWtTTKTTK...',
  '...KTTKTTTWWWWTTTKTTK...',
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

export const haraldSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
