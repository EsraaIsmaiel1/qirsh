import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BalanceCard } from '@/src/components/wallet/BalanceCard';
import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { QuickAction } from '@/src/components/wallet/QuickAction';
import { TransactionItem } from '@/src/components/wallet/TransactionItem';
import { EmptyState, ErrorState, LoadingState } from '@/src/components/wallet/States';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import {
  useExpenseCategories,
  useMoneyRequests,
  useProfile,
  useRecentTransactions,
  useRefreshWallet,
  useWallet,
} from '@/src/hooks/use-wallet-data';
import { walletErrorMessage } from '@/src/services/wallet-api';
import { usePrefs } from '@/src/store/prefs-store';
import { hasUnreadIncoming } from '@/src/utils/activity';
import { budgetWarnings } from '@/src/utils/budget';
import { formatMoney } from '@/src/utils/money';
import { t, useT } from '@/src/i18n';

function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return t('Good Morning');
  if (h < 17) return t('Good Afternoon');
  return t('Good Evening');
}

export default function HomeScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  useT();
  const profile = useProfile();
  const wallet = useWallet();
  const recent = useRecentTransactions(5);
  const warnings = budgetWarnings(useExpenseCategories().data ?? []);
  const asked = (useMoneyRequests().data ?? []).filter((r) => r.incoming && r.status === 'pending');
  const { notificationsSeenAt } = usePrefs();
  const hasUnread = hasUnreadIncoming(recent.data, notificationsSeenAt);
  const refreshWallet = useRefreshWallet();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshWallet();
    } finally {
      setRefreshing(false);
    }
  };

  const handleAddMoney = () => router.push('/(app)/add-money');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        nestedScrollEnabled
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.primary} />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={[styles.greet, { color: palette.mutedForeground }]}>{greeting()}</Text>
            <Text style={[styles.name, { color: palette.foreground }]} numberOfLines={1}>
              {profile.data?.fullName || (profile.isLoading ? ' ' : t('Welcome'))}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push('/(app)/scan')}
              style={[styles.bell, { backgroundColor: palette.card, borderColor: palette.border }]}
              accessibilityRole="button"
              accessibilityLabel={t('Scan to pay')}
            >
              <DynamicIcon name="scan" size={20} color={palette.foreground} />
            </Pressable>
            <Pressable
              onPress={() => router.push('/(app)/notifications')}
              style={[styles.bell, { backgroundColor: palette.card, borderColor: palette.border }]}
              accessibilityRole="button"
              accessibilityLabel={hasUnread ? t('Notifications, new activity') : t('Notifications')}
            >
              <DynamicIcon name="bell" size={20} color={palette.foreground} />
              {hasUnread ? <View style={[styles.dot, { backgroundColor: palette.error }]} /> : null}
            </Pressable>
          </View>
        </View>

        <BalanceCard
          balanceCents={wallet.data?.balanceCents}
          currency={wallet.data?.currency ?? 'EGP'}
          walletTag={profile.data?.walletTag}
        />

        <View style={styles.quickRow}>
          <QuickAction icon="send" label={t('Send')} onPress={() => router.push('/(app)/send')} />
          <QuickAction
            icon="download"
            label={t('Receive')}
            onPress={() => router.push('/(app)/receive')}
          />
          <QuickAction icon="plus" label={t('Add Money')} onPress={handleAddMoney} variant="secondary" />
          <QuickAction
            icon="wallet"
            label={t('Expense')}
            onPress={() => router.push('/(app)/add-expense')}
            variant="secondary"
          />
        </View>

        {asked.length > 0 ? (
          <Pressable
            onPress={() => router.push('/(app)/requests')}
            style={[styles.budgets, { backgroundColor: palette.card, borderColor: palette.border }]}
            accessibilityRole="button"
          >
            <View style={styles.budgetRow}>
              <DynamicIcon name="users" size={20} color={palette.primary} />
              <Text style={[styles.budgetName, { color: palette.foreground }]}>
                {asked.length === 1
                  ? t('{name} is asking you for {amount}', {
                      name: asked[0].other.name,
                      amount: formatMoney(asked[0].amountCents, asked[0].currency),
                    })
                  : t('Money requests waiting: {count}', { count: asked.length })}
              </Text>
              <DynamicIcon name="chevron-right" size={20} color={palette.mutedForeground} />
            </View>
          </Pressable>
        ) : null}

        {warnings.length > 0 ? (
          <Pressable
            onPress={() => router.push('/(app)/budgets')}
            style={[styles.budgets, { backgroundColor: palette.card, borderColor: palette.border }]}
            accessibilityRole="button"
          >
            {warnings.map((c) => (
              <View key={c.id} style={styles.budgetRow}>
                <DynamicIcon name={c.icon} size={20} color={c.color} />
                <Text style={[styles.budgetName, { color: palette.foreground }]} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={{ color: c.leftCents < 0 ? palette.error : palette.mutedForeground }}>
                  {c.leftCents < 0
                    ? t('Over budget by {amount}', {
                        amount: formatMoney(-c.leftCents, wallet.data?.currency),
                      })
                    : t('{amount} left this month', {
                        amount: formatMoney(c.leftCents, wallet.data?.currency),
                      })}
                </Text>
              </View>
            ))}
          </Pressable>
        ) : null}

        <View
          style={[styles.sheet, { backgroundColor: palette.card, borderColor: palette.border }]}
        >
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: palette.foreground }]}>
              {t('Recent Transactions')}
            </Text>
            <Pressable
              onPress={() => router.push('/(app)/(tabs)/transactions')}
              accessibilityRole="button"
            >
              <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 14 }}>
                {t('See All')}
              </Text>
            </Pressable>
          </View>
          {recent.isLoading ? (
            <LoadingState />
          ) : recent.isError ? (
            <ErrorState message={walletErrorMessage(recent.error)} onRetry={() => recent.refetch()} />
          ) : recent.data && recent.data.length > 0 ? (
            recent.data.map((tx) => <TransactionItem key={tx.id} transaction={tx} />)
          ) : (
            <EmptyState
              icon="wallet"
              title={t('No transactions yet')}
              subtitle={t('Money you send, receive or spend will show up here.')}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingBottom: 100, paddingHorizontal: 17, paddingTop: 8 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  headerText: { flex: 1 },
  headerActions: { flexDirection: 'row', gap: 10 },
  greet: { fontSize: 14 },
  name: { fontSize: 20, fontWeight: '800', marginTop: 4 },
  bell: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 10,
    end: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  quickRow: {
    flexDirection: 'row',
    marginTop: 24,
    marginBottom: 8,
  },
  budgets: {
    marginTop: 16,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  budgetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  budgetName: { flex: 1, fontWeight: '600' },
  sheet: {
    marginTop: 16,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 8,
    paddingTop: 24,
    paddingBottom: 16,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 200,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 8,
  },
  sheetTitle: { fontSize: 18, fontWeight: '700' },
});
