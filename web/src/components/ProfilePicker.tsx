import type { GameState, ProfileId } from '../types';
import { useProfile } from '../state/profile';

export function ProfilePicker({ state }: { state: GameState }) {
  const setProfile = useProfile(s => s.setProfile);
  return (
    <div className="flex h-screen items-center justify-center bg-neutral-950">
      <div className="rounded-2xl bg-neutral-900 p-8 shadow-xl ring-1 ring-neutral-800">
        <h1 className="text-3xl font-bold text-red-500">Demonic Bingo</h1>
        <p className="mt-2 text-neutral-400">Pick your profile</p>
        <div className="mt-6 grid grid-cols-2 gap-4">
          {state.profiles.map(p => (
            <button
              key={p.id}
              onClick={() => setProfile(p.id as ProfileId)}
              className={`rounded-xl px-6 py-8 text-lg font-semibold ring-1 transition hover:scale-105 ${
                p.team === 'RED'
                  ? 'bg-red-900/60 ring-red-700'
                  : 'bg-emerald-900/60 ring-emerald-700'
              }`}
            >
              {p.displayName}
              <div className="mt-1 text-sm opacity-70">Team {p.team}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
