import { AuthError, type Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { useEffect, type ReactNode } from 'react';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { queryClient } from '../services/query-client';
import { setMonitoringUser } from '../services/monitoring';
import { unregisterPushToken } from '../services/notifications';
import { supabase } from '../services/supabase';
import { useAppLockStore } from './app-lock-store';
import { t } from '@/src/i18n';

export type SignUpResult = {
  /** True when Supabase requires the user to confirm their email before a session exists. */
  needsEmailConfirmation: boolean;
};

type SessionState = {
  isReady: boolean;
  /** Signed in and past two-factor, if the account uses it. */
  isSignedIn: boolean;
  /** Password accepted, but the account's two-factor code is still needed. */
  needsMfa: boolean;
  session: Session | null;
  hydrate: () => Promise<void>;
  /** Resolves needsMfa: true when the two-factor screen must come next. */
  signIn: (email: string, password: string) => Promise<{ needsMfa: boolean }>;
  /** Checks a code from the authenticator app and finishes signing in. */
  verifyMfa: (code: string) => Promise<void>;
  signUp: (fullName: string, email: string, password: string) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  /** Emails a link that opens the reset-password screen. */
  requestPasswordReset: (email: string) => Promise<void>;
  /** Sets a new password for the signed-in (or recovering) user. */
  updatePassword: (password: string) => Promise<void>;
};

/** Where the reset email sends people: qirsh://reset-password on device, /reset-password on web. */
export function passwordResetRedirectUrl(): string {
  return Linking.createURL('reset-password');
}

/** Turns Supabase auth errors into short messages that are safe to show the user. */
export function authErrorMessage(error: unknown): string {
  if (error instanceof AuthError) {
    const msg = error.message.toLowerCase();
    if (msg.includes('invalid login credentials')) return t('Incorrect email or password.');
    if (msg.includes('email not confirmed')) return t('Please confirm your email before signing in.');
    if (msg.includes('already registered')) return t('An account with this email already exists.');
    if (msg.includes('password')) return error.message;
    if (error.status === 429) return t('Too many attempts. Please wait a moment and try again.');
    return error.message;
  }
  if (error instanceof Error && /network|fetch/i.test(error.message)) {
    return t('Network error. Check your connection and try again.');
  }
  return t('Something went wrong. Please try again.');
}

/** A session counts as signed in only once it has passed two-factor (when the user has it on). */
async function sessionState(session: Session | null) {
  setMonitoringUser(session?.user.id ?? null);
  if (!session) return { session: null, isSignedIn: false, needsMfa: false };
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const needsMfa = data?.nextLevel === 'aal2' && data.currentLevel !== 'aal2';
  return { session, isSignedIn: !needsMfa, needsMfa };
}

export const useSessionStore = create<SessionState>((set) => ({
  isReady: false,
  isSignedIn: false,
  needsMfa: false,
  session: null,
  hydrate: async () => {
    try {
      const { data } = await supabase.auth.getSession();
      set({ ...(await sessionState(data.session)), isReady: true });
    } catch {
      set({ session: null, isSignedIn: false, needsMfa: false, isReady: true });
    }
  },
  signIn: async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
    // The password was just typed, so don't ask for the fingerprint as well.
    useAppLockStore.getState().unlock();
    const next = await sessionState(data.session);
    set(next);
    return { needsMfa: next.needsMfa };
  },
  verifyMfa: async (code) => {
    const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) throw listError;
    const factor = factors.totp[0];
    if (!factor) throw new Error('No authenticator app is set up for this account.');
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    if (error) throw error;
    const { data } = await supabase.auth.getSession();
    set(await sessionState(data.session));
  },
  signUp: async (fullName, email, password) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      // Read by the handle_new_user() trigger to create the profile + wallet.
      options: { data: { full_name: fullName.trim() } },
    });
    if (error) throw error;
    // With "Confirm email" on, Supabase returns a user but no session.
    set({ session: data.session, isSignedIn: !!data.session, needsMfa: false });
    return { needsEmailConfirmation: !data.session };
  },
  signOut: async () => {
    // Still signed in here, so the server lets us remove this phone's push token.
    await unregisterPushToken();
    await supabase.auth.signOut();
    // Don't leave the previous user's balance/transactions in memory.
    queryClient.clear();
    set({ session: null, isSignedIn: false, needsMfa: false });
  },
  requestPasswordReset: async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: passwordResetRedirectUrl(),
    });
    if (error) throw error;
  },
  updatePassword: async (password) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
  },
}));

export function SessionProvider({ children }: { children: ReactNode }) {
  const hydrate = useSessionStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) queryClient.clear();
      // Supabase calls inside this callback can deadlock, so check two-factor right after it.
      setTimeout(() => {
        void sessionState(session).then((next) => useSessionStore.setState(next));
      }, 0);
    });

    return () => listener.subscription.unsubscribe();
  }, [hydrate]);

  return <>{children}</>;
}

export function useSession() {
  return useSessionStore(
    useShallow((s) => ({
      isReady: s.isReady,
      isSignedIn: s.isSignedIn,
      needsMfa: s.needsMfa,
      session: s.session,
      signIn: s.signIn,
      verifyMfa: s.verifyMfa,
      signUp: s.signUp,
      signOut: s.signOut,
      requestPasswordReset: s.requestPasswordReset,
      updatePassword: s.updatePassword,
    }))
  );
}
