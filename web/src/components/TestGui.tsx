import type { GameState } from '../types';

export function TestGui({ state, onClose }: { state: GameState; onClose: () => void }) {
  void state;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70">
      <div className="w-[600px] rounded-xl bg-neutral-900 p-6 ring-1 ring-neutral-700">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Test GUI</h2>
          <button onClick={onClose} className="rounded bg-neutral-800 px-3 py-1">Close</button>
        </div>
        <div className="text-sm opacity-60">Admin controls land in T21.</div>
      </div>
    </div>
  );
}
