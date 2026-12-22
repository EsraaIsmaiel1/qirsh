import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/src/components/ui/Text';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { Header } from '@/src/components/wallet/Header';
import { ErrorState, LoadingState } from '@/src/components/wallet/States';
import { useProfile, useWallet } from '@/src/hooks/use-wallet-data';
import { walletErrorMessage } from '@/src/services/wallet-api';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { useT } from '@/src/i18n';
import { formatMoney, parseAmountToCents, sanitizeAmountInput } from '@/src/utils/money';
import { payLink } from '@/src/utils/pay-link';

export default function ReceiveMoneyScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const [copied, setCopied] = useState(false);
  const profile = useProfile();
  const walletTag = profile.data?.walletTag ?? '';
  const WALLET_ADDRESS = walletTag ? `@${walletTag}` : '';
  const currency = useWallet().data?.currency ?? 'EGP';
  const [amount, setAmount] = useState('');
  const amountCents = parseAmountToCents(amount);
  const qrValue = payLink(walletTag, amountCents);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(WALLET_ADDRESS);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${t('Send money to my Qirsh wallet: {address}', { address: WALLET_ADDRESS })}\n${qrValue}`,
        title: 'Qirsh',
      });
    } catch {
      /* ignore */
    }
  };

  if (!walletTag) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
        <Header title={t('Receive Money')} showBack onBack={() => router.back()} />
        {profile.isError ? (
          <ErrorState message={walletErrorMessage(profile.error)} onRetry={() => profile.refetch()} />
        ) : (
          <LoadingState />
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Receive Money')} showBack onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View
          style={[styles.qrCard, { backgroundColor: palette.card, borderColor: palette.border }]}
        >
          <View style={styles.qrInner}>
            <QRCode value={qrValue} size={200} backgroundColor="#fff" color="#111" />
          </View>
          <Text style={[styles.qrHint, { color: palette.mutedForeground }]}>
            {amountCents
              ? t('Scan this QR code to send me {amount}', {
                  amount: formatMoney(amountCents, currency),
                })
              : t('Scan this QR code to send money to your wallet')}
          </Text>
          <View style={[styles.amountRow, { backgroundColor: palette.muted }]}>
            <Text style={{ color: palette.mutedForeground, fontWeight: '700' }}>{currency}</Text>
            <TextInput
              value={amount}
              onChangeText={(text) => setAmount(sanitizeAmountInput(text))}
              placeholder={t('Request an amount (optional)')}
              placeholderTextColor={palette.mutedForeground}
              accessibilityLabel={t('Request an amount (optional)')}
              keyboardType="decimal-pad"
              style={[styles.amountInput, { color: palette.foreground }]}
            />
          </View>
        </View>

        <View
          style={[styles.addrCard, { backgroundColor: palette.card, borderColor: palette.border }]}
        >
          <Text style={[styles.addrLabel, { color: palette.mutedForeground }]}>
            {t('Your Wallet Address')}
          </Text>
          <View style={styles.addrRow}>
            <Text
              style={[styles.addrText, { color: palette.foreground }]}
              selectable
              numberOfLines={3}
            >
              {WALLET_ADDRESS}
            </Text>
            <Pressable
              onPress={handleCopy}
              style={[styles.copyBtn, { backgroundColor: `${palette.primary}22` }]}
              accessibilityRole="button"
              accessibilityLabel={t('Copy address')}
            >
              <DynamicIcon name="copy" size={18} color={palette.primary} />
            </Pressable>
          </View>
          {copied ? (
            <Text style={[styles.copied, { color: palette.success }]}>{t('Copied to clipboard!')}</Text>
          ) : null}
        </View>

        <Pressable
          onPress={handleShare}
          style={[styles.shareBtn, { backgroundColor: palette.muted }]}
          accessibilityRole="button"
        >
          <DynamicIcon name="share" size={20} color={palette.foreground} />
          <Text style={[styles.shareText, { color: palette.foreground }]}>{t('Share QR Code')}</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/(app)/requests')}
          style={[styles.shareBtn, { backgroundColor: palette.muted }]}
          accessibilityRole="button"
        >
          <DynamicIcon name="users" size={20} color={palette.foreground} />
          <Text style={[styles.shareText, { color: palette.foreground }]}>
            {t('Ask someone for money')}
          </Text>
        </Pressable>

        <View
          style={[
            styles.info,
            { backgroundColor: `${palette.primary}14`, borderColor: `${palette.primary}33` },
          ]}
        >
          <Text style={[styles.infoText, { color: palette.mutedForeground }]}>
            {t(
              'Your QR code and wallet address are safe to share. Anyone can use them to send you money instantly.'
            )}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  body: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 32 },
  qrCard: {
    borderRadius: 24,
    padding: 24,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    marginBottom: 16,
  },
  qrInner: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  qrHint: { fontSize: 13, textAlign: 'center' },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: 10,
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: 48,
    marginTop: 16,
  },
  amountInput: { flex: 1, fontSize: 15, padding: 0 },
  addrCard: {
    borderRadius: 24,
    padding: 20,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 16,
  },
  addrLabel: { fontSize: 13, marginBottom: 8 },
  addrRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  addrText: { flex: 1, fontFamily: 'monospace', fontSize: 14, fontWeight: '600' },
  copyBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copied: { fontSize: 12, marginTop: 8, fontWeight: '600' },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 16,
    marginBottom: 16,
  },
  shareText: { fontSize: 16, fontWeight: '700' },
  info: {
    padding: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  infoText: { fontSize: 12, textAlign: 'center', lineHeight: 18 },
});
