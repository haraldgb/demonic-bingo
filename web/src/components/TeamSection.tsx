import type { GameState, Team, Profile } from '../types';

// Full implementation lands in Task 18.
export function TeamSection({ state, team, myProfile }: {
  state: GameState; team: Team; myProfile: Profile;
}) {
  const color = team === 'RED' ? 'border-red-800 bg-red-950/40' : 'border-emerald-800 bg-emerald-950/40';
  void state; void myProfile;
  return (
    <section className={`flex flex-1 flex-col gap-3 rounded-xl border p-4 ${color}`}>
      <h2 className={`text-xl font-bold ${team === 'RED' ? 'text-red-400' : 'text-emerald-400'}`}>
        Team {team}
      </h2>
      <div className="text-sm opacity-60">Boards will render here in T18.</div>
    </section>
  );
}
