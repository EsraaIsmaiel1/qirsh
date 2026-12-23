import React from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { showAlert } from '@/src/components/AppAlert';
import { Text } from '@/src/components/ui/Text';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { useProfile } from '@/src/hooks/use-wallet-data';
import { t, useT } from '@/src/i18n';
import { useWalletTheme } from '@/src/store/wallet-theme-store';

const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL;

function questions(): { q: string; a: string }[] {
  return [
    {
      q: t('I sent money to the wrong person'),
      a: t(
        'Transfers cannot be undone. Ask the person to send it back: open Receive, then Ask someone for money.'
      ),
    },
    {
      q: t('I forgot my payment PIN'),
      a: t(
        'Open Settings, then Change PIN, then Forgot PIN. You will confirm with your account password.'
      ),
    },
    {
      q: t('My PIN is locked'),
      a: t(
        'After 5 wrong tries it locks for 15 minutes. Wait, then try again or reset it in Settings.'
      ),
    },
    {
      q: t('Money I added is not in my balance'),
      a: t(
        'Open Add Money and look at Recent top-ups. If it still says Waiting for payment, give it a few minutes before paying again.'
      ),
    },
    {
      q: t('Someone keeps asking me for money'),
      a: t('Open Money Requests and tap Block under their request. You can unblock them there too.'),
    },
    {
      q: t('I lost my phone'),
      a: t(
        'Sign in on another device, open Settings and choose Sign out other devices. Change your PIN there, and your password with Forgot Password on the sign-in screen.'
      ),
    },
  ];
}

/** Common questions and a way to write to support. Readable without signing in. */
export default function HelpScreen() {
  const { palette } = useWalletTheme();
  useT();
  const walletTag = useProfile().data?.walletTag;

  const writeToSupport = async () => {
    const subject = encodeURIComponent(t('Help with Qirsh'));
    const body = walletTag ? `&body=${encodeURIComponent(`\n\n@${walletTag}`)}` : '';
    try {
      await Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}${body}`);
    } catch {
      showAlert(
        t('No email app found'),
        t('Write to {email} instead.', { email: SUPPORT_EMAIL ?? '' })
      );
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Help')} showBack />
      <ScrollView contentContainerStyle={styles.scroll}>
        {questions().map(({ q, a }) => (
          <View
            key={q}
            style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
          >
            <Text style={[styles.title, { color: palette.foreground }]} accessibilityRole="header">
              {q}
            </Text>
            <Text style={[styles.body, { color: palette.mutedForeground }]}>{a}</Text>
          </View>
        ))}
        {SUPPORT_EMAIL ? (
          <>
            <GradientButton title={t('Email support')} onPress={() => void writeToSupport()} />
            <Text style={[styles.note, { color: palette.mutedForeground }]} selectable>
              {t('We will never ask for your PIN or password.')} {SUPPORT_EMAIL}
            </Text>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 40, gap: 12 },
  card: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 6 },
  title: { fontSize: 15, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 21 },
  note: { fontSize: 13, textAlign: 'center', lineHeight: 20 },
});
