import type { Ref } from 'react';
import type { GameState, Team, Profile, Tier } from '../types';
import { Board } from './Board';
import { api } from '../api/client';
import { useUI } from '../state/ui';

// ── Tier badge ────────────────────────────────────────────────────────────────

function TierBadge({ tier }: { tier: 'easy' | 'medium' }) {
  const bg = tier === 'easy' ? 'bg-blue-500' : 'bg-emerald-500';
  const letter = tier === 'easy' ? 'E' : 'M';
  return (
    <span
      className={`inline-flex h-4 w-4 items-center justify-center rounded-sm ${bg} text-[10px] font-bold text-white`}
    >
      {letter}
    </span>
  );
}

// ── Avatar with hover callout ─────────────────────────────────────────────────

function Avatar({ profile, team }: { profile: Profile; team: Team }) {
  const ringColor = team === 'RED' ? 'ring-red-500' : 'ring-emerald-500';
  const initial = (profile.rsn?.[0] ?? profile.displayName[0] ?? '?').toUpperCase();
  const label = profile.rsn ?? profile.displayName;

  return (
    <div className="group relative">
      {/* circle avatar */}
      <div
        className={`flex h-12 w-12 cursor-default items-center justify-center rounded-full bg-neutral-700 text-sm font-bold ring-2 transition-transform hover:scale-105 ${ringColor}`}
      >
        {initial}
      </div>

      {/* callout — shown on group-hover */}
      <div className="pointer-events-none absolute left-1/2 top-14 z-20 w-48 -translate-x-1/2 rounded-lg bg-neutral-800 p-3 text-xs shadow-xl ring-1 ring-neutral-700 opacity-0 transition-opacity group-hover:opacity-100">
        <p className="mb-1 font-bold text-neutral-100">{label}</p>
        <div className="mb-1 flex flex-col gap-1 text-neutral-300">
          <div className="flex items-center gap-2">
            <img src="https://oldschool.runescape.wiki/images/Stats_icon.png?1b467" alt="Total" className="h-4 w-4" />
            <span>{profile.totalLevel ?? '—'}</span>
          </div>
          <div className="flex items-center gap-2">
            <img src="https://oldschool.runescape.wiki/images/Attack_style_icon.png?ceb2e" alt="Combat" className="h-4 w-4" />
            <span>{profile.combatLevel ?? '—'}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 text-neutral-300">
          <TierBadge tier="easy" />
          <span>{profile.completed.easy}</span>
          <TierBadge tier="medium" />
          <span>{profile.completed.medium}</span>
        </div>
      </div>
    </div>
  );
}

// ── TeamSection ───────────────────────────────────────────────────────────────

export function TeamSection({
  state,
  team,
  myProfile,
  ref,
}: {
  state: GameState;
  team: Team;
  myProfile: Profile;
  ref?: Ref<HTMLElement>;
}) {
  const disableMode = useUI(s => s.disableMode);
  const setDisableMode = useUI(s => s.setDisableMode);

  const easy = state.boards.find(b => b.team === team && b.tier === 'EASY');
  const med  = state.boards.find(b => b.team === team && b.tier === 'MEDIUM');
  const canAct = myProfile.team === team;

  const teamProfiles = state.profiles
    .filter(p => p.team === team)
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id));

  const color = team === 'RED'
    ? 'border-red-800 bg-red-950/40'
    : 'border-emerald-800 bg-emerald-950/40';

  // whether this team is the active disable target
  const isDisableTarget = disableMode?.team === team;

  // dim the OTHER team's section when disableMode is active
  const dimSection = disableMode !== null && !isDisableTarget;

  const renderTier = (tier: Tier, board: typeof easy | undefined) => {
    if (!board) {
      return (
        <div key={tier} className="rounded-lg bg-neutral-900/60 p-3 text-sm opacity-60">
          {tier} board not available
        </div>
      );
    }

    const boardCompleted = board.cells.filter(c => c.state === 'COMPLETED').length;
    const disabled = !canAct;

    // for disable mode: only this tier glows; others on this team are dim
    const isThisTierTarget = isDisableTarget && disableMode?.tier === tier;
    const dimTier = disableMode !== null && !dimSection && !isThisTierTarget;

    const boardMode = isThisTierTarget ? 'disable' : 'toggle';

    return (
      <div
        key={tier}
        className={`rounded-lg bg-neutral-900/60 p-3 transition-opacity ${dimTier ? 'opacity-40' : ''}`}
      >
        {/* tier header */}
        <div className="mb-2 flex w-full items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <span className="font-semibold">{tier}</span>
            <span className="ml-2 opacity-70">{boardCompleted} tasks on board completed · {board.size}×{board.size}</span>
          </div>
        </div>

        {/* action buttons */}
        <div className="mb-2 flex gap-2">
          <button
            title="Shuffle the positions of the tiles on this board. Only usable once per round."
            className="rounded bg-neutral-800 px-2 py-1 text-xs transition-colors hover:bg-neutral-700 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"
            disabled={disabled || board.rerollsUsed >= 1}
            onClick={() => api.reroll(myProfile.id, tier)}
          >
            Reroll tile positions
          </button>

          {isThisTierTarget ? (
            /* cancel skip mode inline */
            <button
              className="rounded bg-amber-700 px-2 py-1 text-xs transition-colors hover:bg-amber-600 active:scale-[.98]"
              onClick={() => setDisableMode(null)}
            >
              Cancel
            </button>
          ) : (
            <button
              title="Choose a task to skip. It will not be in play for the rest of the game, and the first inactive task from the task pool will be put in its place"
              className="rounded bg-neutral-800 px-2 py-1 text-xs transition-colors hover:bg-neutral-700 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"
              disabled={disabled || board.disablesUsed >= 1}
              onClick={() => setDisableMode({ team, tier })}
            >
              Skip task
            </button>
          )}
        </div>

        {/* floating pick label when this tier is in skip mode */}
        {isThisTierTarget && (
          <div className="mb-2 rounded bg-amber-900/60 px-2 py-1 text-xs text-amber-300 ring-1 ring-amber-700">
            Click a task to skip it
          </div>
        )}

        <Board
          board={board}
          state={state}
          canAct={canAct}
          profileId={myProfile.id}
          mode={boardMode}
          ring={isThisTierTarget}
        />
      </div>
    );
  };

  return (
    <section
      ref={ref}
      className={`flex flex-1 flex-col rounded-xl border p-4 transition-opacity max-h-[calc(100vh-8rem)] overflow-hidden ${color} ${
        dimSection ? 'opacity-40' : ''
      }`}
    >
      {/* heading */}
      <h2 className="mb-2 text-lg font-bold">
        {team === 'RED' ? 'Red' : 'Green'} Team
      </h2>

      {/* avatars — centered below heading */}
      <div className="mb-2 flex justify-center gap-3">
        {teamProfiles.map(p => (
          <Avatar key={p.id} profile={p} team={team} />
        ))}
      </div>

      {/* tier boards */}
      <div className="space-y-3">
        {renderTier('EASY', easy)}
        {renderTier('MEDIUM', med)}
      </div>
    </section>
  );
}
