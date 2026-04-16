import type { GameState } from '../types';

export function TaskPoolPane({ state, open, onToggle }: {
  state: GameState; open: boolean; onToggle: () => void;
}) {
  void state;
  return (
    <aside className={`flex flex-col border-l border-neutral-800 bg-neutral-950 transition-all ${open ? 'w-[520px]' : 'w-10'}`}>
      <button onClick={onToggle} className="border-b border-neutral-800 px-2 py-2 text-xs">
        {open ? 'Hide pool ▶' : '◀'}
      </button>
      {open && <div className="p-3 text-xs opacity-60">Pool will render here in T19.</div>}
    </aside>
  );
}
