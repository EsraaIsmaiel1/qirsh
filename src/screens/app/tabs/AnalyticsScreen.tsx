import { parseISO } from 'date-fns';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CategorySpendingBars, MonthlySpendingLine } from '@/src/components/wallet/AnalyticsCharts';
import type { WalletPalette } from '@/src/utils/wallet-theme';
import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { Header } from '@/src/components/wallet/Header';
import { EmptyState, ErrorState, LoadingState } from '@/src/components/wallet/States';
import {
  useExpenseCategories,
  useMonthlyTotals,
  useRefreshWallet,
} from '@/src/hooks/use-wallet-data';
import { walletErrorMessage } from '@/src/services/wallet-api';
import { useSession } from '@/src/store/session-store';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { formatDate, useT } from '@/src/i18n';

// shortcut: monthly_totals() returns at most 24 months, raise it there to look back further.
const MONTHS = 24;
const CHART_MONTHS = 6;

export default function AnalyticsScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const { session } = useSession();
  const [monthsBack, setMonthsBack] = useState(0);
  const monthlyQuery = useMonthlyTotals(MONTHS);
  const months = monthlyQuery.data ?? [];
  const index = months.length - 1 - monthsBack;
  const selected = months[index];
  const categoriesQuery = useExpenseCategories(selected?.month);
  const monthName = selected ? formatDate(parseISO(selected.month), 'MMMM yyyy') : '';
  // Nothing to see before the account was opened.
  const hasOlder =
    index > 0 && selected.month.slice(0, 7) > (session?.user.created_at ?? '').slice(0, 7);
  const refreshWallet = useRefreshWallet();

  const { categorySpending, totalExpenses } = useMemo(() => {
    const spent = (categoriesQuery.data ?? []).filter((c) => c.spentCents > 0);
    return {
      categorySpending: spent.map((c) => ({ id: c.id, name: c.name, value: c.spentCents, color: c.color })),
      totalExpenses: spent.reduce((sum, c) => sum + c.spentCents, 0),
    };
  }, [categoriesQuery.data]);

  // Not memoized: month names change with the language, and it's 6 rows.
  const monthlySpending = months
    .slice(Math.max(index + 1 - CHART_MONTHS, 0), index + 1)
    .map((m) => ({ month: formatDate(parseISO(m.month), 'MMM'), amount: m.outCents / 100 }));

  const incomeCents = selected?.inCents ?? 0;
  const outCents = selected?.outCents ?? 0;
  const savingsCents = incomeCents - outCents;
  const whole = (cents: number) => Math.round(cents / 100).toLocaleString('en-US');

  const { isLoading, error } = monthlyQuery;
  const isRefetching = categoriesQuery.isRefetching || monthlyQuery.isRefetching;

  if (isLoading || error) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
        <Header title={t('Analytics')} />
        {isLoading ? (
          <LoadingState />
        ) : (
          <ErrorState message={walletErrorMessage(error)} onRetry={() => refreshWallet()} />
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Analytics')} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => refreshWallet()}
            tintColor={palette.primary}
          />
        }
      >
        <View style={styles.monthRow}>
          <MonthButton
            palette={palette}
            icon="chevron-left"
            label={t('Previous month')}
            disabled={!hasOlder}
            onPress={() => setMonthsBack(monthsBack + 1)}
          />
          <Text
            style={[styles.month, { color: palette.foreground }]}
            accessibilityLiveRegion="polite"
          >
            {monthsBack === 0 ? t('This month ({month})', { month: monthName }) : monthName}
          </Text>
          <MonthButton
            palette={palette}
            icon="chevron-right"
            label={t('Next month')}
            disabled={monthsBack === 0}
            onPress={() => setMonthsBack(monthsBack - 1)}
          />
        </View>
        <View style={styles.summaryRow}>
          <SummaryCard
            palette={palette}
            icon="trending-up"
            iconBg={palette.successLight}
            iconColor={palette.success}
            label={t('Money In')}
            value={`${incomeCents > 0 ? '+' : ''}${whole(incomeCents)}`}
            valueColor={palette.success}
          />
          <SummaryCard
            palette={palette}
            icon="trending-down"
            iconBg={palette.errorLight}
            iconColor={palette.error}
            label={t('Money Out')}
            value={`${outCents > 0 ? '-' : ''}${whole(outCents)}`}
            valueColor={palette.error}
          />
          <SummaryCard
            palette={palette}
            icon="wallet"
            iconBg={`${palette.primary}33`}
            iconColor={palette.primary}
            label={t('Net')}
            value={`${savingsCents < 0 ? '-' : ''}${whole(Math.abs(savingsCents))}`}
            valueColor={palette.primary}
          />
        </View>

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.cardTitle, { color: palette.foreground }]}>
            {t('Spending by Category')}
          </Text>
          <View style={styles.piePlaceholder}>
            {categoriesQuery.isLoading ? (
              <LoadingState />
            ) : categoriesQuery.isError ? (
              <ErrorState
                message={walletErrorMessage(categoriesQuery.error)}
                onRetry={() => categoriesQuery.refetch()}
              />
            ) : categorySpending.length > 0 ? (
              <CategorySpendingBars
                data={categorySpending}
                total={totalExpenses}
                palette={palette}
                onPress={(id) =>
                  router.push({
                    pathname: '/(app)/category/[id]',
                    params: { id, month: selected.month },
                  })
                }
              />
            ) : monthsBack > 0 ? (
              <EmptyState
                icon="trending-down"
                title={t('No expenses in {month}', { month: monthName })}
              />
            ) : (
              <EmptyState
                icon="trending-down"
                title={t('No expenses this month')}
                subtitle={t('Add an expense to see where your money goes.')}
              />
            )}
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.cardTitle, { color: palette.foreground }]}>{t('Monthly Spending')}</Text>
          <MonthlySpendingLine data={monthlySpending} palette={palette} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function MonthButton({
  palette,
  icon,
  label,
  disabled,
  onPress,
}: {
  palette: WalletPalette;
  icon: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.monthBtn, { backgroundColor: palette.muted, opacity: disabled ? 0.4 : 1 }]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      <DynamicIcon name={icon} size={24} color={palette.foreground} />
    </Pressable>
  );
}

function SummaryCard({
  palette,
  icon,
  iconBg,
  iconColor,
  label,
  value,
  valueColor,
}: {
  palette: WalletPalette;
  icon: string;
  iconBg: string;
  iconColor: string;
  label: string;
  value: string;
  valueColor: string;
}) {
  return (
    <View style={[styles.sumCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
      <View style={[styles.sumIcon, { backgroundColor: iconBg }]}>
        <DynamicIcon name={icon} size={20} color={iconColor} />
      </View>
      <Text style={[styles.sumLabel, { color: palette.mutedForeground }]}>{label}</Text>
      <Text style={[styles.sumValue, { color: valueColor }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 17, paddingBottom: 100, paddingTop: 8, gap: 16 },
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  month: { flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '600' },
  monthBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryRow: { flexDirection: 'row', gap: 10 },
  sumCard: {
    flex: 1,
    borderRadius: 16,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sumIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  sumLabel: { fontSize: 11, marginBottom: 4 },
  sumValue: { fontSize: 14, fontWeight: '800' },
  card: {
    borderRadius: 24,
    padding: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 16 },
  piePlaceholder: { minHeight: 120 },
});
