import { useGameState } from "./api/useGameState";
import { useProfile } from "./state/profile";
import { useUI } from "./state/ui";
import { ProfilePicker } from "./components/ProfilePicker";
import { ProfileAvatar } from "./components/ProfileAvatar";
import { DrinkButton } from "./components/DrinkButton";
import { TeamSection } from "./components/TeamSection";
import { TaskPoolPane } from "./components/TaskPoolPane";
import { LogPane } from "./components/LogPane";
import { TestGui } from "./components/TestGui";
import { useState, useRef } from "react";

export default function App() {
  const { state, flash, dismissFlash } = useGameState();
  const profileId = useProfile((s) => s.profileId);
  const clearProfile = useProfile((s) => s.setProfile);
  const disableMode = useUI((s) => s.disableMode);

  const [logOpen, setLogOpen] = useState(false);
  const [testOpen, setTestOpen] = useState(false);

  const redRef = useRef<HTMLElement>(null);
  const greenRef = useRef<HTMLElement>(null);
  const taskRef = useRef<HTMLDivElement>(null);

  const syncBoardScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const top = e.currentTarget.scrollTop;
    if (redRef.current) redRef.current.scrollTop = top;
    if (greenRef.current) greenRef.current.scrollTop = top;
  };

  const forwardWheelToTask = (e: React.WheelEvent) => {
    taskRef.current?.scrollBy({ top: e.deltaY });
  };

  if (!state) {
    return (
      <div className="flex h-screen items-center justify-center text-neutral-400">
        Loading…
      </div>
    );
  }
  if (!profileId) return <ProfilePicker state={state} />;

  const myProfile = state.profiles.find((p) => p.id === profileId);
  if (!myProfile) {
    clearProfile(null);
    return <ProfilePicker state={state} />;
  }

  // dim everything when disableMode is active; individual components opt-out
  const dimmedWhenActive = disableMode !== null;

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      {flash && (
        <div
          key={`${flash.team}-${flash.taskId}`}
          onAnimationEnd={dismissFlash}
          className={`pointer-events-none fixed inset-0 z-50 bingo-flash-anim ${
            flash.team === "RED" ? "bingo-flash-red" : "bingo-flash-green"
          }`}
        />
      )}

      <header
        className={`flex items-center gap-4 border-b border-neutral-800 bg-neutral-950 px-6 py-3 transition-opacity ${
          dimmedWhenActive ? "opacity-40" : ""
        }`}
      >
        {/* title — left */}
        <div className="shrink-0">
          <img
            src="demonic-bingo-logo.png"
            alt="Demonic Bingo"
            className="h-20 w-auto"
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

        {/* scores + team avatars — center */}
        <div className="flex flex-1 items-center justify-center gap-4">
          {/* RED: drink button (if you're on RED) → avatars → score */}
          <div className="flex items-center gap-2">
            {myProfile.team === "RED" && <DrinkButton profileId={myProfile.id} />}
            {state.profiles
              .filter((p) => p.team === "RED")
              .map((p) => (
                <ProfileAvatar
                  key={p.id}
                  profile={p}
                  team="RED"
                  size={96}
                  isMe={p.id === profileId}
                />
              ))}
          </div>
          {(() => {
            const red = state.scores.find((s) => s.team === "RED");
            return red ? (
              <div className="rounded-lg bg-red-950 px-5 py-2 text-center ring-1 ring-red-800">
                <div className="text-4xl font-bold leading-none">{red.total}</div>
                <div className="mt-0.5 text-xs opacity-60">
                  E-{red.easyPoints} · M-{red.mediumPoints}
                </div>
              </div>
            ) : null;
          })()}
          {(() => {
            const green = state.scores.find((s) => s.team === "GREEN");
            return green ? (
              <div className="rounded-lg bg-emerald-950 px-5 py-2 text-center ring-1 ring-emerald-800">
                <div className="text-4xl font-bold leading-none">{green.total}</div>
                <div className="mt-0.5 text-xs opacity-60">
                  E-{green.easyPoints} · M-{green.mediumPoints}
                </div>
              </div>
            ) : null;
          })()}
          {/* GREEN: score → avatars → drink button (if you're on GREEN) */}
          <div className="flex items-center gap-2">
            {state.profiles
              .filter((p) => p.team === "GREEN")
              .map((p) => (
                <ProfileAvatar
                  key={p.id}
                  profile={p}
                  team="GREEN"
                  size={96}
                  isMe={p.id === profileId}
                />
              ))}
            {myProfile.team === "GREEN" && <DrinkButton profileId={myProfile.id} />}
          </div>
        </div>

        {/* right controls */}
        <div className="flex shrink-0 items-center gap-3">
          <button
            className="rounded bg-neutral-800 px-3 py-1 text-sm transition-colors hover:bg-neutral-700 active:scale-[.98]"
            onClick={() => setTestOpen((v) => !v)}
          >
            Admin panel
          </button>
          <div className="text-sm">
            {myProfile.displayName}
            <button
              className="ml-2 underline transition-colors hover:text-neutral-200"
              onClick={() => clearProfile(null)}
            >
              switch
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <main className="flex flex-1 gap-4 p-4" onWheel={forwardWheelToTask}>
          <TeamSection
            ref={redRef}
            state={state}
            team="RED"
            myProfile={myProfile}
          />
          <TeamSection
            ref={greenRef}
            state={state}
            team="GREEN"
            myProfile={myProfile}
          />
        </main>
        <div
          ref={taskRef}
          onScroll={syncBoardScroll}
          className={`overflow-y-auto overflow-x-hidden transition-opacity ${dimmedWhenActive ? "opacity-40" : ""}`}
        >
          <TaskPoolPane state={state} />
        </div>
      </div>

      <div
        className={`transition-opacity ${dimmedWhenActive ? "opacity-40" : ""}`}
      >
        <LogPane
          state={state}
          open={logOpen}
          onToggle={() => setLogOpen((o) => !o)}
        />
      </div>
      {testOpen && <TestGui state={state} onClose={() => setTestOpen(false)} />}
    </div>
  );
}
