import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { showAlert } from '@/src/components/AppAlert';
import { Text } from '@/src/components/ui/Text';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { PinPad } from '@/src/components/wallet/PinPad';
import { LoadingState } from '@/src/components/wallet/States';
import { useT } from '@/src/i18n';
import { supabase } from '@/src/services/supabase';
import { authErrorMessage } from '@/src/store/session-store';
import { useWalletTheme } from '@/src/store/wallet-theme-store';

type Setup = { factorId: string; uri: string; secret: string };

/** Turn two-factor sign-in (an authenticator app code) on or off. */
export default function TwoFactorScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const [factorId, setFactorId] = useState<string | null | undefined>(undefined);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    void supabase.auth.mfa.listFactors().then(({ data, error: listError }) => {
      if (!alive) return;
      if (listError) setError(authErrorMessage(listError));
      setFactorId(data?.totp[0]?.id ?? null);
    });
    return () => {
      alive = false;
    };
  }, []);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      // A setup left half-done blocks a new one, so clear it first.
      const { data: all } = await supabase.auth.mfa.listFactors();
      for (const f of all?.all ?? []) {
        if (f.factor_type === 'totp' && f.status !== 'verified') {
          await supabase.auth.mfa.unenroll({ factorId: f.id });
        }
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Qirsh',
      });
      if (enrollError) throw enrollError;
      setSetup({ factorId: data.id, uri: data.totp.uri, secret: data.totp.secret });
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (code: string) => {
    if (!setup) return;
    setBusy(true);
    setError(null);
    try {
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
        factorId: setup.factorId,
        code,
      });
      if (verifyError) throw verifyError;
      showAlert(
        t('Two-factor sign-in is on'),
        t('Next time you sign in, Qirsh will ask for a code from your authenticator app.')
      );
      router.back();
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

  const turnOff = () => {
    if (!factorId) return;
    showAlert(
      t('Turn off two-factor sign-in?'),
      t('Anyone with your password could then sign in without a code.'),
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Turn off'),
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            const { error: offError } = await supabase.auth.mfa.unenroll({ factorId });
            setBusy(false);
            if (offError) {
              showAlert(t('Something went wrong'), authErrorMessage(offError));
              return;
            }
            await supabase.auth.refreshSession();
            setFactorId(null);
          },
        },
      ]
    );
  };

  const copySecret = async () => {
    if (!setup) return;
    await Clipboard.setStringAsync(setup.secret);
    showAlert(t('Copied'), t('Paste this key into your authenticator app.'));
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Two-factor sign-in')} showBack onBack={() => router.back()} />
      {factorId === undefined ? (
        <LoadingState />
      ) : setup ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={[styles.body, { color: palette.mutedForeground }]}>
            {t(
              'Scan this code with an authenticator app (Google Authenticator, Microsoft Authenticator or 1Password), or add the key by hand.'
            )}
          </Text>
          <View style={styles.qr}>
            <QRCode value={setup.uri} size={180} backgroundColor="#fff" color="#111" />
          </View>
          <Pressable
            onPress={() => void copySecret()}
            style={[styles.secret, { backgroundColor: palette.muted }]}
            accessibilityRole="button"
            accessibilityLabel={t('Copy setup key')}
          >
            <Text selectable style={[styles.secretText, { color: palette.foreground }]}>
              {setup.secret}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void Linking.openURL(setup.uri)}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={[styles.link, { color: palette.primary }]}>
              {t('Open in authenticator app on this phone')}
            </Text>
          </Pressable>
          <PinPad
            key={attempt}
            title={t('Enter the 6-digit code')}
            subtitle={t('From your authenticator app, to finish setting it up.')}
            error={error}
            busy={busy}
            onComplete={(code) => void confirm(code)}
          />
        </ScrollView>
      ) : (
        <View style={styles.center}>
          <Text style={[styles.status, { color: palette.foreground }]}>
            {factorId ? t('Two-factor sign-in is on') : t('Two-factor sign-in is off')}
          </Text>
          <Text style={[styles.body, { color: palette.mutedForeground }]}>
            {t(
              'With it on, signing in and paying also need a code from an authenticator app, so your password alone is not enough.'
            )}
          </Text>
          {error ? <Text style={[styles.error, { color: palette.error }]}>{error}</Text> : null}
          {factorId ? (
            <GradientButton title={t('Turn off')} variant="error" onPress={turnOff} loading={busy} />
          ) : (
            <GradientButton title={t('Set up')} onPress={() => void start()} loading={busy} />
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 24, paddingBottom: 40 },
  center: { flex: 1, padding: 24, justifyContent: 'center' },
  status: { fontSize: 20, fontWeight: '800', textAlign: 'center', marginBottom: 12 },
  body: { fontSize: 14, lineHeight: 21, textAlign: 'center', marginBottom: 20 },
  error: { fontSize: 14, fontWeight: '600', textAlign: 'center', marginBottom: 16 },
  qr: { alignSelf: 'center', padding: 12, backgroundColor: '#fff', borderRadius: 16 },
  secret: { marginTop: 16, padding: 12, borderRadius: 12 },
  secretText: { fontSize: 14, textAlign: 'center', letterSpacing: 1 },
  link: { textAlign: 'center', fontSize: 14, fontWeight: '700', marginTop: 12, marginBottom: 8 },
});
