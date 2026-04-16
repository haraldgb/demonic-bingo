import type { GameState, PoolState } from '../types';

function Dot({ state, color }: { state: PoolState; color: 'red' | 'green' }) {
  const c = color === 'red' ? 'text-red-400' : 'text-emerald-400';
  if (state === 'ACTIVE')    return <span className={c}>●</span>;
  if (state === 'COMPLETED') return <span className={c}>✓</span>;
  if (state === 'DISABLED')  return <span className={`${c} line-through`}>⊘</span>;
  return <span className="opacity-0">·</span>;
}

export function TaskPoolPane({ state, open, onToggle }: {
  state: GameState; open: boolean; onToggle: () => void;
}) {
  const byId = new Map(state.tasks.map(t => [t.id, t]));

  return (
    <aside
      className={`flex flex-col border-l border-neutral-800 bg-neutral-950 transition-all ${open ? 'w-[520px]' : 'w-10'}`}
    >
      <button
        onClick={onToggle}
        className="border-b border-neutral-800 px-2 py-2 text-left text-xs transition-colors hover:bg-neutral-900"
      >
        {open ? 'Hide pool ▶' : '◀'}
      </button>

      {open && (
        <>
          <h2 className="border-b border-neutral-800 px-3 py-2 text-sm font-semibold">Task pool</h2>
          <div className="grid flex-1 grid-cols-2 gap-3 overflow-auto p-2 text-xs">
            {state.pool.map(p => {
              const dividerAt = Math.max(p.divider.red, p.divider.green);
              return (
                <div key={p.tier}>
                  <h3 className="mb-2 text-sm font-semibold">{p.tier}</h3>
                  <ol className="space-y-0.5">
                    {p.entries.map(e => {
                      const t = byId.get(e.taskId);
                      const bothDisabled = e.redState === 'DISABLED' && e.greenState === 'DISABLED';
                      const isDividerRow = e.index === dividerAt && dividerAt >= 0;
                      return (
                        <li key={e.taskId}>
                          <div
                            className={`flex items-center gap-1 ${
                              bothDisabled ? 'opacity-60 line-through' : ''
                            }`}
                          >
                            <Dot state={e.redState} color="red" />
                            <span className="flex-1 truncate">{t?.name ?? `#${e.taskId}`}</span>
                            <Dot state={e.greenState} color="green" />
                          </div>
                          {isDividerRow && (
                            <div className="my-1 border-t border-dashed border-neutral-700" />
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              );
            })}
          </div>
        </>
      )}
    </aside>
  );
}
