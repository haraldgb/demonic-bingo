import { useState } from 'react';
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
  const tl = profile.totalLevel != null ? profile.totalLevel : '—';
  const cb = profile.combatLevel != null ? profile.combatLevel : '—';

  return (
    <div className="group relative">
      {/* circle avatar */}
      <div
        className={`flex h-12 w-12 cursor-default items-center justify-center rounded-full bg-neutral-700 text-sm font-bold ring-2 transition-transform hover:scale-105 ${ringColor}`}
      >
        {initial}
      </div>

      {/* callout — shown on group-hover */}
      <div className="pointer-events-none absolute right-0 top-14 z-20 w-48 rounded-lg bg-neutral-800 p-3 text-xs shadow-xl ring-1 ring-neutral-700 opacity-0 transition-opacity group-hover:opacity-100">
        <p className="mb-1 font-bold text-neutral-100">{label}</p>
        <p className="mb-1 text-neutral-400">
          TL {tl} · CB {cb}
        </p>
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
}: {
  state: GameState;
  team: Team;
  myProfile: Profile;
}) {
  const disableMode = useUI(s => s.disableMode);
  const setDisableMode = useUI(s => s.setDisableMode);

  const [easyOpen, setEasyOpen]     = useState(true);
  const [mediumOpen, setMediumOpen] = useState(true);

  const easy = state.boards.find(b => b.team === team && b.tier === 'EASY');
  const med  = state.boards.find(b => b.team === team && b.tier === 'MEDIUM');
  const canAct = myProfile.team === team;

  const teamProfiles = state.profiles.filter(p => p.team === team);

  const countCompleted = (tier: Tier) => {
    const p = state.pool.find(x => x.tier === tier);
    if (!p) return 0;
    const side = team === 'RED' ? 'redState' : 'greenState';
    return p.entries.filter(e => e[side] === 'COMPLETED').length;
  };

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

    const completed = countCompleted(tier);
    const disabled = !canAct;

    // for disable mode: only this tier glows; others on this team are dim
    const isThisTierTarget = isDisableTarget && disableMode?.tier === tier;
    const dimTier = disableMode !== null && !dimSection && !isThisTierTarget;

    const boardMode = isThisTierTarget ? 'disable' : 'toggle';

    const isOpen = tier === 'EASY' ? easyOpen : mediumOpen;
    const toggleOpen = () =>
      tier === 'EASY' ? setEasyOpen(v => !v) : setMediumOpen(v => !v);

    return (
      <div
        key={tier}
        className={`rounded-lg bg-neutral-900/60 p-3 transition-opacity ${dimTier ? 'opacity-40' : ''}`}
      >
        {/* tier header — click to collapse */}
        <button
          onClick={toggleOpen}
          className="mb-2 flex w-full items-center justify-between text-sm transition-colors hover:text-neutral-200"
        >
          <div className="flex items-center gap-2">
            <span className="font-semibold">{tier}</span>
            <span className="opacity-70">{completed} completed · {board.size}×{board.size}</span>
          </div>
          <span className="opacity-50 text-xs">{isOpen ? '▲' : '▼'}</span>
        </button>

        {/* action buttons */}
        <div className="mb-2 flex gap-2">
          <button
            className="rounded bg-neutral-800 px-2 py-1 text-xs transition-colors hover:bg-neutral-700 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"
            disabled={disabled || board.rerollsUsed >= 1}
            onClick={() => api.reroll(myProfile.id, tier)}
          >
            Reroll
          </button>

          {isThisTierTarget ? (
            /* cancel disable mode inline */
            <button
              className="rounded bg-amber-700 px-2 py-1 text-xs transition-colors hover:bg-amber-600 active:scale-[.98]"
              onClick={() => setDisableMode(null)}
            >
              Cancel
            </button>
          ) : (
            <button
              title="Choose a task to disable. It will not be in play for the rest of the game, and the first inactive task from the task pool will be put in its place"
              className="rounded bg-neutral-800 px-2 py-1 text-xs transition-colors hover:bg-neutral-700 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"
              disabled={disabled || board.disablesUsed >= 1}
              onClick={() => setDisableMode({ team, tier })}
            >
              Disable task
            </button>
          )}
        </div>

        {/* floating pick label when this tier is in disable mode */}
        {isThisTierTarget && (
          <div className="mb-2 rounded bg-amber-900/60 px-2 py-1 text-xs text-amber-300 ring-1 ring-amber-700">
            Click a task to disable it
          </div>
        )}

        {/* board — collapsible */}
        {isOpen && (
          <Board
            board={board}
            state={state}
            canAct={canAct}
            profileId={myProfile.id}
            mode={boardMode}
            ring={isThisTierTarget}
          />
        )}
      </div>
    );
  };

  return (
    <section
      className={`relative flex h-full flex-1 flex-col overflow-hidden rounded-xl border p-4 transition-opacity ${color} ${
        dimSection ? 'opacity-40' : ''
      }`}
    >
      {/* avatars top-right */}
      <div className="absolute right-4 top-4 flex gap-2">
        {teamProfiles.map(p => (
          <Avatar key={p.id} profile={p} team={team} />
        ))}
      </div>

      {/* tier boards — scrollable */}
      <div className="flex-1 overflow-auto space-y-3 pr-1">
        {renderTier('EASY', easy)}
        {renderTier('MEDIUM', med)}
      </div>
    </section>
  );
}
