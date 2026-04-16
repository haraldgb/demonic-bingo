type Listener = (ev: { event: string; data: unknown }) => void;

const listeners = new Set<Listener>();

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function publish(event: string, data: unknown): void {
  for (const l of listeners) l({ event, data });
}

// ── firstCompleter TTL ────────────────────────────────────────────────────────

const TTL_MS = 3000;

export interface FirstCompleter {
  team:      string;
  taskId:    number;
  profileId: string;
  taskName:  string;
  at:        number;
}

let lastFirstCompleter: FirstCompleter | null = null;

export function setFirstCompleter(fc: Omit<FirstCompleter, 'at'>): void {
  lastFirstCompleter = { ...fc, at: Date.now() };
}

export function getFirstCompleter(): FirstCompleter | null {
  if (!lastFirstCompleter) return null;
  if (Date.now() - lastFirstCompleter.at >= TTL_MS) return null;
  return lastFirstCompleter;
}
