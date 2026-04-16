import type { Board as BoardT, GameState, ProfileId } from '../types';
import { api } from '../api/client';

const STATE_CLS = {
  ACTIVE:    'bg-neutral-800 hover:bg-neutral-700',
  COMPLETED: 'bg-green-700/80 text-white',
  DISABLED:  'bg-neutral-700/40 text-neutral-500 line-through cursor-not-allowed',
} as const;

export function Board({ board, state, canAct, profileId }: {
  board: BoardT;
  state: GameState;
  canAct: boolean;
  profileId: ProfileId;
}) {
  const byId = new Map(state.tasks.map(t => [t.id, t]));

  return (
    <div
      className="grid gap-1"
      style={{ gridTemplateColumns: `repeat(${board.size}, minmax(0, 1fr))` }}
    >
      {board.cells.map((cell, i) => {
        const task = byId.get(cell.taskId);
        const disabled = !canAct || cell.state === 'DISABLED';
        const onClick = async () => {
          if (disabled) return;
          await api.progress(profileId, cell.taskId, cell.state !== 'COMPLETED');
        };
        return (
          <button
            key={`${board.team}-${board.tier}-${i}`}
            onClick={onClick}
            disabled={disabled}
            title={task?.description || `Task #${cell.taskId}`}
            className={`h-24 rounded-md p-1 text-[11px] leading-tight ring-1 ring-black/20 ${
              STATE_CLS[cell.state]
            } ${!canAct && cell.state !== 'DISABLED' ? 'cursor-not-allowed opacity-80' : ''}`}
          >
            <div className="line-clamp-4">{task?.name ?? `#${cell.taskId}`}</div>
          </button>
        );
      })}
    </div>
  );
}
