import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/src/components/ui/Text';
import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { Header } from '@/src/components/wallet/Header';
import { EmptyState, ErrorState, LoadingState } from '@/src/components/wallet/States';
import { useTransactions } from '@/src/hooks/use-wallet-data';
import { walletErrorMessage } from '@/src/services/wallet-api';
import { usePrefsStore } from '@/src/store/prefs-store';
import type { Transaction } from '@/src/types/wallet';
import { activityText } from '@/src/utils/activity';
import type { WalletPalette } from '@/src/utils/wallet-theme';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { t, timeAgo, useT } from '@/src/i18n';

export default function NotificationsScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const query = useTransactions('all', 30);
  const update = usePrefsStore((s) => s.update);
  // Captured once so items stay highlighted while the screen is open.
  const [seenAt] = useState(() => usePrefsStore.getState().prefs.notificationsSeenAt);

  useEffect(() => {
    void update({ notificationsSeenAt: new Date().toISOString() });
  }, [update]);

  const seen = seenAt ? new Date(seenAt).getTime() : 0;
  const list = query.data ?? [];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Notifications')} showBack />
      {query.isLoading ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState message={walletErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon="bell"
          title={t('No activity yet')}
          subtitle={t('Money you send, receive or spend will show up here.')}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={palette.primary}
            />
          }
        >
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            {list.map((tx, i) => (
              <ActivityRow
                key={tx.id}
                tx={tx}
                palette={palette}
                unread={new Date(tx.date).getTime() > seen}
                last={i === list.length - 1}
                onPress={() =>
                  router.push({ pathname: '/(app)/transaction-detail/[id]', params: { id: tx.id } })
                }
              />
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function ActivityRow({
  tx,
  palette,
  unread,
  last,
  onPress,
}: {
  tx: Transaction;
  palette: WalletPalette;
  unread: boolean;
  last: boolean;
  onPress: () => void;
}) {
  const { title, body } = activityText(tx);
  const incoming = tx.direction === 'in';
  const isExpense = tx.type === 'expense';
  const tint = incoming ? palette.success : isExpense ? palette.error : palette.primary;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !last && { borderBottomColor: palette.border, borderBottomWidth: StyleSheet.hairlineWidth },
        pressed && { opacity: 0.85 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${unread ? t('New.') + ' ' : ''}${title}. ${body}`}
    >
      <View style={[styles.icon, { backgroundColor: `${tint}22` }]}>
        <DynamicIcon
          name={incoming ? 'download' : tx.type === 'transfer' ? 'send' : tx.icon}
          size={20}
          color={tint}
        />
      </View>
      <View style={styles.mid}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: palette.foreground }]} numberOfLines={1}>
            {title}
          </Text>
          {unread ? <View style={[styles.dot, { backgroundColor: palette.primary }]} /> : null}
        </View>
        <Text style={[styles.body, { color: palette.mutedForeground }]} numberOfLines={2}>
          {body}
        </Text>
        <Text style={[styles.time, { color: palette.mutedForeground }]}>
          {timeAgo(new Date(tx.date))}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 40 },
  card: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 14 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  mid: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  body: { fontSize: 13, marginTop: 2, lineHeight: 18 },
  time: { fontSize: 12, marginTop: 4 },
});
