import type { Sprite } from '../types';
import { grid, bobFrame } from '../charmap';

const W = 24;
const H = 40;

const MAP: Record<string, number> = {
  '.': 0,   // transparent
  'K': 1,   // outline
  'G': 10,  // grey body (hoodie-grey-shadow — neutral)
  'g': 9,   // grey body lighter
  '?': 14,  // dark mark for '?' on chest
};

const base = grid([
  '........................',
  '........................',
  '.........KKKKKK.........',
  '........KGGGGGGK........',
  '.......KGGGGGGGGK.......',
  '.......KGgggggggK.......',
  '......KGgggggggggK......',
  '......KGggKggKgggK......',
  '......KGgggggggggK......',
  '......KGgggggggggK......',
  '......KGgggKKgggggK.....',
  '.......KGgggggggK.......',
  '........KKGGGGKK........',
  '.........KGGGGK.........',
  '........KKGGGGKK........',
  '.......KGGKKKKGGK.......',
  '......KGGGGGGGGGGK......',
  '.....KGGGGGGGGGGGGK.....',
  '.....KGGG?GGGGGGGGK.....',
  '.....KGGGG?GGGGGGGK.....',
  '.....KGGGG?GGGGGGGK.....',
  '.....KGGGGGGGGGGGGK.....',
  '.....KGGGG?GGGGGGGK.....',
  '.....KGGGGGGGGGGGGK.....',
  '.....KGGGGGGGGGGGGK.....',
  '.....KGGGGGGGGGGGGK.....',
  '.....KGGGGGGGGGGGGK.....',
  '.....KKKKKKKKKKKKKK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '.....KGGGGGGKGGGGGK.....',
  '....KKKKKKKKKKKKKKKK....',
  '...KKKKKKKKKKKKKKKKKK...',
  '...KKKKKKKKKKKKKKKKKK...',
], MAP, W, H);

export const neutralSprite: Sprite = {
  w: W,
  h: H,
  frames: [base, bobFrame(base, W, H)],
};
