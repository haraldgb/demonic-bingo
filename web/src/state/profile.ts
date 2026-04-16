import { create } from 'zustand';
import type { ProfileId } from '../types';

interface ProfileStore {
  profileId: ProfileId | null;
  setProfile: (p: ProfileId | null) => void;
}

const STORAGE_KEY = 'demonicBingo.profileId';
const initial = typeof localStorage !== 'undefined'
  ? (localStorage.getItem(STORAGE_KEY) as ProfileId | null)
  : null;

export const useProfile = create<ProfileStore>(set => ({
  profileId: initial,
  setProfile: (p) => {
    set({ profileId: p });
    if (typeof localStorage !== 'undefined') {
      if (p) localStorage.setItem(STORAGE_KEY, p);
      else   localStorage.removeItem(STORAGE_KEY);
    }
  },
}));
