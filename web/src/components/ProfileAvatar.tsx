import type { Profile, Team } from '../types';
import { PixelAvatar } from '../avatars/PixelAvatar';
import { effectiveDrunkState } from '../avatars/drunk';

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

export function ProfileAvatar({
  profile,
  team,
  size,
  isMe = false,
}: {
  profile: Profile;
  team: Team;
  size: number;
  isMe?: boolean;
}) {
  const label = profile.rsn ?? profile.displayName;
  const ringColor = team === 'RED' ? 'ring-red-500' : 'ring-emerald-500';
  const units = profile.drinkUnits;
  const state = effectiveDrunkState(profile.drinkUnits, profile.drinkStateOverride);

  return (
    <div className="group relative">
      <div className={isMe ? `rounded-md ring-2 ${ringColor}` : ''}>
        <PixelAvatar
          slug={profile.avatarSlug ?? null}
          team={team}
          size={size}
          state={state}
          className="cursor-default transition-transform hover:scale-105"
        />
      </div>

      {units > 0 && (
        <div className="pointer-events-none absolute -right-1 -top-1 z-10 flex flex-col items-center gap-px rounded-full bg-neutral-900/90 px-0.5 py-0.5 text-[10px] font-bold text-white ring-1 ring-neutral-700">
          <span className="leading-none">{units}</span>
          <img
            src="https://oldschool.runescape.wiki/images/Wizard%27s_mind_bomb.png"
            alt="units"
            className="h-3 w-3"
          />
        </div>
      )}

      {/* callout — shown on group-hover */}
      <div className="pointer-events-none absolute left-1/2 top-full z-20 w-48 -translate-x-1/2 rounded-lg bg-neutral-800 p-3 text-xs shadow-xl ring-1 ring-neutral-700 opacity-0 transition-opacity group-hover:opacity-100">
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
