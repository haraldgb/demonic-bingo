import type { GameState, PoolState } from '../types';

function Dot({ state, color }: { state: PoolState; color: 'red' | 'green' }) {
  const c = color === 'red' ? 'text-red-400' : 'text-emerald-400';
  const teamLabel = color === 'red' ? 'Red' : 'Green';
  if (state === 'ACTIVE')    return <span className={`${c} cursor-default`} title={`${teamLabel}: active on the board`}>●</span>;
  if (state === 'COMPLETED') return <span className={`${c} cursor-default`} title={`${teamLabel}: completed`}>✓</span>;
  if (state === 'SCORED')    return <span className={`${c} cursor-default`} title={`${teamLabel}: scored (part of a winning line)`}>🔒</span>;
  if (state === 'DISABLED')  return <span className={`${c} cursor-default`} title={`${teamLabel}: skipped (not in play)`}>↪</span>;
  return <span className="cursor-default opacity-0" title={`${teamLabel}: not yet in play`}>·</span>;
}

export function TaskPoolPane({ state }: { state: GameState }) {
  const byId = new Map(state.tasks.map(t => [t.id, t]));

  return (
    <aside className="flex w-[520px] shrink-0 flex-col border-l border-neutral-800 bg-neutral-950">
      <h2 className="border-b border-neutral-800 px-3 py-2 text-sm font-semibold">Task pool</h2>
      <div className="grid grid-cols-2 gap-3 p-2 text-xs">
        {state.pool.map(p => {
          const dividerAt = Math.max(p.divider.red, p.divider.green);
          return (
            <div key={p.tier}>
              <h3 className="mb-2 text-sm font-semibold">{p.tier}</h3>
              <ol className="space-y-0.5">
                {p.entries.map(e => {
                  const t = byId.get(e.taskId);
                  const isInactiveForTeam = (s: typeof e.redState) => s === 'DISABLED' || s === 'SCORED';
                  const bothDisabled = isInactiveForTeam(e.redState) && isInactiveForTeam(e.greenState);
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
    </aside>
  );
}
