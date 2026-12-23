/**
 * Per-user, per-device preferences saved in local storage
 * (the theme lives in wallet-theme-store and is saved the same way).
 */
import { storage } from '@/src/services/storage';
import { useEffect } from 'react';
import { create } from 'zustand';

import { useSessionStore } from './session-store';

export type Prefs = {
  /** Show a notification when money is received while the app is open. */
  notificationsEnabled: boolean;
  /** ISO time the notifications screen was last opened; newer activity counts as unread. */
  notificationsSeenAt: string | null;
  /** Ask for the fingerprint, face or phone passcode when the app opens. */
  appLock: boolean;
  /** Show dots instead of the balance on Home. */
  balanceHidden: boolean;
};

// Alerts are opt-in: turning them on is what asks for the OS permission.
const DEFAULT_PREFS: Prefs = {
  notificationsEnabled: false,
  notificationsSeenAt: null,
  appLock: false,
  balanceHidden: false,
};

const storageKey = (uid: string) => `qirsh_prefs_${uid}`;

type PrefsState = {
  uid: string | null;
  prefs: Prefs;
  /** False until the saved preferences have been read. */
  ready: boolean;
  load: (uid: string | null) => Promise<void>;
  update: (patch: Partial<Prefs>) => Promise<void>;
};

export const usePrefsStore = create<PrefsState>((set, get) => ({
  uid: null,
  prefs: DEFAULT_PREFS,
  ready: false,
  load: async (uid) => {
    set({ uid, prefs: DEFAULT_PREFS, ready: false });
    if (!uid) return;
    try {
      const raw = await storage.getItem(storageKey(uid));
      // Ignore the result if the user changed while we were reading.
      if (raw && get().uid === uid) {
        set({ prefs: { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Prefs>) } });
      }
    } catch {
      /* keep defaults */
    }
    if (get().uid === uid) set({ ready: true });
  },
  update: async (patch) => {
    const { uid, prefs } = get();
    const next = { ...prefs, ...patch };
    set({ prefs: next });
    if (!uid) return;
    try {
      await storage.setItem(storageKey(uid), JSON.stringify(next));
    } catch {
      /* ignore */
    }
  },
}));

/** Loads the signed-in user's preferences. Mount once inside the signed-in area. */
export function usePrefsSync() {
  const uid = useSessionStore((s) => s.session?.user.id ?? null);
  const load = usePrefsStore((s) => s.load);
  useEffect(() => {
    void load(uid);
  }, [uid, load]);
}

export function usePrefs() {
  return usePrefsStore((s) => s.prefs);
}
