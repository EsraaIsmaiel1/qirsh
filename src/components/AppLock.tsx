import { useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { AppState, Platform, Pressable, StyleSheet, View } from 'react-native';

import { QirshMark } from '@/src/components/brand/QirshMark';
import { Text } from '@/src/components/ui/Text';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { useT } from '@/src/i18n';
import { confirmDeviceOwner } from '@/src/services/biometric';
import { useAppLockStore } from '@/src/store/app-lock-store';
import { usePrefs, usePrefsStore } from '@/src/store/prefs-store';
import { useSession } from '@/src/store/session-store';
import { useWalletTheme } from '@/src/store/wallet-theme-store';

/**
 * Covers the signed-in app until the phone's owner confirms, when "Lock Qirsh" is on.
 * The screens stay mounted underneath, so nothing typed is lost.
 */
export function AppLock({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const { signOut } = useSession();
  const { appLock } = usePrefs();
  const prefsReady = usePrefsStore((s) => s.ready);
  const unlocked = useAppLockStore((s) => s.unlocked);
  const unlock = useAppLockStore((s) => s.unlock);
  const handleAppState = useAppLockStore((s) => s.handleAppState);
  const asking = useRef(false);

  const locked = Platform.OS !== 'web' && prefsReady && appLock && !unlocked;
  // Until the saved setting is read, show nothing rather than flash the balance.
  const covered = locked || (Platform.OS !== 'web' && !prefsReady && !unlocked);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => handleAppState(state, Date.now()));
    return () => sub.remove();
  }, [handleAppState]);

  const ask = async () => {
    if (asking.current) return;
    asking.current = true;
    const confirmed = await confirmDeviceOwner(t('Unlock Qirsh'));
    asking.current = false;
    if (confirmed) unlock();
  };

  useEffect(() => {
    if (locked) void ask();
    // Ask once each time it locks; the button asks again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  return (
    <View style={styles.fill}>
      <View
        style={styles.fill}
        accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
      >
        {children}
      </View>
      {covered ? (
        <View style={[styles.cover, { backgroundColor: palette.background }]}>
          {locked ? (
            <>
              <QirshMark size={72} body={palette.primary} dots="#F0B341" />
              <Text style={[styles.title, { color: palette.foreground }]}>
                {t('Qirsh is locked')}
              </Text>
              <View style={styles.actions}>
                <GradientButton title={t('Unlock')} onPress={() => void ask()} />
                <Pressable
                  onPress={() => void signOut().then(() => router.replace('/(auth)/login'))}
                  style={styles.link}
                  accessibilityRole="button"
                >
                  <Text style={{ color: palette.mutedForeground }}>
                    {t('Sign in with your password instead')}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  cover: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: { fontSize: 20, fontWeight: '700', marginTop: 20, marginBottom: 32 },
  actions: { alignSelf: 'stretch', gap: 8 },
  link: { alignItems: 'center', padding: 12 },
});
