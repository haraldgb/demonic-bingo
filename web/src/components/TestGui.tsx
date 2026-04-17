import { useMemo, useState } from 'react';
import type { GameState, ProfileId, Team, Tier, PoolState, DrunkStateOverride } from '../types';
import { api } from '../api/client';
import { AVATAR_SLUGS, type AvatarSlug } from '../avatars';

const DRUNK_STATES = ['sober', 'tipsy', 'drunk', 'blasted', 'sleeping'] as const;

type StateFilter = 'INACTIVE' | 'ACTIVE' | 'COMPLETED' | 'SKIPPED' | 'SCORED' | 'BANNED';
const STATE_FILTERS: StateFilter[] = ['INACTIVE', 'ACTIVE', 'COMPLETED', 'SKIPPED', 'SCORED', 'BANNED'];
const DEFAULT_STATE: Record<StateFilter, boolean> = {
  INACTIVE: false, ACTIVE: true, COMPLETED: true, SKIPPED: true, SCORED: true, BANNED: false,
};

type AreaFilter = 'GENERAL' | 'KARAMJA' | 'VARLAMORE';
const AREA_FILTERS: AreaFilter[] = ['GENERAL', 'KARAMJA', 'VARLAMORE'];
const DEFAULT_AREAS: Record<AreaFilter, boolean> = { GENERAL: true, KARAMJA: true, VARLAMORE: true };

function withConfirm(msg: string, fn: () => void | Promise<unknown>) {
  return () => { if (confirm(msg)) void fn(); };
}

