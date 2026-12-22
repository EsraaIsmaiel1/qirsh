import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { showAlert } from '@/src/components/AppAlert';
import { Text, TextInput } from '@/src/components/ui/Text';
import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { useT } from '@/src/i18n';
import { supabase } from '@/src/services/supabase';
import { authErrorMessage, useSessionStore } from '@/src/store/session-store';
import { useWalletTheme } from '@/src/store/wallet-theme-store';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ChangeEmailScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const current = useSessionStore((s) => s.session?.user.email ?? '');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const next = email.trim().toLowerCase();
  const problem = !next
    ? null
    : !EMAIL.test(next)
      ? t('Enter a valid email address.')
      : next === current.toLowerCase()
        ? t('That is already your email.')
        : null;

  const submit = async () => {
    if (!next || problem || busy) return;
    setBusy(true);
    setError(null);
    // Supabase emails a confirmation link; the change (and the profile email, via a
    // database trigger) only happens once it is opened.
    const { error: updateError } = await supabase.auth.updateUser(
      { email: next },
      { emailRedirectTo: Linking.createURL('/') }
    );
    setBusy(false);
    if (updateError) {
      setError(authErrorMessage(updateError));
      return;
    }
    showAlert(
      t('Check your email'),
      t(
        'We sent a confirmation link to {email}. Your email changes once you open it. You may also get a link at your current address to approve the change.',
        { email: next }
      )
    );
    router.back();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Change email')} showBack onBack={() => router.back()} />
      <View style={styles.form}>
        <Text style={[styles.hint, { color: palette.mutedForeground }]}>
          {t('Current email: {email}', { email: current })}
        </Text>
        <Text style={[styles.label, { color: palette.foreground }]}>{t('New email')}</Text>
        <View style={[styles.inputRow, { backgroundColor: palette.muted }]}>
          <DynamicIcon name="mail" size={20} color={palette.mutedForeground} />
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="your.email@example.com"
            placeholderTextColor={palette.mutedForeground}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            autoFocus
            onSubmitEditing={() => void submit()}
            style={[styles.input, { color: palette.foreground }]}
          />
        </View>
        {problem || error ? (
          <Text style={[styles.error, { color: palette.error }]}>{problem ?? error}</Text>
        ) : null}
        <GradientButton
          title={t('Send confirmation link')}
          onPress={() => void submit()}
          disabled={!next || !!problem}
          loading={busy}
          style={styles.cta}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  form: { padding: 24 },
  hint: { fontSize: 14, marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  input: { fontSize: 16, flex: 1, padding: 0 },
  error: { fontSize: 14, fontWeight: '600', marginTop: 10 },
  cta: { width: '100%', marginTop: 24 },
});
