import { create } from 'zustand';
import type { Team, Tier } from '../types';

interface UIStore {
  disableMode: { team: Team; tier: Tier } | null;
  setDisableMode: (v: UIStore['disableMode']) => void;
}
export const useUI = create<UIStore>(set => ({
  disableMode: null,
  setDisableMode: disableMode => set({ disableMode }),
}));
