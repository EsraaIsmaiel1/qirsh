import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { AuthError } from '@supabase/supabase-js';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { showAlert } from '@/src/components/AppAlert';
import { Text, TextInput } from '@/src/components/ui/Text';
import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { PinPad } from '@/src/components/wallet/PinPad';
import { ErrorState, LoadingState } from '@/src/components/wallet/States';
import { useSecurityStatus, walletKeys } from '@/src/hooks/use-wallet-data';
import { updateStoredPin } from '@/src/services/biometric';
import { pinWeaknessReason, resetPin, setPin } from '@/src/services/security-api';
import { createReauthClient } from '@/src/services/supabase';
import { WalletApiError, walletErrorMessage } from '@/src/services/wallet-api';
import { authErrorMessage, useSessionStore } from '@/src/store/session-store';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { formatDate, useT } from '@/src/i18n';

// 'password' (and 'code' with two-factor on) is the Forgot PIN path: the account
// password replaces the current PIN.
type Step = 'current' | 'password' | 'code' | 'new' | 'confirm';

export default function ChangePinScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const queryClient = useQueryClient();
  const userId = useSessionStore((s) => s.session?.user.id ?? '');
  const email = useSessionStore((s) => s.session?.user.email ?? '');
  const status = useSecurityStatus();
  const hasPin = status.data?.hasPin ?? false;

  const [stepState, setStep] = useState<Step | null>(null);
  const step: Step = stepState ?? (hasPin ? 'current' : 'new');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const reauth = useRef<ReturnType<typeof createReauthClient> | null>(null);

  const handleBack = () => {
    if (busy) return;
    setError(null);
    if (step === 'confirm') setStep('new');
    else if ((step === 'new' || step === 'password' || step === 'code') && hasPin) {
      setResetting(false);
      setPassword('');
      setStep('current');
    } else router.back();
  };

  const forgotPin = () => {
    setError(null);
    setStep('password');
  };

  // reset_pin() needs a session with a fresh password check (and the two-factor code, if
  // the account uses it). That session lives on a separate client, so the app's own
  // session stays as it is.
  const checkPassword = async () => {
    setError(null);
    setBusy(true);
    try {
      const client = createReauthClient();
      const { error: authError } = await client.auth.signInWithPassword({ email, password });
      if (authError) throw authError;
      reauth.current = client;
      setPassword('');
      setResetting(true);
      const { data: aal } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      setStep(aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2' ? 'code' : 'new');
    } catch (e) {
      setError(
        e instanceof AuthError && /invalid login credentials/i.test(e.message)
          ? t('Incorrect password.')
          : authErrorMessage(e)
      );
    } finally {
      setBusy(false);
    }
  };

  const checkCode = async (code: string) => {
    const client = reauth.current;
    if (!client) return setStep('password');
    setBusy(true);
    try {
      const { data: factors } = await client.auth.mfa.listFactors();
      const factor = factors?.totp[0];
      if (!factor) throw new Error('no_factor');
      const { error: verifyError } = await client.auth.mfa.challengeAndVerify({
        factorId: factor.id,
        code,
      });
      if (verifyError) throw verifyError;
      setStep('new');
    } catch (e) {
      setError(
        /invalid|expired/i.test(e instanceof Error ? e.message : '')
          ? t('That code is wrong or expired. Try the current one.')
          : authErrorMessage(e)
      );
    } finally {
      setBusy(false);
    }
  };

  const save = async (pin: string) => {
    setBusy(true);
    try {
      const result = resetting
        ? (await resetPin(pin, reauth.current ?? undefined), { ok: true as const })
        : await setPin(pin, hasPin ? currentPin : undefined);
      if (result.ok) {
        await updateStoredPin(userId, pin);
        await queryClient.invalidateQueries({ queryKey: walletKeys.security(userId) });
        showAlert(
          resetting ? t('PIN reset') : hasPin ? t('PIN changed') : t('PIN created'),
          hasPin
            ? t('Use your new PIN for your next payment.')
            : t('You will be asked for this PIN before every payment.')
        );
        router.back();
        return;
      }
      if (result.error === 'pin_incorrect') {
        setCurrentPin('');
        setNewPin('');
        setStep('current');
        setError(
          result.attemptsLeft === 1
            ? t('Current PIN is wrong. 1 attempt left.')
            : t('Current PIN is wrong. {count} attempts left.', { count: result.attemptsLeft })
        );
      } else if (result.error === 'pin_locked') {
        showAlert(
          t('PIN locked'),
          t('Too many wrong attempts. Try again after {time}.', {
            time: formatDate(result.lockedUntil, 'HH:mm'),
          }),
          [
            { text: t('Cancel'), style: 'cancel', onPress: () => router.back() },
            { text: t('Forgot PIN?'), onPress: forgotPin },
          ]
        );
      }
    } catch (e) {
      setNewPin('');
      // The 5-minute password window ran out: ask for the password again.
      setStep(e instanceof WalletApiError && e.code === 'reauth_required' ? 'password' : 'new');
      setError(walletErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const onComplete = (pin: string) => {
    setError(null);
    if (step === 'code') {
      void checkCode(pin);
      return;
    }
    if (step === 'current') {
      setCurrentPin(pin);
      setStep('new');
      return;
    }
    if (step === 'new') {
      const reason = pinWeaknessReason(pin);
      if (reason) {
        setError(reason);
        return;
      }
      if (hasPin && !resetting && pin === currentPin) {
        setError(t('Your new PIN must be different from the current one.'));
        return;
      }
      setNewPin(pin);
      setStep('confirm');
      return;
    }
    if (pin !== newPin) {
      setNewPin('');
      setStep('new');
      setError(t("PINs didn't match. Please choose your new PIN again."));
      return;
    }
    void save(pin);
  };

  const title =
    step === 'current'
      ? t('Enter current PIN')
      : step === 'password'
        ? t('Forgot your PIN?')
        : step === 'code'
        ? t('Enter your sign-in code')
        : step === 'new'
        ? hasPin
          ? t('Choose a new PIN')
          : t('Create your payment PIN')
        : t('Confirm your PIN');
  const subtitle =
    step === 'current'
      ? t('To change your PIN, first confirm the one you use now.')
      : step === 'password'
        ? t('Enter your account password to set a new PIN.')
        : step === 'code'
        ? t('Open your authenticator app and enter the 6-digit code for Qirsh.')
        : step === 'new'
        ? t('6 digits. Avoid easy ones like 123456 or your birth year.')
        : t('Enter the same 6 digits again.');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={hasPin ? t('Change PIN') : t('Set PIN')} showBack onBack={handleBack} />
      {status.isLoading ? (
        <LoadingState />
      ) : status.isError ? (
        <ErrorState message={walletErrorMessage(status.error)} onRetry={() => status.refetch()} />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {step === 'password' ? (
            <View style={styles.form}>
              <Text style={[styles.title, { color: palette.foreground }]}>{title}</Text>
              <Text style={[styles.subtitle, { color: palette.mutedForeground }]}>{subtitle}</Text>
              <Text style={[styles.label, { color: palette.foreground }]}>{t('Password')}</Text>
              <View style={[styles.inputRow, { backgroundColor: palette.muted }]}>
                <DynamicIcon name="lock" size={20} color={palette.mutedForeground} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder={t('Enter your password')}
                  placeholderTextColor={palette.mutedForeground}
                  secureTextEntry={!showPassword}
                  autoFocus
                  onSubmitEditing={() => password && void checkPassword()}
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
              {error ? (
                <Text style={[styles.error, { color: palette.error }]}>{error}</Text>
              ) : null}
              <GradientButton
                title={t('Continue')}
                onPress={() => void checkPassword()}
                disabled={!password}
                loading={busy}
                style={styles.cta}
              />
            </View>
          ) : (
            <>
              <PinPad
                key={step}
                title={title}
                subtitle={subtitle}
                error={error}
                busy={busy}
                onComplete={onComplete}
              />
              {step === 'current' ? (
                <Pressable
                  onPress={forgotPin}
                  hitSlop={8}
                  accessibilityRole="button"
                  style={styles.forgot}
                >
                  <Text style={[styles.forgotText, { color: palette.primary }]}>
                    {t('Forgot PIN?')}
                  </Text>
                </Pressable>
              ) : null}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingBottom: 32 },
  form: { paddingHorizontal: 24, paddingTop: 24 },
  title: { fontSize: 22, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 14, textAlign: 'center', marginTop: 6, marginBottom: 24 },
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
  forgot: { alignSelf: 'center', marginTop: 8 },
  forgotText: { fontSize: 15, fontWeight: '700' },
});
