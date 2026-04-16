import { z } from 'zod';

const REPO =
  'https://raw.githubusercontent.com/osrs-reldo/task-json-store/main/tasks/LEAGUE_6.min.json';
const WIKI =
  'https://oldschool.runescape.wiki/api.php?action=parse&page=Demonic_Pacts_League/Tasks&prop=wikitext&format=json';

// Actual LEAGUE_6.min.json shape — only completionPercent/skills/wikiNotes/location.
// No name/tier/area/varbit. dbRowId does NOT join with wiki id= (different ID spaces).
// Raw JSON is not used for MergedTask — wiki is the authoritative source.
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
  id: number;
  name: string;
  description: string;
  tier: 'EASY' | 'MEDIUM' | 'HARD' | 'ELITE' | 'MASTER';
  area: string; // uppercased: GENERAL | VARLAMORE | KARAMJA | ...
  /** Always null — neither source provides varbit IDs for LEAGUE_6. */
  varbitId: number | null;
  skill: string | null; // first skill from wiki s={{SCP|SkillName|...}}
}

/**
 * Split a MediaWiki template's inner content on `|` while respecting:
 * - nested {{ }} template brackets
 * - [[ ]] wiki link brackets (which may contain | as display text separator)
 */
function splitTemplateParts(s: string): string[] {
  const parts: string[] = [];
  let depth = 0; // tracks {{ }} nesting
  let linkDepth = 0; // tracks [[ ]] nesting
  let start = 0;

  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    const c2 = s[i + 1];

    if (c === '{' && c2 === '{') {
      depth++;
      i++;
    } else if (c === '}' && c2 === '}') {
      depth--;
      i++;
    } else if (c === '[' && c2 === '[') {
      linkDepth++;
      i++;
    } else if (c === ']' && c2 === ']') {
      linkDepth--;
      i++;
    } else if (c === '|' && depth === 0 && linkDepth === 0) {
      parts.push(s.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(s.slice(start));
  return parts;
}

/**
 * Extract named params from template parts starting at index `fromIndex`.
 * Returns a Record<string, string> of key=value pairs.
 */
function extractNamed(parts: string[], fromIndex: number): Record<string, string> {
  const named: Record<string, string> = {};
  for (let i = fromIndex; i < parts.length; i++) {
    const part = parts[i]!;
    const eq = part.indexOf('=');
    if (eq > 0) {
      const key = part.slice(0, eq).trim();
      const val = part.slice(eq + 1).trim();
      named[key] = val;
    }
  }
  return named;
}

/**
 * Extract first skill name from wiki `s=` parameter value.
 * E.g. "{{SCP|Firemaking|15|link=yes}}" → "FIREMAKING"
 *      "{{SCP|Magic|9|link=yes}}, {{SCP|Ranged|40|link=yes}}" → "MAGIC"
 *      "" or "|" → null
 */
function extractSkill(sParam: string): string | null {
  if (!sParam) return null;
  const m = /\{\{SCP\|([^|}\s]+)/.exec(sParam);
  if (!m || !m[1]) return null;
  return m[1].toUpperCase();
}

/**
 * Strip wikitext markup from description text.
 * Converts [[Target|Display]] → Display, [[Target]] → Target,
 * removes remaining {{ }} template references.
 */
function stripWikitext(s: string): string {
  // [[Target|Display]] → Display
  s = s.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2');
  // [[Target]] → Target
  s = s.replace(/\[\[([^\]]+)\]\]/g, '$1');
  // {{Template|...}} → ''
  s = s.replace(/\{\{[^}]*\}\}/g, '');
  return s.trim();
}

/** Parse all {{DPLTaskRow|...}} entries from wikitext into a list. */
function parseWikitext(wikitext: string): Array<{
  id: number;
  name: string;
  description: string;
  tier: string;
  region: string;
  skill: string | null;
}> {
  const results: ReturnType<typeof parseWikitext> = [];

  // Find each {{DPLTaskRow| opening and extract until matching closing }}
  // Using index-based scan to handle nested {{ }} (e.g. {{SCP|...}}) correctly.
  const marker = '{{DPLTaskRow|';
  let pos = 0;

  while (pos < wikitext.length) {
    const start = wikitext.indexOf(marker, pos);
    if (start === -1) break;

    // Scan forward counting braces to find the matching }}
    let depth = 1;
    let i = start + 2; // past the first {{
    while (i < wikitext.length && depth > 0) {
      if (wikitext[i] === '{' && wikitext[i + 1] === '{') {
        depth++;
        i += 2;
      } else if (wikitext[i] === '}' && wikitext[i + 1] === '}') {
        depth--;
        if (depth > 0) i += 2; // only advance past inner }}
        else break; // found the closing }} of the outer template
      } else {
        i++;
      }
    }

    const inner = wikitext.slice(start + marker.length, i);
    pos = i + 2; // continue after the closing }}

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
  if (!rawRes.ok) throw new Error(`task-json-store ${rawRes.status}`);
  if (!wikiRes.ok) throw new Error(`wiki ${wikiRes.status}`);

  // Parse raw — validated but not merged (no shared key with wiki)
  const rawJson: unknown = await rawRes.json();
  z.array(RawTask).parse(rawJson); // validates shape; data not used for merge

  // Extract wikitext
  const wikiJson = (await wikiRes.json()) as {
    parse: { wikitext: { '*': string } };
  };
  const wikitext = wikiJson.parse.wikitext['*'];
  const wikiRows = parseWikitext(wikitext);

  const tasks: MergedTask[] = [];

  for (const row of wikiRows) {
    const tierUpper = row.tier.toUpperCase();
    if (!VALID_TIERS.has(tierUpper)) continue;

    tasks.push({
      id: row.id,
      name: row.name || `Task ${row.id}`,
      description: row.description,
      tier: tierUpper as MergedTask['tier'],
      area: row.region.toUpperCase() || 'GLOBAL',
      varbitId: null,
      skill: row.skill,
    });
  }

  return tasks;
}
