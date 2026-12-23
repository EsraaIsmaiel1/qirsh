import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text, TextInput } from '@/src/components/ui/Text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { QirshMark } from '@/src/components/brand/QirshMark';
import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { authErrorMessage, useSession } from '@/src/store/session-store';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { LanguageToggle } from '@/src/components/LanguageToggle';
import { useT } from '@/src/i18n';
import { gradientStyle } from '@/src/utils/wallet-theme';

export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useSession();
  const { palette } = useWalletTheme();
  const t = useT();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const { needsMfa } = await signIn(email, password);
      router.replace(needsMfa ? '/(auth)/two-factor' : '/(app)/(tabs)/home');
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.hero, gradientStyle(palette.gradientStart, palette.gradientEnd)]}>
            <View style={styles.heroIcon}>
              <QirshMark size={64} body="#FAF6EC" dots="#F0B341" />
            </View>
            <Text style={styles.heroTitle}>Qirsh</Text>
            <Text style={styles.heroSub}>Every qirsh counts · كل قرش بيفرق</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.langRow}>
              <LanguageToggle color={palette.primary} />
            </View>
            <Text style={[styles.h2, { color: palette.foreground }]}>{t('Welcome Back')}</Text>
            <Text style={[styles.muted, { color: palette.mutedForeground }]}>
              {t('Sign in to continue to your account')}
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
                style={[styles.input, { color: palette.foreground }]}
              />
            </View>

            <Text style={[styles.label, { color: palette.foreground }]}>{t('Password')}</Text>
            <View style={[styles.inputRow, { backgroundColor: palette.muted }]}>
              <DynamicIcon name="lock" size={20} color={palette.mutedForeground} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder={t('Enter your password')}
                placeholderTextColor={palette.mutedForeground}
                secureTextEntry={!showPassword}
                style={[styles.input, { color: palette.foreground, flex: 1 }]}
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

            <Pressable
              style={styles.forgot}
              hitSlop={8}
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/(auth)/forgot-password',
                  params: email.trim() ? { email: email.trim() } : {},
                })
              }
            >
              <Text style={{ color: palette.primary, fontWeight: '600', fontSize: 14 }}>
                {t('Forgot Password?')}
              </Text>
            </Pressable>

            {error ? (
              <Text style={[styles.error, { color: palette.error }]} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}

            <GradientButton
              title={loading ? t('Signing in...') : t('Sign In')}
              onPress={handleLogin}
              loading={loading}
              disabled={!email.trim() || !password}
            />

            <View style={styles.signupRow}>
              <Text style={{ color: palette.mutedForeground, fontSize: 14 }}>
                {t("Don't have an account?")}{' '}
              </Text>
              <Pressable onPress={() => router.push('/(auth)/register')} accessibilityRole="button">
                <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 14 }}>
                  {t('Sign Up')}
                </Text>
              </Pressable>
            </View>
            <Pressable
              onPress={() => router.push('/help')}
              style={styles.help}
              accessibilityRole="link"
            >
              <Text style={{ color: palette.mutedForeground, fontSize: 14 }}>
                {t('Need help?')}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  error: { fontSize: 14, fontWeight: '600', marginBottom: 12, textAlign: 'center' },
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: 32 },
  langRow: { alignItems: 'flex-end' },
  hero: {
    height: 220,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 16,
  },
  heroIcon: {
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroTitle: { color: '#fff', fontSize: 28, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,0.9)', fontSize: 14, marginTop: 4 },
  form: { paddingHorizontal: 24, paddingTop: 28 },
  h2: { fontSize: 24, fontWeight: '800', marginBottom: 6 },
  muted: { fontSize: 14, marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8, marginTop: 4 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 8,
  },
  input: { fontSize: 16, flex: 1, padding: 0 },
  forgot: { alignSelf: 'flex-end', marginBottom: 20, marginTop: 4 },
  help: { alignSelf: 'center', paddingVertical: 12 },
  signupRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: 24,
    alignItems: 'center',
  },
});
