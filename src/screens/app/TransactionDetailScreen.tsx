import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { showAlert } from '@/src/components/AppAlert';
import { Text } from '@/src/components/ui/Text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import type { WalletPalette } from '@/src/utils/wallet-theme';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { ErrorState, LoadingState } from '@/src/components/wallet/States';
import { useContacts, useDeleteCashExpense, useTransactionById } from '@/src/hooks/use-wallet-data';
import { downloadReceipt, shareReceiptText } from '@/src/services/receipt';
import { walletErrorMessage } from '@/src/services/wallet-api';
import { formatCents } from '@/src/utils/money';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { formatDate, useT } from '@/src/i18n';
import { statusLabel } from '@/src/utils/activity';

export default function TransactionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const query = useTransactionById(id);
  const transaction = query.data;
  const contacts = useContacts();
  // Their wallet ID isn't on the transaction, but everyone you've paid is saved as a contact.
  const person =
    transaction?.type === 'transfer' && transaction.counterpartyId
      ? contacts.data?.find((c) => c.id === transaction.counterpartyId)
      : undefined;
  const deleteExpense = useDeleteCashExpense();
  const [busy, setBusy] = useState<'download' | 'share' | null>(null);

  const runReceiptAction = async (kind: 'download' | 'share', action: () => Promise<void>) => {
    setBusy(kind);
    try {
      await action();
    } catch (e) {
      showAlert(
        t("Couldn't create receipt"),
        e instanceof Error && e.message ? e.message : t('Please try again.')
      );
    } finally {
      setBusy(null);
    }
  };

  const confirmDelete = (transactionId: string) => {
    showAlert(
      t('Delete this expense?'),
      t('It will be removed from your history and budgets. Your balance does not change.'),
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteExpense.mutateAsync(transactionId);
              router.back();
            } catch (e) {
              showAlert(t("Couldn't delete expense"), walletErrorMessage(e));
            }
          },
        },
      ]
    );
  };

  if (query.isLoading || query.isError) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
        <Header title={t('Transaction Details')} showBack onBack={() => router.back()} />
        {query.isLoading ? (
          <LoadingState />
        ) : (
          <ErrorState message={walletErrorMessage(query.error)} onRetry={() => query.refetch()} />
        )}
      </SafeAreaView>
    );
  }

  if (!transaction) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
        <Header title={t('Transaction Details')} showBack onBack={() => router.back()} />
        <View style={styles.empty}>
          <Text style={{ color: palette.mutedForeground }}>{t('Transaction not found')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isIncoming = transaction.direction === 'in';
  const isIncome = transaction.type === 'income' || (transaction.type === 'transfer' && isIncoming);
  const isExpense = transaction.type === 'expense';
  const amountColor = isIncome ? palette.success : isExpense ? palette.error : palette.foreground;

  const statusBg =
    transaction.status === 'completed'
      ? `${palette.success}33`
      : transaction.status === 'pending'
        ? `${palette.warning}33`
        : `${palette.error}33`;
  const statusColor =
    transaction.status === 'completed'
      ? palette.success
      : transaction.status === 'pending'
        ? palette.warning
        : palette.error;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Transaction Details')} showBack onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.iconCenter}>
          <View style={[styles.statusCircle, { backgroundColor: statusBg }]}>
            {transaction.status === 'completed' ? (
              <DynamicIcon name="check" size={48} color={palette.success} />
            ) : transaction.status === 'pending' ? (
              <ActivityIndicator size="large" color={palette.warning} />
            ) : (
              <DynamicIcon name="x" size={48} color={palette.error} />
            )}
          </View>
        </View>

        <Text style={[styles.amount, { color: amountColor }]}>
          {isIncoming ? '+' : '-'}
          {transaction.currency} {formatCents(transaction.amountCents)}
        </Text>

        <View style={styles.badgeWrap}>
          <View style={[styles.badge, { backgroundColor: statusBg }]}>
            <Text style={[styles.badgeText, { color: statusColor }]}>
              {statusLabel(transaction.status)}
            </Text>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Row label={t('Category')} palette={palette}>
            <View style={styles.rowVal}>
              <DynamicIcon name={transaction.icon} size={18} color={palette.foreground} />
              <Text style={[styles.val, { color: palette.foreground }]}>{transaction.category}</Text>
            </View>
          </Row>
          {transaction.recipient ? (
            <Row label={t('To')} palette={palette}>
              <Text style={[styles.val, { color: palette.foreground }]}>{transaction.recipient}</Text>
            </Row>
          ) : null}
          {transaction.sender ? (
            <Row label={t('From')} palette={palette}>
              <Text style={[styles.val, { color: palette.foreground }]}>{transaction.sender}</Text>
            </Row>
          ) : null}
          {!transaction.affectsBalance ? (
            <Row label={t('Paid with')} palette={palette}>
              <Text style={[styles.val, { color: palette.foreground }]}>{t('Cash (tracking only)')}</Text>
            </Row>
          ) : null}
          <Row label={t('Date')} palette={palette}>
            <Text style={[styles.val, { color: palette.foreground }]}>
              {formatDate(new Date(transaction.date), 'MMM dd, yyyy')}
            </Text>
          </Row>
          <Row label={t('Time')} palette={palette}>
            <Text style={[styles.val, { color: palette.foreground }]}>
              {formatDate(new Date(transaction.date), 'hh:mm a')}
            </Text>
          </Row>
          <Row label={t('Transaction ID')} palette={palette} last={!transaction.note}>
            <Text style={[styles.mono, { color: palette.foreground }]}>
              {transaction.id.slice(0, 8).toUpperCase()}
            </Text>
          </Row>
          {transaction.note ? (
            <View style={[styles.noteBlock, { borderTopColor: palette.border }]}>
              <Text style={[styles.noteLabel, { color: palette.mutedForeground }]}>{t('Note')}</Text>
              <Text style={[styles.noteText, { color: palette.foreground }]}>{transaction.note}</Text>
            </View>
          ) : null}
        </View>

        {person ? (
          <View style={styles.sendTo}>
            <GradientButton
              title={t('Send to {name}', { name: person.name })}
              onPress={() =>
                router.push({ pathname: '/(app)/send', params: { to: person.walletTag } })
              }
            />
          </View>
        ) : null}

        <View style={styles.actions}>
          <Pressable
            onPress={() => runReceiptAction('download', () => downloadReceipt(transaction))}
            disabled={busy !== null}
            style={[styles.actionBtn, { backgroundColor: palette.muted }]}
            accessibilityRole="button"
            accessibilityLabel={t('Download receipt as PDF')}>
            {busy === 'download' ? (
              <ActivityIndicator color={palette.foreground} />
            ) : (
              <DynamicIcon name="download" size={20} color={palette.foreground} />
            )}
            <Text style={[styles.actionTxt, { color: palette.foreground }]}>{t('Download')}</Text>
          </Pressable>
          <Pressable
            onPress={() => runReceiptAction('share', () => shareReceiptText(transaction))}
            disabled={busy !== null}
            style={[styles.actionBtn, { backgroundColor: palette.muted }]}
            accessibilityRole="button"
            accessibilityLabel={t('Share receipt')}>
            {busy === 'share' ? (
              <ActivityIndicator color={palette.foreground} />
            ) : (
              <DynamicIcon name="share" size={20} color={palette.foreground} />
            )}
            <Text style={[styles.actionTxt, { color: palette.foreground }]}>{t('Share')}</Text>
          </Pressable>
        </View>

        {isExpense && !transaction.affectsBalance ? (
          <Pressable
            onPress={() => confirmDelete(transaction.id)}
            disabled={deleteExpense.isPending}
            style={styles.delete}
            accessibilityRole="button"
          >
            <Text style={[styles.actionTxt, { color: palette.error }]}>
              {deleteExpense.isPending ? t('Deleting...') : t('Delete expense')}
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({
  label,
  children,
  palette,
  last,
}: {
  label: string;
  children: React.ReactNode;
  palette: WalletPalette;
  last?: boolean;
}) {
  return (
    <View
      style={[
        styles.row,
        !last && { borderBottomColor: palette.border, borderBottomWidth: StyleSheet.hairlineWidth },
      ]}>
      <Text style={[styles.label, { color: palette.mutedForeground }]}>{label}</Text>
      <View style={styles.rowValueSlot}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 17, paddingBottom: 40, paddingTop: 8 },
  iconCenter: { alignItems: 'center', marginBottom: 16 },
  statusCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: { textAlign: 'center', fontSize: 40, fontWeight: '800', marginBottom: 8 },
  badgeWrap: { alignItems: 'center', marginBottom: 24 },
  badge: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 999 },
  badgeText: { fontSize: 13, fontWeight: '700' },
  card: {
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    gap: 12,
  },
  rowValueSlot: { flex: 1, alignItems: 'flex-end' },
  label: { fontSize: 14 },
  val: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
  rowVal: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mono: { fontFamily: 'monospace', fontSize: 12, fontWeight: '600' },
  noteBlock: { paddingTop: 16, marginTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  noteLabel: { fontSize: 13, marginBottom: 6 },
  noteText: { fontSize: 14 },
  sendTo: { marginBottom: 12 },
  actions: { flexDirection: 'row', gap: 12 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
  },
  delete: { alignItems: 'center', padding: 16, marginTop: 8 },
  actionTxt: { fontSize: 15, fontWeight: '700' },
});
