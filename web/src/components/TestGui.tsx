import { useMemo, useState } from 'react';
import type { GameState, ProfileId, Team, Tier, DrunkStateOverride } from '../types';
import { api } from '../api/client';
import { AVATAR_SLUGS, type AvatarSlug } from '../avatars';

const DRUNK_STATES = ['sober', 'tipsy', 'drunk', 'blasted', 'sleeping'] as const;

export function TestGui({ state, onClose }: { state: GameState; onClose: () => void }) {
  const [profileId, setProfileId] = useState<ProfileId>('P1');
  const [q, setQ] = useState('');
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [drunkOpen, setDrunkOpen] = useState(false);

  const selectedProfile = state.profiles.find(p => p.id === profileId);
  const team = (selectedProfile?.team ?? 'RED') as Team;
  const sideKey = team === 'RED' ? 'redState' : 'greenState';

  const ALLOWED_TIERS = new Set(['EASY', 'MEDIUM']);
  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return state.tasks.filter(t =>
      ALLOWED_TIERS.has(t.tier) &&
      t.enabledArea &&
      (qq === '' || t.name.toLowerCase().includes(qq)),
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, state.tasks]);

  const poolStateFor = (taskId: number) => {
    for (const p of state.pool) {
      for (const e of p.entries) {
        if (e.taskId === taskId) return e[sideKey];
      }
    }
    return 'INACTIVE';
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="max-h-[90vh] w-[900px] overflow-auto rounded-xl bg-neutral-900 p-6 ring-1 ring-neutral-700"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Admin panel</h2>
          <button
            onClick={onClose}
            className="rounded bg-neutral-800 px-3 py-1 transition-colors hover:bg-neutral-700"
          >
            Close
          </button>
        </div>

        {/* Avatar mapping (collapsible) */}
        <div className="mb-3 rounded bg-neutral-800/60 ring-1 ring-neutral-700">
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
        <div className="mb-3 rounded bg-neutral-800/60 ring-1 ring-neutral-700">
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

        <div className="mb-3 flex gap-2">
          <button
            onClick={() => {
              if (confirm('Reset all progress AND score?')) void api.adminReset();
            }}
            className="rounded bg-red-800 px-3 py-1 transition-colors hover:bg-red-700 active:scale-[.98]"
          >
            Reset progress + score
          </button>
          <button
            onClick={() => {
              if (confirm('Reset all profile stats (RSN, levels)?')) void api.adminResetProfiles();
            }}
            className="rounded bg-rose-800 px-3 py-1 transition-colors hover:bg-rose-700 active:scale-[.98]"
          >
            Reset profiles
          </button>
          <button
            onClick={() => void api.adminRerandomize()}
            className="rounded bg-indigo-800 px-3 py-1 transition-colors hover:bg-indigo-700 active:scale-[.98]"
          >
            Re-randomize pool
          </button>
          <button
            onClick={() => void api.adminAddArea('KARAMJA')}
            className="rounded bg-emerald-800 px-3 py-1 transition-colors hover:bg-emerald-700 active:scale-[.98]"
          >
            Bring in Karamja
          </button>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-2">
          {(['RED', 'GREEN'] as Team[]).flatMap(t =>
            (['EASY', 'MEDIUM'] as Tier[]).map(tier => (
              <button
                key={`${t}-${tier}`}
                onClick={() => void api.adminReroll(t, tier)}
                className="rounded bg-neutral-800 px-2 py-1 text-sm transition-colors hover:bg-neutral-700 active:scale-[.98]"
              >
                Reroll {t} {tier}
              </button>
            )),
          )}
        </div>

        <div className="mb-3 flex items-center gap-2">
          <span className="text-sm opacity-70">Profile:</span>
          {state.profiles.map(p => (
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

        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Search tasks…"
          className="mb-1 w-full rounded bg-neutral-800 px-3 py-2"
        />
        <p className="mb-2 text-xs opacity-50">Showing {filtered.length} eligible tasks.</p>

        <ul className="space-y-1 text-sm">
          {filtered.map(t => {
            const ps = poolStateFor(t.id);
            return (
              <li
                key={t.id}
                className="flex items-center justify-between rounded bg-neutral-800/60 px-2 py-1"
              >
                <span className="truncate">
                  <span className="mr-2 opacity-50">[{t.tier}]</span>
                  {t.name}
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-xs opacity-70">{ps}</span>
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
