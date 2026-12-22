import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/src/components/ui/Text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { Header } from '@/src/components/wallet/Header';
import { TransactionItem } from '@/src/components/wallet/TransactionItem';
import { ErrorState, LoadingState } from '@/src/components/wallet/States';
import { useTransactions } from '@/src/hooks/use-wallet-data';
import { walletErrorMessage } from '@/src/services/wallet-api';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { matchesSearch } from '@/src/utils/activity';
import { t, useT } from '@/src/i18n';

type Filter = 'all' | 'income' | 'expense' | 'transfer';

const TABS: { value: Filter; label: () => string }[] = [
  { value: 'all', label: () => t('All') },
  { value: 'income', label: () => t('Income') },
  { value: 'expense', label: () => t('Expense') },
  { value: 'transfer', label: () => t('Transfer') },
];

function emptyMessage(filter: Filter): string {
  if (filter === 'income') return t('There are no income transactions to display.');
  if (filter === 'expense') return t('There are no expense transactions to display.');
  if (filter === 'transfer') return t('There are no transfer transactions to display.');
  return t('There are no transactions to display.');
}

export default function TransactionsScreen() {
  const { palette } = useWalletTheme();
  useT();
  const [filter, setFilter] = useState<Filter>('all');

  const [search, setSearch] = useState('');

  const query = useTransactions(filter);
  // shortcut: searches only the latest 100 loaded rows; move to a server-side ilike query if users need older history.
  const list = (query.data ?? []).filter((tx) => matchesSearch(tx, search));
  const searching = search.trim().length > 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Transactions')} />
      <View
        style={[styles.search, { backgroundColor: palette.muted, borderColor: palette.border }]}
      >
        <DynamicIcon name="search" size={20} color={palette.mutedForeground} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('Search name, category, note or amount')}
          placeholderTextColor={palette.mutedForeground}
          accessibilityLabel={t('Search transactions')}
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.searchInput, { color: palette.foreground }]}
        />
        {searching ? (
          <Pressable
            onPress={() => setSearch('')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('Clear search')}
          >
            <DynamicIcon name="x" size={18} color={palette.mutedForeground} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.tabs}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabRow}
        >
          {TABS.map((tab) => {
            const active = filter === tab.value;
            return (
              <Pressable
                key={tab.value}
                onPress={() => setFilter(tab.value)}
                style={[
                  styles.tab,
                  {
                    backgroundColor: active ? palette.primary : palette.muted,
                  },
                ]}
              >
                <Text
                  style={{
                    fontWeight: '700',
                    fontSize: 13,
                    color: active ? palette.primaryForeground : palette.mutedForeground,
                  }}
                >
                  {tab.label()}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={palette.primary}
          />
        }
      >
        {query.isLoading ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState message={walletErrorMessage(query.error)} onRetry={() => query.refetch()} />
        ) : list.length > 0 ? (
          list.map((tx) => <TransactionItem key={tx.id} transaction={tx} />)
        ) : (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: palette.muted }]}>
              <DynamicIcon name="filter" size={40} color={palette.mutedForeground} />
            </View>
            <Text style={[styles.emptyTitle, { color: palette.foreground }]}>
              {t('No Transactions Found')}
            </Text>
            <Text style={[styles.emptySub, { color: palette.mutedForeground }]}>
              {searching
                ? t('Nothing matches “{query}”.', { query: search.trim() })
                : emptyMessage(filter)}
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 17,
    marginTop: 4,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 0 },
  tabs: { paddingHorizontal: 17, paddingVertical: 12 },
  tabRow: { gap: 8, paddingBottom: 4 },
  tab: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, marginEnd: 8 },
  list: { flex: 1 },
  listContent: { paddingHorizontal: 17, paddingBottom: 100 },
  empty: { alignItems: 'center', justifyContent: 'center', paddingTop: 80, paddingHorizontal: 32 },
  emptyIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', marginBottom: 8 },
  emptySub: { fontSize: 14, textAlign: 'center' },
});
