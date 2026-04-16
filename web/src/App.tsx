import { useEffect, useState } from 'react';
import { useGameState } from './api/useGameState';
import { useProfile } from './state/profile';
import { ProfilePicker } from './components/ProfilePicker';
import { TeamSection } from './components/TeamSection';
import { TaskPoolPane } from './components/TaskPoolPane';
import { LogPane } from './components/LogPane';
import { TestGui } from './components/TestGui';

export default function App() {
  const { state, flash, dismissFlash } = useGameState();
  const profileId = useProfile(s => s.profileId);
  const clearProfile = useProfile(s => s.setProfile);

  const [poolOpen, setPoolOpen] = useState(true);
  const [logOpen, setLogOpen]   = useState(false);
  const [testOpen, setTestOpen] = useState(false);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(dismissFlash, 1500);
    return () => clearTimeout(t);
  }, [flash, dismissFlash]);

  if (!state) {
    return <div className="flex h-screen items-center justify-center text-neutral-400">Loading…</div>;
  }
  if (!profileId) return <ProfilePicker state={state} />;

  const myProfile = state.profiles.find(p => p.id === profileId);
  if (!myProfile) {
    // profileId in localStorage but no matching profile on server — reset.
    clearProfile(null);
    return <ProfilePicker state={state} />;
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      {flash && (
        <div
          className={`pointer-events-none fixed inset-0 z-50 animate-pulse ${
            flash.team === 'RED' ? 'bg-red-500/25' : 'bg-emerald-500/25'
          }`}
        />
      )}

      <header className="flex items-center justify-between border-b border-neutral-800 bg-neutral-950 px-6 py-3">
        <div className="text-2xl font-bold text-red-500">Demonic Bingo</div>
        <div className="flex items-center gap-6">
          {state.scores.map(s => (
            <div
              key={s.team}
              className={`rounded-lg px-4 py-2 ${s.team === 'RED' ? 'bg-red-950' : 'bg-emerald-950'}`}
            >
              <div className="text-xs opacity-70">Team {s.team}</div>
              <div className="text-2xl font-bold">
                {s.total}
                <span className="ml-2 text-sm opacity-60">e{s.easyPoints} · m{s.mediumPoints}</span>
              </div>
            </div>
          ))}
          <button
            className="rounded bg-neutral-800 px-3 py-1 text-sm"
            onClick={() => setTestOpen(v => !v)}
          >
            Test GUI
          </button>
          <div className="text-sm">
            {myProfile.displayName}
            <button className="ml-2 underline" onClick={() => clearProfile(null)}>switch</button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <main className="flex flex-1 gap-4 overflow-auto p-4">
          <TeamSection state={state} team="RED"   myProfile={myProfile} />
          <TeamSection state={state} team="GREEN" myProfile={myProfile} />
        </main>
        <TaskPoolPane state={state} open={poolOpen} onToggle={() => setPoolOpen(o => !o)} />
      </div>

      <LogPane state={state} open={logOpen} onToggle={() => setLogOpen(o => !o)} />
      {testOpen && <TestGui state={state} onClose={() => setTestOpen(false)} />}
    </div>
  );
}
