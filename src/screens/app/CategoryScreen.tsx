import { parseISO } from 'date-fns';
import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/src/components/ui/Text';
import { Header } from '@/src/components/wallet/Header';
import { EmptyState, ErrorState, LoadingState } from '@/src/components/wallet/States';
import { TransactionItem } from '@/src/components/wallet/TransactionItem';
import { useCategoryTransactions, useExpenseCategories } from '@/src/hooks/use-wallet-data';
import { formatDate, useT } from '@/src/i18n';
import { currentMonth, walletErrorMessage } from '@/src/services/wallet-api';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { formatMoney } from '@/src/utils/money';

/** One category's expenses in one month, opened from Analytics. */
export default function CategoryScreen() {
  const { palette } = useWalletTheme();
  const t = useT();
  const params = useLocalSearchParams<{ id: string; month?: string }>();
  // The month comes from the address, so don't trust its shape.
  const month = /^\d{4}-(0[1-9]|1[0-2])-01$/.test(params.month ?? '')
    ? (params.month as string)
    : currentMonth();
  const categories = useExpenseCategories(month);
  const transactions = useCategoryTransactions(params.id, month);
  const category = categories.data?.find((c) => c.id === params.id);
  const list = transactions.data ?? [];
  const total = list.reduce((sum, tx) => sum + tx.amountCents, 0);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={category?.name ?? t('Category')} showBack />
      {transactions.isLoading ? (
        <LoadingState />
      ) : transactions.isError ? (
        <ErrorState
          message={walletErrorMessage(transactions.error)}
          onRetry={() => transactions.refetch()}
        />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(tx) => tx.id}
          renderItem={({ item }) => <TransactionItem transaction={item} />}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={transactions.isRefetching}
              onRefresh={() => void transactions.refetch()}
              tintColor={palette.primary}
            />
          }
          ListHeaderComponent={
            <View style={styles.summary}>
              <Text style={{ color: palette.mutedForeground }}>
                {formatDate(parseISO(month), 'MMMM yyyy')}
              </Text>
              <Text style={[styles.total, { color: palette.foreground }]}>
                {formatMoney(total, list[0]?.currency)}
              </Text>
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon="tag"
              title={t('No expenses in {month}', {
                month: formatDate(parseISO(month), 'MMMM yyyy'),
              })}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { paddingHorizontal: 17, paddingBottom: 40 },
  summary: { alignItems: 'center', paddingVertical: 24, gap: 4 },
  total: { fontSize: 28, fontWeight: '800' },
});
