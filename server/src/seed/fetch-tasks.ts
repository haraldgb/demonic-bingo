import { z } from 'zod';

const REPO =
  'https://raw.githubusercontent.com/osrs-reldo/task-json-store/main/tasks/LEAGUE_6.min.json';
const WIKI =
  'https://oldschool.runescape.wiki/api.php?action=parse&page=Demonic_Pacts_League/Tasks&prop=wikitext&format=json';

// task-json-store/tasks/LEAGUE_6.min.json — the authoritative task catalog.
// Each entry: { dbRowId, sortId, completionPercent?, skills?, wikiNotes?, location? }
// sortId (0..1591) is also the bit position across the 50 LEAGUE_TASK varps
// (see TASK_VARPS in plugin), and matches the wiki's `id=` parameter.
// dbRowId is the OSRS cache DB table row — only useful at runtime from RuneLite.
const RawTask = z.object({
  dbRowId: z.number(),
  sortId: z.number(),
  completionPercent: z.number().optional(),
  skills: z
    .array(z.object({ skill: z.string(), level: z.number() }))
    .optional(),
  wikiNotes: z.string().optional(),
  location: z
    .object({ x: z.number(), y: z.number(), plane: z.number() })
    .optional(),
});

const VALID_TIERS = new Set(['EASY', 'MEDIUM', 'HARD', 'ELITE', 'MASTER']);

export interface MergedTask {
  /** sortId — also the wiki id and the completion-bit position across TASK_VARPS. */
  id: number;
  name: string;
  description: string;
  tier: 'EASY' | 'MEDIUM' | 'HARD' | 'ELITE' | 'MASTER';
  area: string;       // uppercased, e.g. GENERAL | VARLAMORE | MORYTANIA
  skill: string | null;
}

function splitTemplateParts(s: string): string[] {
  const parts: string[] = [];
  let depth = 0, linkDepth = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!, c2 = s[i + 1];
    if (c === '{' && c2 === '{')      { depth++;     i++; }
    else if (c === '}' && c2 === '}') { depth--;     i++; }
    else if (c === '[' && c2 === '[') { linkDepth++; i++; }
    else if (c === ']' && c2 === ']') { linkDepth--; i++; }
    else if (c === '|' && depth === 0 && linkDepth === 0) {
      parts.push(s.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(s.slice(start));
  return parts;
}

function extractNamed(parts: string[], fromIndex: number): Record<string, string> {
  const named: Record<string, string> = {};
  for (let i = fromIndex; i < parts.length; i++) {
    const part = parts[i]!;
    const eq = part.indexOf('=');
    if (eq > 0) named[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
  }
  return named;
}

function extractSkill(sParam: string): string | null {
  if (!sParam) return null;
  const m = /\{\{SCP\|([^|}\s]+)/.exec(sParam);
  return m?.[1]?.toUpperCase() ?? null;
}

function stripWikitext(s: string): string {
  s = s.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2');
  s = s.replace(/\[\[([^\]]+)\]\]/g, '$1');
  s = s.replace(/\{\{[^}]*\}\}/g, '');
  return s.trim();
}

interface WikiRow {
  id: number; name: string; description: string;
  tier: string; region: string; skill: string | null;
}

function parseWikitext(wikitext: string): WikiRow[] {
  const results: WikiRow[] = [];
  const marker = '{{DPLTaskRow|';
  let pos = 0;

  while (pos < wikitext.length) {
    const start = wikitext.indexOf(marker, pos);
    if (start === -1) break;

    let depth = 1, i = start + 2;
    while (i < wikitext.length && depth > 0) {
      if (wikitext[i] === '{' && wikitext[i + 1] === '{')      { depth++; i += 2; }
      else if (wikitext[i] === '}' && wikitext[i + 1] === '}') { depth--; if (depth > 0) i += 2; else break; }
      else i++;
    }

    const inner = wikitext.slice(start + marker.length, i);
    pos = i + 2;
    if (!inner) continue;

    const parts = splitTemplateParts(inner);
    const name = parts[0]?.trim() ?? '';
    const rawDesc = parts[1]?.trim() ?? '';
    const named = extractNamed(parts, 2);

    const idStr = named['id'];
    if (!idStr) continue;
    const id = parseInt(idStr, 10);
    if (isNaN(id)) continue;

    results.push({
      id,
      name: stripWikitext(name),
      description: stripWikitext(rawDesc),
      tier: named['tier'] ?? '',
      region: named['region'] ?? '',
      skill: extractSkill(named['s'] ?? ''),
    });
  }

  return results;
}

export async function fetchMergedTasks(): Promise<MergedTask[]> {
  const [rawRes, wikiRes] = await Promise.all([fetch(REPO), fetch(WIKI)]);
  if (!rawRes.ok)  throw new Error(`task-json-store ${rawRes.status}`);
  if (!wikiRes.ok) throw new Error(`wiki ${wikiRes.status}`);

  const rawParsed: z.infer<typeof RawTask>[] = z.array(RawTask).parse(await rawRes.json());
  const rawBySortId = new Map<number, z.infer<typeof RawTask>>(rawParsed.map(r => [r.sortId, r]));

  const wikiJson = (await wikiRes.json()) as { parse: { wikitext: { '*': string } } };
  const wikiRows = parseWikitext(wikiJson.parse.wikitext['*']);

  const tasks: MergedTask[] = [];
  for (const row of wikiRows) {
    const tierUpper = row.tier.toUpperCase();
    if (!VALID_TIERS.has(tierUpper)) continue;

    // Skill can come from the wiki's s= param (SCP template) or, as a fallback,
    // from task-json-store's skills[0].skill joined by sortId↔wiki id.
    const fromRaw = rawBySortId.get(row.id);
    const skill = row.skill ?? fromRaw?.skills?.[0]?.skill?.toUpperCase() ?? null;

    tasks.push({
      id: row.id,
      name: row.name || `Task ${row.id}`,
      description: row.description,
      tier: tierUpper as MergedTask['tier'],
      area: row.region.toUpperCase() || 'GLOBAL',
      skill,
    });
  }

  return tasks;
}
