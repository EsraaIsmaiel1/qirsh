import { addMonths, startOfMonth, subMonths } from 'date-fns';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { showAlert } from '@/src/components/AppAlert';
import { Text } from '@/src/components/ui/Text';
import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { Header } from '@/src/components/wallet/Header';
import { ErrorState, LoadingState } from '@/src/components/wallet/States';
import { usePeriodTransactions, useProfile, useWallet } from '@/src/hooks/use-wallet-data';
import { formatDate, useT } from '@/src/i18n';
import { downloadStatement, type StatementFormat, summarize } from '@/src/services/statement';
import { walletErrorMessage } from '@/src/services/wallet-api';
import { useSession } from '@/src/store/session-store';
import { useWalletTheme } from '@/src/store/wallet-theme-store';

/** Every month since the account was opened, newest first. */
function monthsSince(openedAt: string | undefined): Date[] {
  const months = [startOfMonth(new Date())];
  if (!openedAt) return months;
  const oldest = startOfMonth(new Date(openedAt));
  while (months[months.length - 1] > oldest) months.push(subMonths(months[months.length - 1], 1));
  return months;
}

export default function StatementsScreen() {
  const { palette } = useWalletTheme();
  const t = useT();
  const { session } = useSession();
  const profile = useProfile();
  const wallet = useWallet();
  const transactions = usePeriodTransactions();
  const [fileFormat, setFileFormat] = useState<StatementFormat>('pdf');
  const [busyMonth, setBusyMonth] = useState<number | null>(null);
  const error = profile.error ?? wallet.error;

  const download = async (month: Date) => {
    if (!profile.data || !wallet.data) return;
    setBusyMonth(month.getTime());
    try {
      const summary = summarize(
        await transactions.mutateAsync({
          from: month.toISOString(),
          before: addMonths(month, 1).toISOString(),
        })
      );
      if (summary.rows.length === 0) {
        showAlert(
          t('Nothing to show'),
          t('No money moved in your wallet in {month}.', { month: formatDate(month, 'MMMM yyyy') })
        );
      } else {
        await downloadStatement(
          { month, profile: profile.data, wallet: wallet.data },
          summary,
          fileFormat
        );
      }
    } catch (e) {
      showAlert(t("Couldn't create statement"), walletErrorMessage(e));
    } finally {
      setBusyMonth(null);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Statements')} showBack />
      {error ? (
        <ErrorState
          message={walletErrorMessage(error)}
          onRetry={() => {
            void profile.refetch();
            void wallet.refetch();
          }}
        />
      ) : !profile.data || !wallet.data ? (
        <LoadingState />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={[styles.hint, { color: palette.mutedForeground }]}>
            {t('Choose a format, then a month to save or send.')}
          </Text>
          <View style={styles.formats}>
            {(['pdf', 'csv'] as const).map((value) => {
              const active = value === fileFormat;
              return (
                <Pressable
                  key={value}
                  onPress={() => setFileFormat(value)}
                  style={[
                    styles.format,
                    { backgroundColor: active ? palette.primary : palette.muted },
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    style={{
                      fontWeight: '700',
                      color: active ? palette.primaryForeground : palette.mutedForeground,
                    }}
                  >
                    {value === 'pdf' ? t('PDF') : t('Spreadsheet (CSV)')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View
            style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
          >
            {monthsSince(session?.user.created_at).map((month, i) => {
              const name = formatDate(month, 'MMMM yyyy');
              return (
                <Pressable
                  key={month.getTime()}
                  onPress={() => void download(month)}
                  disabled={busyMonth !== null}
                  style={[
                    styles.row,
                    i > 0 && {
                      borderTopColor: palette.border,
                      borderTopWidth: StyleSheet.hairlineWidth,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={t('Download statement for {month}', { month: name })}
                >
                  <Text style={[styles.month, { color: palette.foreground }]}>{name}</Text>
                  {busyMonth === month.getTime() ? (
                    <ActivityIndicator color={palette.primary} />
                  ) : (
                    <DynamicIcon name="download" size={20} color={palette.primary} />
                  )}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 40, gap: 12 },
  hint: { fontSize: 13 },
  formats: { flexDirection: 'row', gap: 8 },
  format: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  card: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
  },
  month: { fontSize: 15, fontWeight: '600' },
});
