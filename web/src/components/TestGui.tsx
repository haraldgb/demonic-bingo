import { useMemo, useState } from 'react';
import type { GameState, ProfileId, Team, Tier } from '../types';
import { api } from '../api/client';

export function TestGui({ state, onClose }: { state: GameState; onClose: () => void }) {
  const [profileId, setProfileId] = useState<ProfileId>('P1');
  const [q, setQ] = useState('');

  const selectedProfile = state.profiles.find(p => p.id === profileId);
  const team = (selectedProfile?.team ?? 'RED') as Team;
  const sideKey = team === 'RED' ? 'redState' : 'greenState';

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    const matcher = (name: string) => qq === '' || name.toLowerCase().includes(qq);
    return state.tasks.filter(t => matcher(t.name)).slice(0, 40);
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70">
      <div className="max-h-[90vh] w-[900px] overflow-auto rounded-xl bg-neutral-900 p-6 ring-1 ring-neutral-700">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Test GUI</h2>
          <button onClick={onClose} className="rounded bg-neutral-800 px-3 py-1">Close</button>
        </div>

        <div className="mb-3 flex gap-2">
          <button
            onClick={() => {
              if (confirm('Reset all progress AND score?')) void api.adminReset();
            }}
            className="rounded bg-red-800 px-3 py-1"
          >
            Reset progress + score
          </button>
          <button
            onClick={() => void api.adminRerandomize()}
            className="rounded bg-indigo-800 px-3 py-1"
          >
            Re-randomize pool
          </button>
          <button
            onClick={() => void api.adminAddArea('MORYTANIA')}
            className="rounded bg-emerald-800 px-3 py-1"
          >
            Bring in Morytania
          </button>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-2">
          {(['RED', 'GREEN'] as Team[]).flatMap(t =>
            (['EASY', 'MEDIUM'] as Tier[]).map(tier => (
              <button
                key={`${t}-${tier}`}
                onClick={() => void api.adminReroll(t, tier)}
                className="rounded bg-neutral-800 px-2 py-1 text-sm"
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
              className={`rounded px-3 py-1 ${
                profileId === p.id ? 'bg-yellow-600 text-neutral-900' : 'bg-neutral-800'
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
          className="mb-2 w-full rounded bg-neutral-800 px-3 py-2"
        />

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
                    className={`rounded px-2 py-0.5 ${
                      ps === 'COMPLETED' ? 'bg-green-700' : 'bg-neutral-700'
                    }`}
                  >
                    Toggle
                  </button>
                </span>
              </li>
            );
          })}
        </ul>

        <p className="mt-3 text-xs opacity-50">
          Showing {filtered.length} of {state.tasks.length} tasks.
        </p>
      </div>
    </div>
  );
}
