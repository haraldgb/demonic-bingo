type Listener = (ev: { event: string; data: unknown }) => void;

const listeners = new Set<Listener>();

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function publish(event: string, data: unknown): void {
  for (const l of listeners) l({ event, data });
}
