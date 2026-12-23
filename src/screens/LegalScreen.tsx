import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/src/components/ui/Text';
import { Header } from '@/src/components/wallet/Header';
import { t, useT } from '@/src/i18n';
import { useWalletTheme } from '@/src/store/wallet-theme-store';

type Section = { title: string; body: string };

// Draft wording. It describes what the app does today; a lawyer must review both texts before
// launch. Then remove the draft notice below. Keep src/i18n/ar.ts in step.
function termsSections(): Section[] {
  return [
    {
      title: t('Your account'),
      body: t(
        'Use your real name and an email address you control. Keep your password and payment PIN to yourself: anyone who has them can use your wallet.'
      ),
    },
    {
      title: t('Sending money'),
      body: t(
        'Transfers arrive right away and Qirsh cannot undo them. Check the name and wallet ID before you confirm. Sending limits apply.'
      ),
    },
    {
      title: t('Adding money'),
      body: t(
        'Card and mobile wallet payments are handled by Paymob. If a top-up is refunded, the amount is taken back out of your wallet.'
      ),
    },
    {
      title: t('Asking for money'),
      body: t(
        'Only ask people you know, for money they expect to pay. They can decline or block your requests.'
      ),
    },
    {
      title: t('Fair use'),
      body: t(
        'Do not use Qirsh for fraud, for anything illegal, or to pretend to be someone else.'
      ),
    },
    {
      title: t('Closing your account'),
      body: t(
        'You can delete your account in Settings once your balance is zero. This cannot be undone.'
      ),
    },
  ];
}

function privacySections(): Section[] {
  return [
    {
      title: t('What Qirsh stores'),
      body: t(
        'Your name, email, wallet ID and optional photo; your balance, transactions, top-ups and notes; your budgets, categories, contacts, money requests and the people you block. If alerts are on, your phone’s notification address.'
      ),
    },
    {
      title: t('How your PIN is kept'),
      body: t(
        'The server keeps only a scrambled form of your payment PIN. If you turn on fingerprint or Face ID payments, the PIN is also saved in your phone’s secure storage. Your fingerprint or face never leaves your phone.'
      ),
    },
    {
      title: t('What other people see'),
      body: t(
        'Someone who enters your exact wallet ID or email sees your name and wallet ID. People you send money to or ask for money see your name, the amount and your note.'
      ),
    },
    {
      title: t('Services Qirsh uses'),
      body: t(
        'Supabase stores your data. Paymob gets your name and email when you add money. If alerts are on, Expo, Apple and Google deliver them. When crash reporting is set up, Sentry receives error and performance reports with your user ID but not your name or email. The web app downloads its QR code reader from jsDelivr.'
      ),
    },
    {
      title: t('Camera and photos'),
      body: t(
        'The camera is used to scan QR codes and nothing is recorded. Only a photo you choose as your profile picture is uploaded. Anyone who has the link to that picture can open it.'
      ),
    },
    {
      title: t('Deleting your data'),
      body: t(
        'Deleting your account in Settings removes your data from Qirsh. People you paid, or who paid you, keep their own records of those payments, including your name.'
      ),
    },
  ];
}

/** Terms of Service, or the Privacy Policy with ?doc=privacy. Readable without signing in. */
export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  const { palette } = useWalletTheme();
  useT();
  const privacy = doc === 'privacy';
  const sections = privacy ? privacySections() : termsSections();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={privacy ? t('Privacy Policy') : t('Terms of Service')} showBack />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.draft, { backgroundColor: palette.muted }]}>
          <Text style={[styles.body, { color: palette.foreground }]}>
            {t('Draft: this text has not been reviewed by a lawyer yet.')}
          </Text>
        </View>
        {sections.map((s) => (
          <View key={s.title} style={styles.section}>
            <Text style={[styles.title, { color: palette.foreground }]} accessibilityRole="header">
              {s.title}
            </Text>
            <Text style={[styles.body, { color: palette.mutedForeground }]}>{s.body}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 40, gap: 20 },
  draft: { borderRadius: 16, padding: 14 },
  section: { gap: 6 },
  title: { fontSize: 16, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 22 },
});
