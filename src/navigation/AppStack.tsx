import { Redirect, Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useWalletRealtime } from '@/src/hooks/use-wallet-data';
import { useLanguageStore } from '@/src/i18n';
import {
  onNotificationOpen,
  registerPushToken,
  unregisterPushToken,
} from '@/src/services/notifications';
import { usePrefs, usePrefsSync } from '@/src/store/prefs-store';
import { useSession } from '@/src/store/session-store';

export default function AppLayout() {
  const { isReady, isSignedIn, needsMfa } = useSession();
  useWalletRealtime();
  usePrefsSync();
  const { notificationsEnabled } = usePrefs();
  const lang = useLanguageStore((s) => s.lang);

  // Push for a closed app follows the "Money received alerts" setting and the app language.
  useEffect(() => {
    if (!isSignedIn) return;
    void (notificationsEnabled ? registerPushToken() : unregisterPushToken());
  }, [isSignedIn, notificationsEnabled, lang]);

  // Tapping a "money received" notification opens that transaction.
  const router = useRouter();
  useEffect(() => {
    if (!isSignedIn) return;
    return onNotificationOpen((id) =>
      router.push({ pathname: '/(app)/transaction-detail/[id]', params: { id } })
    );
  }, [isSignedIn, router]);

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
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="send" />
      <Stack.Screen name="receive" />
      <Stack.Screen name="scan" />
      <Stack.Screen name="add-expense" />
      <Stack.Screen name="add-money" />
      <Stack.Screen name="transaction-detail/[id]" />
      <Stack.Screen name="change-pin" />
      <Stack.Screen name="two-factor-setup" />
      <Stack.Screen name="change-email" />
      <Stack.Screen name="edit-profile" />
      <Stack.Screen name="budgets" />
      <Stack.Screen name="contacts" />
      <Stack.Screen name="notifications" />
    </Stack>
  );
}
