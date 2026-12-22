import { Redirect, Stack, useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { AppLock } from '@/src/components/AppLock';
import { useWalletRealtime } from '@/src/hooks/use-wallet-data';
import { useLanguageStore } from '@/src/i18n';
import {
  onNotificationOpen,
  registerPushToken,
  unregisterPushToken,
} from '@/src/services/notifications';
import { usePrefs, usePrefsSync } from '@/src/store/prefs-store';
import { useSession } from '@/src/store/session-store';

/** A pay link opened while signed out. Lives outside the layout, which unmounts during sign-in. */
let waitingPayLink: { to: string; amount?: string } | null = null;

export default function AppLayout() {
  const { isReady, isSignedIn, needsMfa } = useSession();
  useWalletRealtime();
  usePrefsSync();
  const { notificationsEnabled } = usePrefs();
  const lang = useLanguageStore((s) => s.lang);

  // Push for a closed app follows the "Money alerts" setting and the app language.
  useEffect(() => {
    if (!isSignedIn) return;
    void (notificationsEnabled ? registerPushToken() : unregisterPushToken());
  }, [isSignedIn, notificationsEnabled, lang]);

  // Tapping a notification opens that transaction, or the money requests.
  const router = useRouter();
  useEffect(() => {
    if (!isSignedIn) return;
    return onNotificationOpen(({ transactionId }) =>
      router.push(
        transactionId
          ? { pathname: '/(app)/transaction-detail/[id]', params: { id: transactionId } }
          : '/(app)/requests'
      )
    );
  }, [isSignedIn, router]);

  // Signing in lands on Home, so go on to the pay link from there.
  const pathname = usePathname();
  const { to, amount } = useGlobalSearchParams<{ to?: string; amount?: string }>();
  useEffect(() => {
    if (!isReady) return;
    if (!isSignedIn) {
      if (pathname === '/send' && to) waitingPayLink = { to, amount };
    } else if (waitingPayLink && pathname === '/home') {
      // Push before clearing: React Compiler inlines a local copy of a module variable.
      router.push({ pathname: '/(app)/send', params: waitingPayLink });
      waitingPayLink = null;
    }
  }, [isReady, isSignedIn, pathname, to, amount, router]);

  if (!isReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!isSignedIn) {
    return <Redirect href={needsMfa ? '/(auth)/two-factor' : '/(auth)/login'} />;
  }

  return (
    <AppLock>
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="send" />
        <Stack.Screen name="receive" />
        <Stack.Screen name="scan" />
        <Stack.Screen name="requests" />
        <Stack.Screen name="add-expense" />
        <Stack.Screen name="add-money" />
        <Stack.Screen name="transaction-detail/[id]" />
        <Stack.Screen name="category/[id]" />
        <Stack.Screen name="change-pin" />
        <Stack.Screen name="two-factor-setup" />
        <Stack.Screen name="change-email" />
        <Stack.Screen name="edit-profile" />
        <Stack.Screen name="budgets" />
        <Stack.Screen name="contacts" />
        <Stack.Screen name="statements" />
        <Stack.Screen name="notifications" />
      </Stack>
    </AppLock>
  );
}
