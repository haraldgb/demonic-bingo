import type { GameState, ProfileId } from "../types";
import { useProfile } from "../state/profile";
import { PixelAvatar } from "../avatars/PixelAvatar";
import { effectiveDrunkState } from "../avatars/drunk";

export function ProfilePicker({ state }: { state: GameState }) {
  const setProfile = useProfile((s) => s.setProfile);
  return (
    <div className="flex flex-col h-screen items-center bg-neutral-950">
      <div className="shrink-0 pb-8 pt-16">
        <img
          src="demonic-bingo-logo.png"
          alt="Demonic Bingo"
          className="h-80 w-auto"
          onError={(e) => {
            const t = e.currentTarget;
            t.style.display = "none";
            const s = document.createElement("span");
            s.className = "text-3xl font-bold tracking-wide text-red-500";
            s.innerText = "Demonic Bingo";
            t.parentElement?.appendChild(s);
          }}
        />
      </div>
      <div className="rounded-2xl bg-neutral-900 p-8 shadow-xl ring-1 ring-neutral-800">
        <h1 className="text-3xl font-bold text-red-500">Pick your profile</h1>
        {/* <p className="mt-2 text-neutral-400">Pick your profile</p> */}
        <div className="mt-6 grid grid-cols-2 gap-4">
          {[...state.profiles].sort((a, b) => a.id.localeCompare(b.id)).map((p) => (
            <button
              key={p.id}
              onClick={() => setProfile(p.id as ProfileId)}
              className={`flex flex-col items-center rounded-xl px-6 py-6 text-lg font-semibold ring-1 transition hover:scale-105 ${
                p.team === "RED"
                  ? "bg-red-900/60 ring-red-700"
                  : "bg-emerald-900/60 ring-emerald-700"
              }`}
            >
              <PixelAvatar
                slug={p.avatarSlug ?? null}
                team={p.team}
                size={160}
                state={effectiveDrunkState(p.drinkUnits, p.drinkStateOverride)}
              />
              <div className="mt-2">{p.displayName}</div>
              <div className="mt-1 text-sm opacity-70">Team {p.team}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
