import type { GameState } from '../types';

export function LogPane({ state, open, onToggle }: {
  state: GameState; open: boolean; onToggle: () => void;
}) {
  return (
    <section className={`border-t border-neutral-800 bg-neutral-950 transition-all ${open ? 'h-64' : 'h-8'}`}>
      <button onClick={onToggle} className="flex w-full items-center justify-between px-3 py-1 text-xs">
        <span className="font-mono">event log ({state.log.length})</span>
        <span>{open ? '▼' : '▲'}</span>
      </button>
      {open && <div className="px-3 py-2 text-xs opacity-60">Log entries render in T20.</div>}
    </section>
  );
}
