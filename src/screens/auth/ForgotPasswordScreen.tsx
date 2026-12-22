import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, TextInput } from '@/src/components/ui/Text';
import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { authErrorMessage, useSession } from '@/src/store/session-store';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { useT } from '@/src/i18n';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const { requestPasswordReset } = useSession();
  const { palette } = useWalletTheme();
  const t = useT();
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const valid = EMAIL_RE.test(email.trim());

  const handleSend = async () => {
    if (loading || !valid) return;
    setError(null);
    setLoading(true);
    try {
      await requestPasswordReset(email);
      setSentTo(email.trim().toLowerCase());
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Reset password')} showBack />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={[styles.iconWrap, { backgroundColor: `${palette.primary}1f` }]}>
            <DynamicIcon name={sentTo ? 'mail' : 'lock'} size={32} color={palette.primary} />
          </View>

          {sentTo ? (
            <>
              <Text style={[styles.h2, { color: palette.foreground }]}>{t('Check your email')}</Text>
              <Text style={[styles.muted, { color: palette.mutedForeground }]}>
                {t(
                  'If an account exists for {email}, we sent a link to reset your password. Open it on this device to choose a new one. The link expires in an hour.',
                  { email: sentTo }
                )}
              </Text>
              <GradientButton title={t('Back to sign in')} onPress={() => router.back()} />
              <Text
                onPress={() => setSentTo(null)}
                style={[styles.link, { color: palette.primary }]}
                accessibilityRole="button"
              >
                {t('Use a different email')}
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.h2, { color: palette.foreground }]}>{t('Forgot your password?')}</Text>
              <Text style={[styles.muted, { color: palette.mutedForeground }]}>
                {t(
                  "Enter the email you signed up with and we'll send you a link to choose a new password."
                )}
              </Text>

              <Text style={[styles.label, { color: palette.foreground }]}>{t('Email')}</Text>
              <View style={[styles.inputRow, { backgroundColor: palette.muted }]}>
                <DynamicIcon name="mail" size={20} color={palette.mutedForeground} />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="your.email@example.com"
                  placeholderTextColor={palette.mutedForeground}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  returnKeyType="send"
                  onSubmitEditing={handleSend}
                  style={[styles.input, { color: palette.foreground }]}
                />
              </View>

              {error ? (
                <Text style={[styles.error, { color: palette.error }]} accessibilityRole="alert">
                  {error}
                </Text>
              ) : null}

              <GradientButton
                title={loading ? t('Sending...') : t('Send reset link')}
                onPress={handleSend}
                loading={loading}
                disabled={!valid}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingTop: 32, paddingBottom: 32 },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  h2: { fontSize: 24, fontWeight: '800', marginBottom: 8 },
  muted: { fontSize: 14, lineHeight: 21, marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 16,
  },
  input: { fontSize: 16, flex: 1, padding: 0 },
  error: { fontSize: 14, fontWeight: '600', marginBottom: 12, textAlign: 'center' },
  link: { textAlign: 'center', fontWeight: '700', fontSize: 14, marginTop: 20 },
});
