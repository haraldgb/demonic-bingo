import type { GameState } from '../types';

export function LogPane({ state, open, onToggle }: {
  state: GameState; open: boolean; onToggle: () => void;
}) {
  return (
    <section className={`border-t border-neutral-800 bg-neutral-950 transition-all ${open ? 'h-64' : 'h-8'}`}>
      <button
        onClick={onToggle}
        className="flex w-full items-center justify-between px-3 py-1 text-xs transition-colors hover:bg-neutral-900"
      >
        <span className="font-mono">event log ({state.log.length})</span>
        <span>{open ? '▼' : '▲'}</span>
      </button>
      {open && (
        <ul className="h-[calc(100%-2rem)] overflow-auto px-3 pb-2 font-mono text-xs">
          {state.log.map(e => {
            const sourceColor =
              e.source === 'PLUGIN' ? 'text-amber-400'
              : e.source === 'WEB' ? 'text-sky-400'
              : 'text-neutral-400';
            const actorLabel =
              e.actorKind === 'ADMIN' ? 'admin'
              : e.actorProfileId ?? 'system';
            const actorColor =
              e.actorKind === 'ADMIN' ? 'text-fuchsia-400' : 'text-neutral-300';
            return (
              <li key={e.id} className="flex gap-2 py-0.5">
                <span className="w-20 shrink-0 opacity-50">
                  {new Date(e.ts).toLocaleTimeString()}
                </span>
                <span className={`w-16 shrink-0 ${sourceColor}`}>[{e.source}]</span>
                <span className={`w-20 shrink-0 ${actorColor}`}>{actorLabel}</span>
                <span className="flex-1 truncate">{e.message}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
