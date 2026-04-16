import type { GameState, Team, Profile, Tier } from '../types';
import { Board } from './Board';
import { api } from '../api/client';

export function TeamSection({ state, team, myProfile }: {
  state: GameState; team: Team; myProfile: Profile;
}) {
  const easy = state.boards.find(b => b.team === team && b.tier === 'EASY');
  const med  = state.boards.find(b => b.team === team && b.tier === 'MEDIUM');
  const canAct = myProfile.team === team;

  const countCompleted = (tier: Tier) => {
    const p = state.pool.find(x => x.tier === tier);
    if (!p) return 0;
    const side = team === 'RED' ? 'redState' : 'greenState';
    return p.entries.filter(e => e[side] === 'COMPLETED').length;
  };

  const color = team === 'RED'
    ? 'border-red-800 bg-red-950/40'
    : 'border-emerald-800 bg-emerald-950/40';
  const titleColor = team === 'RED' ? 'text-red-400' : 'text-emerald-400';

  const renderTier = (tier: Tier, board: typeof easy | undefined) => {
    if (!board) {
      return (
        <div key={tier} className="rounded-lg bg-neutral-900/60 p-3 text-sm opacity-60">
          {tier} board not available
        </div>
      );
    }
    const completed = countCompleted(tier);
    const disabled = !canAct;
    return (
      <div key={tier} className="rounded-lg bg-neutral-900/60 p-3">
        <div className="mb-2 flex items-center justify-between text-sm">
          <div>
            <span className="font-semibold">{tier}</span>
            <span className="ml-2 opacity-70">{completed} completed · {board.size}×{board.size}</span>
          </div>
          <div className="flex gap-2">
            <button
              className="rounded bg-neutral-800 px-2 py-1 disabled:opacity-40"
              disabled={disabled || board.rerollsUsed >= 1}
              onClick={() => api.reroll(myProfile.id, tier)}
            >
              Reroll
            </button>
            <button
              className="rounded bg-neutral-800 px-2 py-1 disabled:opacity-40"
              disabled={disabled || board.disablesUsed >= 1}
              onClick={() => {
                const raw = prompt(`Cell index (0–${board.size * board.size - 1}) to disable:`);
                if (raw === null) return;
                const idx = Number(raw);
                if (!Number.isInteger(idx) || idx < 0 || idx >= board.size * board.size) {
                  alert(`Invalid cell index: ${raw}`);
                  return;
                }
                api.disableCell(myProfile.id, tier, idx);
              }}
            >
              Disable cell
            </button>
          </div>
        </div>
        <Board board={board} state={state} canAct={canAct} profileId={myProfile.id} />
      </div>
    );
  };

  return (
    <section className={`flex flex-1 flex-col gap-3 rounded-xl border p-4 ${color}`}>
      <h2 className={`text-xl font-bold ${titleColor}`}>Team {team}</h2>
      {renderTier('EASY', easy)}
      {renderTier('MEDIUM', med)}
    </section>
  );
}
