import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Text';

import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { usePrefs, usePrefsStore } from '@/src/store/prefs-store';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { formatCents } from '@/src/utils/money';
import { useT } from '@/src/i18n';
import { gradientStyle } from '@/src/utils/wallet-theme';

type BalanceCardProps = {
  /** undefined while loading */
  balanceCents?: number;
  currency: string;
  walletTag?: string;
};

export function BalanceCard({ balanceCents, currency, walletTag }: BalanceCardProps) {
  const { balanceHidden } = usePrefs();
  const prefsReady = usePrefsStore((s) => s.ready);
  const updatePrefs = usePrefsStore((s) => s.update);
  const visible = prefsReady && !balanceHidden;
  const { palette } = useWalletTheme();
  const t = useT();

  const formatted = balanceCents == null ? '—' : formatCents(balanceCents);

  return (
    <View style={[styles.card, gradientStyle(palette.gradientStart, palette.gradientEnd)]}>
      <View style={styles.deco1} />
      <View style={styles.deco2} />
      <View style={styles.inner}>
        <View style={styles.row}>
          <Text style={styles.label}>{t('Total Balance')}</Text>
          <Pressable
            onPress={() => void updatePrefs({ balanceHidden: visible })}
            style={styles.eyeBtn}
            accessibilityRole="button"
            accessibilityLabel={visible ? t('Hide balance') : t('Show balance')}>
            <DynamicIcon name={visible ? 'eye' : 'eye-off'} size={18} color="rgba(255,255,255,0.95)" />
          </Pressable>
        </View>
        <Text style={styles.amount}>
          {visible ? `${currency} ${formatted}` : '••••••'}
        </Text>
        <View style={styles.walletRow}>
          <Text style={styles.walletLabel}>{t('Wallet ID:')}</Text>
          <Text style={styles.walletId}>{walletTag ? `@${walletTag}` : '—'}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 24,
    overflow: 'hidden',
    position: 'relative',
  },
  // The brand's coin motif: two gold dots stepping up to the right, like the logo.
  deco1: {
    position: 'absolute',
    top: 30,
    right: 44,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#F0B341',
  },
  deco2: {
    position: 'absolute',
    top: 16,
    right: 22,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#F0B341',
  },
  inner: {
    zIndex: 1,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    marginRight: 56,
  },
  label: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
  },
  eyeBtn: {
    padding: 8,
    borderRadius: 999,
  },
  amount: {
    color: '#fff',
    fontSize: 32,
    fontWeight: '700',
  },
  walletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
  },
  walletLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 13,
  },
  walletId: {
    color: '#fff',
    fontFamily: 'monospace',
    fontSize: 13,
    fontWeight: '600',
  },
});
