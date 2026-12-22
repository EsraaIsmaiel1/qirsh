import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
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

const PAGE = 100;
// shortcut: search reads at most this many rows; move it into the database if anyone passes it.
const SEARCHED = 10000;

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
  const router = useRouter();
  const { palette } = useWalletTheme();
  useT();
  const [filter, setFilter] = useState<Filter>('all');

  const [search, setSearch] = useState('');

  const searching = search.trim().length > 0;
  const [limit, setLimit] = useState(PAGE);
  const query = useTransactions(filter, searching ? SEARCHED : limit);
  const loadingMore = query.isPlaceholderData;
  const list = (query.data ?? []).filter((tx) => matchesSearch(tx, search));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header
        title={t('Transactions')}
        action={
          <Pressable
            onPress={() => router.push('/(app)/statements')}
            style={[styles.headerBtn, { backgroundColor: palette.muted }]}
            accessibilityRole="button"
            accessibilityLabel={t('Statements')}
          >
            <DynamicIcon name="statement" size={20} color={palette.foreground} />
          </Pressable>
        }
      />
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
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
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

      <FlatList
        data={query.isError ? [] : list}
        keyExtractor={(tx) => tx.id}
        renderItem={({ item }) => <TransactionItem transaction={item} />}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onEndReached={() => {
          // A full page means there may be older ones.
          if (!searching && !loadingMore && query.data?.length === limit) setLimit(limit + PAGE);
        }}
        ListFooterComponent={
          loadingMore && list.length > 0 ? <ActivityIndicator color={palette.primary} /> : undefined
        }
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching && !loadingMore}
            onRefresh={() => void query.refetch()}
            tintColor={palette.primary}
          />
        }
        ListEmptyComponent={
          query.isLoading || loadingMore ? (
            <LoadingState />
          ) : query.isError ? (
            <ErrorState message={walletErrorMessage(query.error)} onRetry={() => query.refetch()} />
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
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