export function TestGui({ state, onClose }: { state: GameState; onClose: () => void }) {
  const [profileId, setProfileId] = useState<ProfileId>('P1');
  const [q, setQ] = useState('');
  const [stateFilters, setStateFilters] = useState<Record<StateFilter, boolean>>(DEFAULT_STATE);
  const [areaFilters, setAreaFilters] = useState<Record<AreaFilter, boolean>>(DEFAULT_AREAS);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [drunkOpen, setDrunkOpen] = useState(false);

  const selectedProfile = state.profiles.find(p => p.id === profileId);
  const team = (selectedProfile?.team ?? 'RED') as Team;
  const sideKey = team === 'RED' ? 'red' : 'green';

  // taskId → { red, green } pool state
  const poolStates = useMemo(() => {
    const m = new Map<number, { red: PoolState; green: PoolState }>();
    for (const p of state.pool) for (const e of p.entries) m.set(e.taskId, { red: e.redState, green: e.greenState });
    return m;
  }, [state.pool]);

  // taskId → { tier, orderIdx } from the pool order (determines sort)
  const poolOrder = useMemo(() => {
    const m = new Map<number, { tier: Tier; orderIdx: number }>();
    for (const p of state.pool) for (const e of p.entries) m.set(e.taskId, { tier: p.tier, orderIdx: e.index });
    return m;
  }, [state.pool]);

  function categoriesFor(task: { id: number; banned: boolean }): Set<StateFilter> {
    const cats = new Set<StateFilter>();
    if (task.banned) { cats.add('BANNED'); return cats; }
    const ps = poolStates.get(task.id);
    if (!ps) { cats.add('INACTIVE'); return cats; }
    for (const s of [ps.red, ps.green]) {
      if (s === 'ACTIVE')    cats.add('ACTIVE');
      if (s === 'COMPLETED') cats.add('COMPLETED');
      if (s === 'DISABLED')  cats.add('SKIPPED');
      if (s === 'SCORED')    cats.add('SCORED');
      if (s === 'INACTIVE')  cats.add('INACTIVE');
    }
    return cats;
  }

  const ALLOWED_TIERS = new Set<string>(['EASY', 'MEDIUM']);
  const ALLOWED_AREAS = new Set<string>(AREA_FILTERS);

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    const enabledStates = STATE_FILTERS.filter(k => stateFilters[k]);
    const enabledAreas  = AREA_FILTERS.filter(k => areaFilters[k]);
    const enabledAreaSet = new Set<string>(enabledAreas);

    const TIER_ORDER: Record<string, number> = { EASY: 0, MEDIUM: 1 };

    return state.tasks
      .filter(t => {
        if (!ALLOWED_TIERS.has(t.tier)) return false;
        if (!ALLOWED_AREAS.has(t.area)) return false;
        if (!enabledAreaSet.has(t.area)) return false;
        if (qq !== '' && !t.name.toLowerCase().includes(qq)) return false;
        const cats = categoriesFor(t);
        return enabledStates.some(k => cats.has(k));
      })
      .sort((a, b) => {
        const ta = TIER_ORDER[a.tier] ?? 99;
        const tb = TIER_ORDER[b.tier] ?? 99;
        if (ta !== tb) return ta - tb;
        const oa = poolOrder.get(a.id)?.orderIdx ?? Number.MAX_SAFE_INTEGER;
        const ob = poolOrder.get(b.id)?.orderIdx ?? Number.MAX_SAFE_INTEGER;
        if (oa !== ob) return oa - ob;
        return a.id - b.id;
      });
  }, [q, state.tasks, stateFilters, areaFilters, poolStates, poolOrder]);

  const poolStateFor = (taskId: number): PoolState => {
    const ps = poolStates.get(taskId);
    if (!ps) return 'INACTIVE';
    return ps[sideKey];
  };

  const toggleState = (k: StateFilter) => setStateFilters(prev => ({ ...prev, [k]: !prev[k] }));
  const toggleArea  = (k: AreaFilter)  => setAreaFilters(prev => ({ ...prev, [k]: !prev[k] }));

  const profilesSorted = [...state.profiles].sort((a, b) => a.id.localeCompare(b.id));

  const badgeFor = (ps: PoolState) => {
    if (ps === 'DISABLED') return 'SKIPPED';
    return ps;
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="flex h-[90vh] w-[900px] flex-col rounded-xl bg-neutral-900 p-6 ring-1 ring-neutral-700"
      >
        <div className="mb-4 flex shrink-0 items-center justify-between">
          <h2 className="text-xl font-bold">Admin panel</h2>
          <button
            onClick={onClose}
            className="rounded bg-neutral-800 px-3 py-1 transition-colors hover:bg-neutral-700"
          >
            Close
          </button>
        </div>

        {/* Avatar mapping (collapsible) */}
        <div className="mb-3 shrink-0 rounded bg-neutral-800/60 ring-1 ring-neutral-700">
          <button
            onClick={() => setAvatarOpen(v => !v)}
            className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold"
          >
            <span>{avatarOpen ? '▾' : '▸'} Avatar mapping</span>
            <span className="text-xs opacity-60">which sprite shows for each profile</span>
          </button>
          {avatarOpen && (
            <div className="space-y-1 border-t border-neutral-700 p-3">
              {state.profiles.map(p => (
                <div key={p.id} className="flex items-center justify-between gap-3 text-sm">
                  <span>
                    <span className="opacity-60">{p.id}</span>{' '}
                    <span className="font-medium">{p.displayName}</span>{' '}
                    <span className="opacity-60">({p.team})</span>
                  </span>
                  <select
                    value={p.avatarSlug ?? ''}
                    onChange={e => {
                      const v = e.target.value;
                      const slug: AvatarSlug | null = v === '' ? null : (v as AvatarSlug);
                      void api.adminSetAvatar(p.id, slug);
                    }}
                    className="rounded bg-neutral-900 px-2 py-1 text-sm ring-1 ring-neutral-700"
                  >
                    <option value="">— (none)</option>
                    {AVATAR_SLUGS.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Drunk state override (collapsible) */}
        <div className="mb-3 shrink-0 rounded bg-neutral-800/60 ring-1 ring-neutral-700">
          <button
            onClick={() => setDrunkOpen(v => !v)}
            className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold"
          >
            <span>{drunkOpen ? '▾' : '▸'} Drunk state</span>
            <span className="text-xs opacity-60">override the auto-derived drunk state</span>
          </button>
          {drunkOpen && (
            <div className="space-y-1 border-t border-neutral-700 p-3">
              {state.profiles.map(p => (
                <div key={p.id} className="flex items-center justify-between gap-3 text-sm">
                  <span>
                    <span className="opacity-60">{p.id}</span>{' '}
                    <span className="font-medium">{p.displayName}</span>{' '}
                    <span className="opacity-60">(units: {p.drinkUnits})</span>
                  </span>
                  <select
                    value={p.drinkStateOverride ?? ''}
                    onChange={e => {
                      const v = e.target.value;
                      const next: DrunkStateOverride = v === '' ? null : (v as DrunkStateOverride);
                      void api.adminSetDrinkStateOverride(p.id, next);
                    }}
                    className="rounded bg-neutral-900 px-2 py-1 text-sm ring-1 ring-neutral-700"
                  >
                    <option value="">— (auto from units)</option>
                    {DRUNK_STATES.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mb-3 flex shrink-0 gap-2">
          <button
            onClick={withConfirm('Reset all progress AND score?', () => api.adminReset())}
            className="rounded bg-red-800 px-3 py-1 transition-colors hover:bg-red-700 active:scale-[.98]"
          >
            Reset progress + score
          </button>
          <button
            onClick={withConfirm('Reset all profile stats (RSN, levels)?', () => api.adminResetProfiles())}
            className="rounded bg-rose-800 px-3 py-1 transition-colors hover:bg-rose-700 active:scale-[.98]"
          >
            Reset profiles
          </button>
          <button
            onClick={withConfirm('Re-randomize the task pool? This restarts current rounds.', () => api.adminRerandomize())}
            className="rounded bg-indigo-800 px-3 py-1 transition-colors hover:bg-indigo-700 active:scale-[.98]"
          >
            Re-randomize pool
          </button>
          <button
            onClick={withConfirm('Add Karamja tasks to the pool? This restarts current rounds.', () => api.adminAddArea('KARAMJA'))}
            className="rounded bg-emerald-800 px-3 py-1 transition-colors hover:bg-emerald-700 active:scale-[.98]"
          >
            Bring in Karamja
          </button>
        </div>

        <div className="mb-3 grid shrink-0 grid-cols-2 gap-2">
          {(['RED', 'GREEN'] as Team[]).flatMap(t =>
            (['EASY', 'MEDIUM'] as Tier[]).map(tier => (
              <button
                key={`${t}-${tier}`}
                onClick={withConfirm(`Reroll ${t} ${tier} board?`, () => api.adminReroll(t, tier))}
                className="rounded bg-neutral-800 px-2 py-1 text-sm transition-colors hover:bg-neutral-700 active:scale-[.98]"
              >
                Reroll {t} {tier}
              </button>
            )),
          )}
        </div>

        <div className="mb-3 flex shrink-0 items-center gap-2">
          <span className="text-sm opacity-70">Profile:</span>
          {profilesSorted.map(p => (
            <button
              key={p.id}
              onClick={() => setProfileId(p.id as ProfileId)}
              className={`rounded px-3 py-1 transition-colors ${
                profileId === p.id
                  ? 'bg-yellow-600 text-neutral-900'
                  : 'bg-neutral-800 hover:bg-neutral-700'
              }`}
            >
              {p.displayName}
            </button>
          ))}
        </div>

        <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3 text-xs">
          <span className="opacity-70">State:</span>
          {STATE_FILTERS.map(k => (
            <label key={k} className="flex cursor-pointer items-center gap-1">
              <input
                type="checkbox"
                checked={stateFilters[k]}
                onChange={() => toggleState(k)}
              />
              <span>{k.charAt(0) + k.slice(1).toLowerCase()}</span>
            </label>
          ))}
        </div>

        <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3 text-xs">
          <span className="opacity-70">Area:</span>
          {AREA_FILTERS.map(k => (
            <label key={k} className="flex cursor-pointer items-center gap-1">
              <input
                type="checkbox"
                checked={areaFilters[k]}
                onChange={() => toggleArea(k)}
              />
              <span>{k.charAt(0) + k.slice(1).toLowerCase()}</span>
            </label>
          ))}
        </div>

        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Search tasks…"
          className="mb-1 w-full shrink-0 rounded bg-neutral-800 px-3 py-2"
        />
        <p className="mb-2 shrink-0 text-xs opacity-50">Showing {filtered.length} tasks.</p>

        <ul className="min-h-0 flex-1 space-y-1 overflow-auto text-sm">
          {filtered.map(t => {
            const ps = poolStateFor(t.id);
            return (
              <li
                key={t.id}
                className="flex items-center justify-between rounded bg-neutral-800/60 px-2 py-1"
              >
                <span className="min-w-0 flex-1 truncate">
                  <span className="mr-2 opacity-40">#{t.id}</span>
                  <span className="mr-2 opacity-50">[{t.tier}]</span>
                  <span className="mr-2 opacity-60">{t.area}</span>
                  {t.name}
                  {t.banned && <span className="ml-2 rounded bg-red-900 px-1 text-[10px]">BANNED</span>}
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-xs opacity-70">{badgeFor(ps)}</span>
                  <button
                    onClick={() => void api.adminToggle(profileId, t.id)}
                    className={`rounded px-2 py-0.5 transition-colors ${
                      ps === 'COMPLETED'
                        ? 'bg-green-700 hover:bg-green-600'
                        : 'bg-neutral-700 hover:bg-neutral-600'
                    }`}
                  >
                    Toggle
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
