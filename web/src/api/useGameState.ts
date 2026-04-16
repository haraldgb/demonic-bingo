import { useEffect, useState } from 'react';
import type { GameState, FirstCompleter } from '../types';

interface StateWithFlash extends GameState { firstCompleter?: FirstCompleter; }

export function useGameState() {
  const [state, setState] = useState<GameState | null>(null);
  const [flash, setFlash] = useState<FirstCompleter | null>(null);

  useEffect(() => {
    const es = new EventSource('/api/stream');
    const onState = (e: MessageEvent) => {
      const data = JSON.parse(e.data) as StateWithFlash;
      const { firstCompleter, ...rest } = data;
      setState(rest as GameState);
      if (firstCompleter) setFlash(firstCompleter);
    };
    es.addEventListener('state', onState);
    es.onerror = () => {
      // EventSource auto-reconnects; nothing to do.
    };
    return () => { es.removeEventListener('state', onState); es.close(); };
  }, []);

  return { state, flash, dismissFlash: () => setFlash(null) };
}
