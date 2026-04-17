import type { Sprite } from '../types';
import { grid } from '../charmap';

const W = 24;
const H = 40;

const MAP: Record<string, number> = {
  '.': 0,
  'K': 1,   // outline
  'Z': 13,  // Z letters (white — visible on dark/red/green backgrounds)
  'S': 3,   // skin
  's': 4,
  'H': 7,   // hair mid
  'h': 8,   // hair dark
  'T': 14,  // dark shirt / trouser
  't': 2,   // shirt shadow
  'F': 13,  // foam
  'A': 6,   // ale
};

// Frame 0: Harald horizontal, Z's lower/closer to head, 5 mugs at the feet.
const base = grid([
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '....ZZZ.................',
  '.....Z..................',
  '....Z...................',
  '....ZZZ..ZZ.............',
  '..........Z.............',
  '.........Z..............',
  '.........ZZ.............',
  '........................',
  '...........KKKKKKK......',
  '..........KhHHhhHHK.....',
  '.........KHHhhHhhHhK....',
  '........KhHhHhHhHHhhK...',
  '.......KhHHhhHhHhHHhK...',
  '......KhSSSSSSSSSHhHhK..',
  '.....KSSKSSKSSSSSSHHhK..',
  '....KSSSSSSSSSSSSSSHhK..',
  '...KKKSSSSKKKKSSSSSHHK..',
  '..KTTTTTTTTTTTTTSSSHK...',
  '.KTtttTTTTtttTTTTtttTK..',
  '.KTTTTTTTTTTTTTTTTTTTK..',
  '.KTTtttTTTTTtttTTtttTK..',
  '.KTTTTTTTTTTTTTTTTTTTK..',
  '.KKKKKKKKKKKKKKKKKKKKK..',
  '........................',
  '........................',
  '........................',
  'FFF..FFF..FFF..FFF..FFF.',
  'AAA..AAA..AAA..AAA..AAA.',
  'AAA..AAA..AAA..AAA..AAA.',
  'AAA..AAA..AAA..AAA..AAA.',
  'KKK..KKK..KKK..KKK..KKK.',
  '........................',
], MAP, W, H);

// Frame 1: Z's drifted up; body shifted down 1 row (breathing bob). Mugs stay fixed.
const bob = grid([
  '........................',
  '........................',
  '........................',
  '....ZZZ.................',
  '.....Z..................',
  '....Z...................',
  '....ZZZ.................',
  '........................',
  '.........ZZ.............',
  '..........Z.............',
  '.........Z..............',
  '.........ZZ.............',
  '........................',
  '........................',
  '........................',
  '........................',
  '........................',
  '...........KKKKKKK......',
  '..........KhHHhhHHK.....',
  '.........KHHhhHhhHhK....',
  '........KhHhHhHhHHhhK...',
  '.......KhHHhhHhHhHHhK...',
  '......KhSSSSSSSSSHhHhK..',
  '.....KSSKSSKSSSSSSHHhK..',
  '....KSSSSSSSSSSSSSSHhK..',
  '...KKKSSSSKKKKSSSSSHHK..',
  '..KTTTTTTTTTTTTTSSSHK...',
  '.KTtttTTTTtttTTTTtttTK..',
  '.KTTTTTTTTTTTTTTTTTTTK..',
  '.KTTtttTTTTTtttTTtttTK..',
  '.KTTTTTTTTTTTTTTTTTTTK..',
  '.KKKKKKKKKKKKKKKKKKKKK..',
  '........................',
  '........................',
  'FFF..FFF..FFF..FFF..FFF.',
  'AAA..AAA..AAA..AAA..AAA.',
  'AAA..AAA..AAA..AAA..AAA.',
  'AAA..AAA..AAA..AAA..AAA.',
  'KKK..KKK..KKK..KKK..KKK.',
  '........................',
], MAP, W, H);

export const haraldSleepingSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bob],
};
