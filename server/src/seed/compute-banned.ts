import type { MergedTask } from './fetch-tasks.js';
import manual from './banned-tasks-manual.json' with { type: 'json' };

const REACH_LEVEL = /^Reach level (\d+) in (.+)$/i;
const EARN_XP     = /^Earn ([\d,]+) (?:total )?(?:Experience|XP)(?: in (.+))?$/i;
const N_TIMES     = /^(.*?) ([\d,]+) times?$/i;

const num = (s: string) => Number(s.replace(/,/g, ''));

export function computeBannedIds(tasks: MergedTask[]): Set<number> {
  const banned = new Set<number>();
  const extraIds: number[] = manual.extraTaskIds;

  for (const t of tasks) {
    if (extraIds.includes(t.id)) banned.add(t.id);
    for (const sub of manual.nameSubstrings) {
      if (t.name.toLowerCase().includes(sub.toLowerCase())) banned.add(t.id);
    }
  }

  type Row = { task: MergedTask; n: number };
  const groups = new Map<string, Row[]>();
  const push = (k: string, r: Row) => { const a = groups.get(k) ?? []; a.push(r); groups.set(k, a); };

  for (const t of tasks) {
    let m = REACH_LEVEL.exec(t.name);
    if (m) { push(`${t.tier}|REACH_LEVEL|${m[2]!.toLowerCase()}`, { task: t, n: num(m[1]!) }); continue; }
    m = EARN_XP.exec(t.name);
    if (m) { push(`${t.tier}|EARN_XP|${(m[2] ?? '').toLowerCase()}`, { task: t, n: num(m[1]!) }); continue; }
    m = N_TIMES.exec(t.name);
    if (m) { push(`${t.tier}|N_TIMES|${m[1]!.toLowerCase()}`, { task: t, n: num(m[2]!) }); continue; }
  }

  for (const rows of groups.values()) {
    if (rows.length < 2) continue;
    rows.sort((a, b) => a.n - b.n);
    for (let i = 1; i < rows.length; i++) banned.add(rows[i]!.task.id);
  }

  return banned;
}
