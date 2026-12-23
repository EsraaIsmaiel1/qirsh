import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { showAlert } from '@/src/components/AppAlert';
import { Text, TextInput } from '@/src/components/ui/Text';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { useRefreshWallet, useTopups } from '@/src/hooks/use-wallet-data';
import { formatDate, useT } from '@/src/i18n';
import {
  startTopup,
  topupState,
  walletErrorMessage,
  type TopupState,
} from '@/src/services/wallet-api';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { formatCents, parseAmountToCents, sanitizeAmountInput } from '@/src/utils/money';

const MIN_CENTS = 1000; // same limits as public.topup_limits()
const MAX_CENTS = 2000000;

export default function AddMoneyScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const refreshWallet = useRefreshWallet();
  const topups = useTopups();
  const stateLabel: Record<TopupState, string> = {
    pending: t('Waiting for payment'),
    abandoned: t('Not completed'),
    paid: t('Added'),
    partly_refunded: t('Partly refunded'),
    refunded: t('Refunded'),
    failed: t('Failed'),
  };
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const amountCents = parseAmountToCents(amount);
  const problem =
    amountCents == null
      ? null
      : amountCents < MIN_CENTS
        ? t('The smallest top-up is EGP 10.00.')
        : amountCents > MAX_CENTS
          ? t('The largest top-up is EGP 20,000.00.')
          : null;

  const pay = async () => {
    if (amountCents == null || problem || busy) return;
    setBusy(true);
    try {
      const returnUrl = Linking.createURL('add-money');
      const { checkoutUrl } = await startTopup(amountCents, returnUrl);
      // Paymob's page takes the payment and sends the user back to returnUrl, which closes it.
      // Only the webhook credits the balance; the success flag here just picks the message.
      const result = await WebBrowser.openAuthSessionAsync(checkoutUrl, returnUrl);
      await refreshWallet();
      const amountText = `EGP ${formatCents(amountCents)}`;
      const success =
        result.type === 'success' ? Linking.parse(result.url).queryParams?.success : null;
      if (success === 'true') {
        showAlert(
          t('Payment received'),
          t('{amount} will show in your balance in a moment.', { amount: amountText })
        );
      } else if (success === 'false') {
        showAlert(t("Payment didn't go through"), t('No money was taken. You can try again.'));
        return;
      } else {
        showAlert(
          t('Payment sent to Paymob'),
          t('If the payment went through, {amount} will show in your balance in a moment.', {
            amount: amountText,
          })
        );
      }
      router.back();
    } catch (e) {
      showAlert(t("Couldn't start the payment"), walletErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Add Money')} showBack onBack={() => !busy && router.back()} />
      <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
        <Text style={[styles.hint, { color: palette.mutedForeground }]}>
          {t('Amount to add')}
        </Text>
        <View style={styles.amountRow}>
          <Text style={[styles.currency, { color: palette.mutedForeground }]}>EGP</Text>
          <TextInput
            value={amount}
            onChangeText={(text) => setAmount(sanitizeAmountInput(text))}
            placeholder="0.00"
            placeholderTextColor={palette.mutedForeground}
            keyboardType="decimal-pad"
            autoFocus
            style={[styles.amountInput, { color: palette.primary }]}
          />
        </View>
        <Text style={[styles.note, { color: problem ? palette.error : palette.mutedForeground }]}>
          {problem ?? t('Pay by card or mobile wallet on Paymob’s secure page.')}
        </Text>
        <GradientButton
          title={t('Continue to payment')}
          onPress={() => void pay()}
          disabled={amountCents == null || !!problem}
          loading={busy}
        />

        {topups.data?.length ? (
          <View style={styles.history}>
            <Text style={[styles.historyTitle, { color: palette.foreground }]}>
              {t('Recent top-ups')}
            </Text>
            {topups.data.map((topup) => {
              const state = topupState(topup);
              const bad = state === 'failed' || state === 'abandoned';
              const refunded = state === 'refunded' || state === 'partly_refunded';
              return (
                <View
                  key={topup.id}
                  style={[styles.historyRow, { borderColor: palette.border }]}
                  accessible
                >
                  <View>
                    <Text style={[styles.historyAmount, { color: palette.foreground }]}>
                      {`${topup.currency} ${formatCents(topup.amountCents)}`}
                    </Text>
                    <Text style={[styles.historyDate, { color: palette.mutedForeground }]}>
                      {formatDate(new Date(topup.createdAt), 'MMM dd, yyyy')}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.historyState,
                      {
                        color: bad
                          ? palette.error
                          : refunded || state === 'pending'
                            ? palette.mutedForeground
                            : palette.primary,
                      },
                    ]}
                  >
                    {stateLabel[state]}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flexGrow: 1, paddingHorizontal: 17, justifyContent: 'center', paddingVertical: 40 },
  hint: { textAlign: 'center', marginBottom: 8, fontSize: 14 },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    gap: 8,
  },
  currency: { fontSize: 28, fontWeight: '800' },
  amountInput: { fontSize: 48, fontWeight: '800', minWidth: 120, textAlign: 'center', padding: 0 },
  note: { textAlign: 'center', fontSize: 14, marginBottom: 24 },
  history: { marginTop: 32 },
  historyTitle: { fontSize: 16, fontWeight: '700', marginBottom: 8 },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  historyAmount: { fontSize: 15, fontWeight: '700' },
  historyDate: { fontSize: 13, marginTop: 2 },
  historyState: { fontSize: 14, fontWeight: '600' },
});
