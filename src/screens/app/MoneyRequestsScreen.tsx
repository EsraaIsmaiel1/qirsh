import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { showAlert } from '@/src/components/AppAlert';
import { Text } from '@/src/components/ui/Text';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { EmptyState, ErrorState, LoadingState } from '@/src/components/wallet/States';
import { usePinGate } from '@/src/hooks/use-pin-gate';
import {
  useBlockedUsers,
  useBlockUser,
  useCloseMoneyRequest,
  useMoneyRequests,
  usePayMoneyRequest,
  useUnblockUser,
  useWallet,
} from '@/src/hooks/use-wallet-data';
import { t, timeAgo, useT } from '@/src/i18n';
import { walletErrorMessage } from '@/src/services/wallet-api';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import type { Contact, MoneyRequest } from '@/src/types/wallet';
import { formatMoney } from '@/src/utils/money';

function statusText(status: MoneyRequest['status']): string {
  switch (status) {
    case 'pending':
      return t('Waiting');
    case 'paid':
      return t('Paid');
    case 'declined':
      return t('Declined');
    case 'cancelled':
      return t('Cancelled');
  }
}

export default function MoneyRequestsScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  useT();
  const query = useMoneyRequests();
  const wallet = useWallet();
  const payRequest = usePayMoneyRequest();
  const closeRequest = useCloseMoneyRequest();
  const blockedQuery = useBlockedUsers();
  const blocked = blockedQuery.data ?? [];
  const blockUser = useBlockUser();
  const unblockUser = useUnblockUser();
  const { authorize, pinModal } = usePinGate();
  const [authorizing, setAuthorizing] = useState(false);
  const busy =
    authorizing ||
    payRequest.isPending ||
    closeRequest.isPending ||
    blockUser.isPending ||
    unblockUser.isPending;
  const list = query.data ?? [];

  const pay = async (r: MoneyRequest) => {
    const amount = formatMoney(r.amountCents, r.currency);
    if (wallet.data && wallet.data.balanceCents < r.amountCents) {
      showAlert(t('Payment failed'), t("You don't have enough balance for this."));
      return;
    }
    setAuthorizing(true);
    const auth = await authorize({
      title: t('Confirm with PIN'),
      subtitle: t('Send {amount} to {name}', { amount, name: r.other.name }),
    });
    setAuthorizing(false);
    if (!auth) return;
    try {
      await payRequest.mutateAsync({ requestId: r.id, authToken: auth.token });
      showAlert(t('Money sent'), t('{amount} sent to {name}.', { amount, name: r.other.name }));
    } catch (e) {
      showAlert(t('Payment failed'), walletErrorMessage(e));
    }
  };

  const close = async (r: MoneyRequest) => {
    try {
      await closeRequest.mutateAsync(r.id);
    } catch (e) {
      showAlert(t("Couldn't update the request"), walletErrorMessage(e));
    }
  };

  const decline = (r: MoneyRequest) =>
    showAlert(t('Decline this request?'), undefined, [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Decline'), style: 'destructive', onPress: () => void close(r) },
    ]);

  const changeBlock = async (change: typeof blockUser, person: Contact) => {
    try {
      await change.mutateAsync(person.id);
    } catch (e) {
      showAlert(t("Couldn't update the block"), walletErrorMessage(e));
    }
  };

  const block = (person: Contact) =>
    showAlert(
      t('Block {name}?', { name: person.name }),
      t("They won't be able to ask you for money. You can still send each other money."),
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Block'),
          style: 'destructive',
          onPress: () => void changeBlock(blockUser, person),
        },
      ]
    );

  const renderRequest = (r: MoneyRequest) => {
    const pending = r.status === 'pending';
    // Any incoming request, so cancelling one doesn't take the Block button away.
    const canBlock = r.incoming && !blocked.some((person) => person.id === r.other.id);
    const values = { name: r.other.name, amount: formatMoney(r.amountCents, r.currency) };
    return (
      <View
        key={r.id}
        style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
      >
        <Text style={[styles.title, { color: palette.foreground }]}>
          {r.incoming
            ? t('{name} is asking you for {amount}', values)
            : t('You asked {name} for {amount}', values)}
        </Text>
        <Text style={[styles.meta, { color: palette.mutedForeground }]}>
          {statusText(r.status)} · {timeAgo(new Date(r.createdAt))} · @{r.other.walletTag}
        </Text>
        {r.note ? <Text style={{ color: palette.foreground }}>{r.note}</Text> : null}
        {pending ? (
          <View style={styles.actions}>
            {r.incoming ? (
              <Pressable
                onPress={() => void pay(r)}
                disabled={busy}
                style={[styles.btn, { backgroundColor: palette.primary }, busy && styles.dim]}
                accessibilityRole="button"
              >
                <Text style={[styles.btnText, { color: palette.primaryForeground }]}>
                  {t('Pay')}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => (r.incoming ? decline(r) : void close(r))}
              disabled={busy}
              style={[styles.btn, { backgroundColor: palette.muted }, busy && styles.dim]}
              accessibilityRole="button"
            >
              <Text style={[styles.btnText, { color: palette.foreground }]}>
                {r.incoming ? t('Decline') : t('Cancel request')}
              </Text>
            </Pressable>
          </View>
        ) : null}
        {canBlock ? (
          <Pressable
            onPress={() => block(r.other)}
            disabled={busy}
            style={styles.link}
            accessibilityRole="button"
          >
            <Text style={[styles.btnText, { color: palette.error }]}>
              {t('Block {name}', { name: r.other.name })}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Money Requests')} showBack />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => {
              void query.refetch();
              void blockedQuery.refetch();
            }}
            tintColor={palette.primary}
          />
        }
      >
        <GradientButton
          title={t('Ask someone for money')}
          onPress={() => router.push({ pathname: '/(app)/send', params: { request: '1' } })}
        />
        {query.isLoading ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState message={walletErrorMessage(query.error)} onRetry={() => query.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState
            icon="users"
            title={t('No requests yet')}
            subtitle={t('Ask another Qirsh user for money, and they can pay you here.')}
          />
        ) : (
          list.map(renderRequest)
        )}
        {blockedQuery.isError ? (
          <ErrorState
            message={walletErrorMessage(blockedQuery.error)}
            onRetry={() => blockedQuery.refetch()}
          />
        ) : null}
        {blocked.length > 0 ? (
          <Text style={[styles.title, { color: palette.foreground }]} accessibilityRole="header">
            {t('Blocked')}
          </Text>
        ) : null}
        {blocked.map((person) => (
          <View
            key={person.id}
            style={[
              styles.card,
              styles.person,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.personText}>
              <Text style={[styles.title, { color: palette.foreground }]}>{person.name}</Text>
              <Text style={[styles.meta, { color: palette.mutedForeground }]}>
                @{person.walletTag}
              </Text>
            </View>
            <Pressable
              onPress={() => void changeBlock(unblockUser, person)}
              disabled={busy}
              style={styles.link}
              accessibilityRole="button"
              accessibilityLabel={t('Unblock {name}', { name: person.name })}
            >
              <Text style={[styles.btnText, { color: palette.primary }]}>{t('Unblock')}</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
      {pinModal}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 40, gap: 12 },
  card: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 6 },
  title: { fontSize: 15, fontWeight: '700' },
  meta: { fontSize: 13 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  btn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontWeight: '700' },
  dim: { opacity: 0.5 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  person: { flexDirection: 'row', alignItems: 'center' },
  personText: { flex: 1 },
});
