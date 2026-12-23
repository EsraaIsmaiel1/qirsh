import { Redirect, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/src/components/ui/Text';
import { PinPad } from '@/src/components/wallet/PinPad';
import { useT } from '@/src/i18n';
import { authErrorMessage, useSession } from '@/src/store/session-store';
import { useWalletTheme } from '@/src/store/wallet-theme-store';

/** Second sign-in step for accounts with an authenticator app. */
export default function TwoFactorCodeScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const { verifyMfa, signOut, session, isReady } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Remounts the pad so a wrong code clears it.
  const [attempt, setAttempt] = useState(0);

  const submit = async (code: string) => {
    setBusy(true);
    setError(null);
    try {
      await verifyMfa(code);
      router.replace('/(app)/(tabs)/home');
    } catch (e) {
      setError(
        /invalid|expired/i.test(e instanceof Error ? e.message : '')
          ? t('That code is wrong or expired. Try the current one.')
          : authErrorMessage(e)
      );
      setAttempt((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  const switchAccount = async () => {
    await signOut();
    router.replace('/(auth)/login');
  };

  // Only reachable after a password sign-in; otherwise there is nothing to verify.
  if (isReady && !session) return <Redirect href="/(auth)/login" />;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <PinPad
          key={attempt}
          title={t('Enter your sign-in code')}
          subtitle={t('Open your authenticator app and enter the 6-digit code for Qirsh.')}
          error={error}
          busy={busy}
          onComplete={(code) => void submit(code)}
        />
        <Pressable
          onPress={() => void switchAccount()}
          style={styles.link}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text style={[styles.linkText, { color: palette.primary }]}>
            {t('Use a different account')}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingTop: 32, paddingBottom: 32 },
  link: { alignSelf: 'center', marginTop: 8 },
  linkText: { fontSize: 15, fontWeight: '700' },
});
