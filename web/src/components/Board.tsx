import { useState } from 'react';
import type { Board as BoardT, GameState, ProfileId } from '../types';
import { api } from '../api/client';
import { useUI } from '../state/ui';

const STATE_CLS: Record<import('../types').CellState, string> = {
  ACTIVE:    'bg-neutral-800 hover:bg-neutral-700',
  COMPLETED: 'bg-green-700/80 text-white',
  DISABLED:  'bg-neutral-700/40 text-neutral-500 line-through cursor-not-allowed',
  SCORED:    'bg-neutral-700/40 text-neutral-500 cursor-not-allowed',
};

function ConfirmSkip({
  taskName,
  onConfirm,
  onCancel,
}: {
  taskName: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60">
      <div className="w-80 rounded-xl bg-neutral-900 p-6 ring-1 ring-neutral-700 shadow-xl">
        <p className="mb-4 text-sm font-semibold">
          Skip &ldquo;{taskName}&rdquo;?
        </p>
        <div className="flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded border border-neutral-600 px-4 py-1.5 text-sm transition-colors hover:bg-neutral-800"
          >
            No, cancel
          </button>
          <button
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            onClick={onConfirm}
            className="rounded bg-amber-600 px-4 py-1.5 text-sm font-semibold transition-colors hover:bg-amber-500 active:scale-[.98]"
          >
            Yes
          </button>
        </div>
      </div>
    </div>
  );
}

export function Board({
  board,
  state,
  canAct,
  profileId,
  mode = 'toggle',
  ring,
}: {
  board: BoardT;
  state: GameState;
  canAct: boolean;
  profileId: ProfileId;
  mode?: 'toggle' | 'disable';
  ring?: boolean;
}) {
  const setDisableMode = useUI(s => s.setDisableMode);
  const [pendingSkip, setPendingSkip] = useState<{ cellIndex: number; taskName: string } | null>(null);

  const byId = new Map(state.tasks.map(t => [t.id, t]));

  const poolStates = new Map<number, { red: string; green: string }>();
  for (const p of state.pool) {
    for (const e of p.entries) {
      poolStates.set(e.taskId, { red: e.redState, green: e.greenState });
    }
  }

  const handleCellClick = async (cellIndex: number, cellState: string, taskId: number) => {
    if (mode === 'disable') {
      if (cellState === 'DISABLED' || cellState === 'SCORED') return;
      const task = byId.get(taskId);
      setPendingSkip({ cellIndex, taskName: task?.name ?? `#${taskId}` });
      return;
    }
    if (!canAct || cellState === 'DISABLED' || cellState === 'SCORED') return;
    await api.progress(profileId, taskId, cellState !== 'COMPLETED');
  };

  const confirmSkip = async () => {
    if (!pendingSkip) return;
    await api.disableCell(profileId, board.tier, pendingSkip.cellIndex);
    setDisableMode(null);
    setPendingSkip(null);
  };

  const cancelSkip = () => {
    setPendingSkip(null);
  };

  return (
    <>
      {pendingSkip && (
        <ConfirmSkip
          taskName={pendingSkip.taskName}
          onConfirm={confirmSkip}
          onCancel={cancelSkip}
        />
      )}
      <div
        className={`grid gap-1 ${ring ? 'rounded-md ring-2 ring-amber-400' : ''}`}
        style={{ gridTemplateColumns: `repeat(${board.size}, minmax(0, 1fr))` }}
      >
        {board.cells.map((cell, i) => {
          const task = byId.get(cell.taskId);
          const isLocked = cell.state === 'DISABLED' || cell.state === 'SCORED';

          let clickable: boolean;
          if (mode === 'disable') {
            clickable = !isLocked;
          } else {
            clickable = canAct && !isLocked;
          }

          const ps = poolStates.get(cell.taskId);
          const bothCompleted = cell.state === 'COMPLETED' && ps?.red === 'COMPLETED' && ps?.green === 'COMPLETED';
          const stateCls = bothCompleted
            ? 'bg-sky-700/80 text-white'
            : STATE_CLS[cell.state];

          const overlayIcon =
            cell.state === 'SCORED'   ? '🔒' :
            cell.state === 'DISABLED' ? '↪'  : null;
          const overlayTitle =
            cell.state === 'SCORED'   ? 'Scored — completed as part of a winning line' :
            cell.state === 'DISABLED' ? 'Skipped — not in play' : undefined;

          return (
            <button
              key={`${board.team}-${board.tier}-${i}`}
              onClick={() => void handleCellClick(i, cell.state, cell.taskId)}
              disabled={!clickable}
              title={overlayTitle ?? task?.description ?? `Task #${cell.taskId}`}
              className={`relative h-24 rounded-md p-1 text-[11px] leading-tight ring-1 ring-black/20 transition-colors ${
                stateCls
              } ${
                mode === 'disable' && !isLocked
                  ? 'cursor-pointer hover:ring-2 hover:ring-amber-400'
                  : ''
              } ${
                mode === 'toggle' && !canAct && !isLocked
                  ? 'cursor-not-allowed opacity-80'
                  : ''
              }`}
            >
              <div className="line-clamp-4">{task?.name ?? `#${cell.taskId}`}</div>
              {overlayIcon && (
                <span className="pointer-events-none absolute right-1 top-1 text-sm">{overlayIcon}</span>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}
