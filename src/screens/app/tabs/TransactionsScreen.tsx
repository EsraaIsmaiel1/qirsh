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

type Filter = 'all' | 'income' | 'expense' | 'transfer';

const TABS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
  { value: 'transfer', label: 'Transfer' },
];

export default function TransactionsScreen() {
  const { palette } = useWalletTheme();
  const [filter, setFilter] = useState<Filter>('all');

  const [search, setSearch] = useState('');

  const query = useTransactions(filter);
  // shortcut: searches only the latest 100 loaded rows; move to a server-side ilike query if users need older history.
  const list = (query.data ?? []).filter((t) => matchesSearch(t, search));
  const searching = search.trim().length > 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title="Transactions" />
      <View
        style={[styles.search, { backgroundColor: palette.muted, borderColor: palette.border }]}
      >
        <DynamicIcon name="search" size={20} color={palette.mutedForeground} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search name, category, note or amount"
          placeholderTextColor={palette.mutedForeground}
          accessibilityLabel="Search transactions"
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.searchInput, { color: palette.foreground }]}
        />
        {searching ? (
          <Pressable
            onPress={() => setSearch('')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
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
                  {tab.label}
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
            onRefresh={() => query.refetch()}
            tintColor={palette.primary}
          />
        }
      >
        {query.isLoading ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState message={walletErrorMessage(query.error)} onRetry={() => query.refetch()} />
        ) : list.length > 0 ? (
          list.map((t) => <TransactionItem key={t.id} transaction={t} />)
        ) : (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: palette.muted }]}>
              <DynamicIcon name="filter" size={40} color={palette.mutedForeground} />
            </View>
            <Text style={[styles.emptyTitle, { color: palette.foreground }]}>
              No Transactions Found
            </Text>
            <Text style={[styles.emptySub, { color: palette.mutedForeground }]}>
              {searching
                ? `Nothing matches “${search.trim()}”.`
                : `There are no ${filter !== 'all' ? filter : ''} transactions to display.`}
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
  tab: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, marginRight: 8 },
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
