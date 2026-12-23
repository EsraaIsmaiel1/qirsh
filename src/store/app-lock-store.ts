import { create } from 'zustand';

/** Leaving the app for less than this (to copy a code, say) doesn't lock it. */
export const LOCK_AFTER_MS = 60_000;

type AppLockState = {
  /** False at launch. Set by the device check, or by signing in with the password. */
  unlocked: boolean;
  leftAt: number | null;
  unlock: () => void;
  handleAppState: (state: string, now: number) => void;
};

export const useAppLockStore = create<AppLockState>((set, get) => ({
  unlocked: false,
  leftAt: null,
  unlock: () => set({ unlocked: true }),
  handleAppState: (state, now) => {
    const { unlocked, leftAt } = get();
    if (state === 'background' && unlocked) set({ leftAt: now });
    if (state === 'active' && leftAt != null) {
      set({ leftAt: null, unlocked: unlocked && now - leftAt < LOCK_AFTER_MS });
    }
  },
}));
