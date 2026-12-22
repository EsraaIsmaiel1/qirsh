import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, TextInput } from '@/src/components/ui/Text';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { useRefreshWallet } from '@/src/hooks/use-wallet-data';
import { useT } from '@/src/i18n';
import { startTopup, walletErrorMessage } from '@/src/services/wallet-api';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { formatCents, parseAmountToCents, sanitizeAmountInput } from '@/src/utils/money';

const MIN_CENTS = 1000; // same limits as public.topup_limits()
const MAX_CENTS = 2000000;

export default function AddMoneyScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const refreshWallet = useRefreshWallet();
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
      const { checkoutUrl } = await startTopup(amountCents);
      // Paymob's page takes the card or wallet payment; its webhook credits the balance.
      await WebBrowser.openBrowserAsync(checkoutUrl);
      await refreshWallet();
      Alert.alert(
        t('Payment sent to Paymob'),
        t('If the payment went through, {amount} will show in your balance in a moment.', {
          amount: `EGP ${formatCents(amountCents)}`,
        })
      );
      router.back();
    } catch (e) {
      Alert.alert(t("Couldn't start the payment"), walletErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Add Money')} showBack onBack={() => !busy && router.back()} />
      <View style={styles.center}>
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
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, paddingHorizontal: 17, justifyContent: 'center', paddingBottom: 40 },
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
});
