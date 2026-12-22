/**
 * Opened from the password-reset email (qirsh://reset-password#access_token=…).
 * The link carries a short-lived recovery session; we restore it, then let the
 * user choose a new password.
 */
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, TextInput } from '@/src/components/ui/Text';
import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { LoadingState } from '@/src/components/wallet/States';
import { supabase } from '@/src/services/supabase';
import { authErrorMessage, useSession } from '@/src/store/session-store';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { t, useT } from '@/src/i18n';

const MIN_PASSWORD = 8;

type LinkState =
  | { kind: 'checking' }
  | { kind: 'ready' }
  | { kind: 'invalid'; message: string };

/** Reads both the query string and the #fragment (Supabase puts tokens in the fragment). */
function linkParams(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const parts: string[] = [];
  const q = url.indexOf('?');
  const h = url.indexOf('#');
  if (q !== -1) parts.push(url.slice(q + 1, h > q ? h : undefined));
  if (h !== -1) parts.push(url.slice(h + 1));
  for (const part of parts) {
    for (const pair of part.split('&')) {
      if (!pair) continue;
      const [k, v = ''] = pair.split('=');
      try {
        out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
      } catch {
        /* skip malformed pair */
      }
    }
  }
  return out;
}

function passwordProblem(password: string, confirm: string): string | null {
  if (password.length < MIN_PASSWORD) {
    return t('Password must be at least {count} characters.', { count: MIN_PASSWORD });
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return t('Password must contain at least one letter and one number.');
  }
  if (password !== confirm) return t('Passwords do not match.');
  return null;
}

export default function ResetPasswordScreen() {
  const router = useRouter();
  const url = Linking.useURL();
  const { session, updatePassword } = useSession();
  const { palette } = useWalletTheme();
  useT();
  const [link, setLink] = useState<LinkState>({ kind: 'checking' });
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handledUrl = useRef<string | null>(null);
  const hasSession = !!session;

  useEffect(() => {
    if (url == null || handledUrl.current === url) return;
    handledUrl.current = url;
    const p = linkParams(url);

    void (async () => {
      if (p.error_description || p.error) {
        setLink({
          kind: 'invalid',
          message:
            p.error_code === 'otp_expired'
              ? t('This reset link has expired. Please request a new one.')
              : t('This reset link is not valid.'),
        });
        return;
      }
      try {
        if (p.access_token && p.refresh_token) {
          const { error: e } = await supabase.auth.setSession({
            access_token: p.access_token,
            refresh_token: p.refresh_token,
          });
          if (e) throw e;
          setLink({ kind: 'ready' });
        } else if (p.code) {
          const { error: e } = await supabase.auth.exchangeCodeForSession(p.code);
          if (e) throw e;
          setLink({ kind: 'ready' });
        } else if (hasSession) {
          // Opened while already signed in (e.g. link handled earlier): just change the password.
          setLink({ kind: 'ready' });
        } else {
          setLink({
            kind: 'invalid',
            message: t('Open the reset link from your email on this device to continue.'),
          });
        }
      } catch {
        setLink({
          kind: 'invalid',
          message: t('This reset link has expired or was already used. Please request a new one.'),
        });
      }
    })();
  }, [url, hasSession]);

  const handleSave = async () => {
    if (loading) return;
    const problem = passwordProblem(password, confirm);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await updatePassword(password);
      router.replace('/(app)/(tabs)/home');
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const goToLogin = () => router.replace('/(auth)/login');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('New password')} showBack onBack={goToLogin} />
      {link.kind === 'checking' ? (
        <LoadingState label={t('Checking your reset link…')} />
      ) : link.kind === 'invalid' ? (
        <View style={styles.scroll}>
          <View style={[styles.iconWrap, { backgroundColor: palette.errorLight }]}>
            <DynamicIcon name="alert-circle" size={32} color={palette.error} />
          </View>
          <Text style={[styles.h2, { color: palette.foreground }]}>{t('Link not valid')}</Text>
          <Text style={[styles.muted, { color: palette.mutedForeground }]}>{link.message}</Text>
          <GradientButton
            title={t('Request a new link')}
            onPress={() => router.replace('/(auth)/forgot-password')}
          />
          <Text
            onPress={goToLogin}
            style={[styles.link, { color: palette.primary }]}
            accessibilityRole="button"
          >
            {t('Back to sign in')}
          </Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={[styles.iconWrap, { backgroundColor: `${palette.primary}1f` }]}>
              <DynamicIcon name="lock" size={32} color={palette.primary} />
            </View>
            <Text style={[styles.h2, { color: palette.foreground }]}>{t('Choose a new password')}</Text>
            <Text style={[styles.muted, { color: palette.mutedForeground }]}>
              {t('At least {count} characters, with a letter and a number.', { count: MIN_PASSWORD })}
            </Text>

            <Text style={[styles.label, { color: palette.foreground }]}>{t('New password')}</Text>
            <View style={[styles.inputRow, { backgroundColor: palette.muted }]}>
              <DynamicIcon name="lock" size={20} color={palette.mutedForeground} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder={t('New password')}
                placeholderTextColor={palette.mutedForeground}
                secureTextEntry={!showPassword}
                autoComplete="new-password"
                style={[styles.input, { color: palette.foreground }]}
              />
              <Pressable
                onPress={() => setShowPassword(!showPassword)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? t('Hide password') : t('Show password')}
              >
                <DynamicIcon
                  name={showPassword ? 'eye-off' : 'eye'}
                  size={20}
                  color={palette.mutedForeground}
                />
              </Pressable>
            </View>

            <Text style={[styles.label, { color: palette.foreground }]}>{t('Confirm password')}</Text>
            <View style={[styles.inputRow, { backgroundColor: palette.muted }]}>
              <DynamicIcon name="lock" size={20} color={palette.mutedForeground} />
              <TextInput
                value={confirm}
                onChangeText={setConfirm}
                placeholder={t('Repeat new password')}
                placeholderTextColor={palette.mutedForeground}
                secureTextEntry={!showPassword}
                autoComplete="new-password"
                returnKeyType="done"
                onSubmitEditing={handleSave}
                style={[styles.input, { color: palette.foreground }]}
              />
            </View>

            {error ? (
              <Text style={[styles.error, { color: palette.error }]} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}

            <GradientButton
              title={loading ? t('Saving...') : t('Save new password')}
              onPress={handleSave}
              loading={loading}
              disabled={!password || !confirm}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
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
