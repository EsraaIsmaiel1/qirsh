import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import {
  addExpense,
  blockUser,
  closeMoneyRequest,
  countTransactions,
  deleteCashExpense,
  findRecipient,
  getMonthlyTotals,
  getProfile,
  getTransaction,
  getWallet,
  listBlockedUsers,
  listContacts,
  listExpenseCategories,
  listMoneyRequests,
  listTopups,
  listTransactions,
  monthOf,
  monthRange,
  payMoneyRequest,
  removeAvatar,
  removeBudget,
  requestMoney,
  sendMoney,
  setBudget,
  unblockUser,
  updateProfileName,
  uploadAvatar,
  type TransactionFilter,
  createCategory,
  deleteCategory,
  removeContact,
  renameContact,
  saveContact,
} from '@/src/services/wallet-api';
import { notifyMoneyReceived, notifyMoneyRequested } from '@/src/services/notifications';
import { usePrefsStore } from '@/src/store/prefs-store';
import { getSecurityStatus } from '@/src/services/security-api';
import { supabase } from '@/src/services/supabase';
import { useSessionStore } from '@/src/store/session-store';

export type { TransactionFilter } from '@/src/services/wallet-api';

/** Query keys. Everything is scoped under ['wallet', userId] so one invalidate refreshes all. */
export const walletKeys = {
  all: (uid: string) => ['wallet', uid] as const,
  profile: (uid: string) => ['wallet', uid, 'profile'] as const,
  balance: (uid: string) => ['wallet', uid, 'balance'] as const,
  transactions: (uid: string, filter: TransactionFilter, limit: number) =>
    ['wallet', uid, 'transactions', filter, limit] as const,
  transaction: (uid: string, id: string) => ['wallet', uid, 'transaction', id] as const,
  transactionCount: (uid: string) => ['wallet', uid, 'transaction-count'] as const,
  contacts: (uid: string) => ['wallet', uid, 'contacts'] as const,
  categories: (uid: string) => ['wallet', uid, 'categories'] as const,
  categoryTransactions: (uid: string, categoryId: string, month: string) =>
    ['wallet', uid, 'category-transactions', categoryId, month] as const,
  monthly: (uid: string, months: number) => ['wallet', uid, 'monthly', months] as const,
  security: (uid: string) => ['wallet', uid, 'security'] as const,
  topups: (uid: string) => ['wallet', uid, 'topups'] as const,
  requests: (uid: string) => ['wallet', uid, 'requests'] as const,
  blocked: (uid: string) => ['wallet', uid, 'blocked'] as const,
};

function useUserId(): string {
  // Screens using these hooks are only mounted inside the signed-in (app) stack.
  return useSessionStore((s) => s.session?.user.id ?? '');
}

export function useProfile() {
  const uid = useUserId();
  return useQuery({
    queryKey: walletKeys.profile(uid),
    queryFn: () => getProfile(uid),
    enabled: !!uid,
  });
}

export function useWallet() {
  const uid = useUserId();
  return useQuery({
    queryKey: walletKeys.balance(uid),
    queryFn: () => getWallet(uid),
    enabled: !!uid,
  });
}

export function useTransactions(filter: TransactionFilter = 'all', limit = 100) {
  const uid = useUserId();
  return useQuery({
    queryKey: walletKeys.transactions(uid, filter, limit),
    queryFn: () => listTransactions(uid, { filter, limit }),
    enabled: !!uid,
    // Asking for more rows keeps the ones on screen until they arrive (queryKey[3] is the filter).
    placeholderData: (rows, query) => (query?.queryKey[3] === filter ? rows : undefined),
  });
}

export function useRecentTransactions(limit = 5) {
  return useTransactions('all', limit);
}

/** Every transaction in a period, fetched when asked for (statements). */
export function usePeriodTransactions() {
  const uid = useUserId();
  return useMutation({
    mutationFn: (period: { from: string; before: string }) =>
      listTransactions(uid, { ...period, limit: Infinity }),
  });
}

export function useTransactionById(id?: string | string[]) {
  const uid = useUserId();
  const transactionId = (Array.isArray(id) ? id[0] : id) ?? '';
  return useQuery({
    queryKey: walletKeys.transaction(uid, transactionId),
    queryFn: () => getTransaction(transactionId),
    enabled: !!uid && !!transactionId,
  });
}

export function useTransactionCount() {
  const uid = useUserId();
  return useQuery({
    queryKey: walletKeys.transactionCount(uid),
    queryFn: () => countTransactions(uid),
    enabled: !!uid,
  });
}

export function useTopups() {
  const uid = useUserId();
  return useQuery({
    queryKey: walletKeys.topups(uid),
    queryFn: () => listTopups(),
    enabled: !!uid,
  });
}

export function useContacts() {
  const uid = useUserId();
  return useQuery({
    queryKey: walletKeys.contacts(uid),
    queryFn: listContacts,
    enabled: !!uid,
  });
}

/** Categories with what was spent in `month` (YYYY-MM-01, this month by default). */
export function useExpenseCategories(month = monthOf()) {
  const uid = useUserId();
  return useQuery({
    queryKey: [...walletKeys.categories(uid), month],
    queryFn: () => listExpenseCategories(month),
    enabled: !!uid,
  });
}

export function useCategoryTransactions(categoryId: string, month: string) {
  const uid = useUserId();
  return useQuery({
    queryKey: walletKeys.categoryTransactions(uid, categoryId, month),
    queryFn: () => listTransactions(uid, { ...monthRange(month), categoryId, limit: Infinity }),
    enabled: !!uid,
  });
}

export function useMonthlyTotals(months = 6) {
  const uid = useUserId();
  return useQuery({
    queryKey: walletKeys.monthly(uid, months),
    queryFn: () => getMonthlyTotals(months),
    enabled: !!uid,
  });
}

export function useSecurityStatus() {
  const uid = useUserId();
  return useQuery({
    queryKey: walletKeys.security(uid),
    queryFn: getSecurityStatus,
    enabled: !!uid,
  });
}

export function useFindRecipient() {
  return useMutation({ mutationFn: findRecipient });
}

/** Refreshes every wallet query for the signed-in user. */
export function useRefreshWallet() {
  const uid = useUserId();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: walletKeys.all(uid) });
}

export function useSendMoney() {
  const refresh = useRefreshWallet();
  return useMutation({ mutationFn: sendMoney, onSettled: refresh });
}

export function useMoneyRequests() {
  const uid = useUserId();
  return useQuery({
    queryKey: walletKeys.requests(uid),
    queryFn: listMoneyRequests,
    enabled: !!uid,
  });
}

export function useRequestMoney() {
  const refresh = useRefreshWallet();
  return useMutation({ mutationFn: requestMoney, onSettled: refresh });
}

export function usePayMoneyRequest() {
  const refresh = useRefreshWallet();
  return useMutation({ mutationFn: payMoneyRequest, onSettled: refresh });
}

export function useCloseMoneyRequest() {
  const refresh = useRefreshWallet();
  return useMutation({ mutationFn: closeMoneyRequest, onSettled: refresh });
}

export function useBlockedUsers() {
  const uid = useUserId();
  return useQuery({ queryKey: walletKeys.blocked(uid), queryFn: listBlockedUsers, enabled: !!uid });
}

export function useBlockUser() {
  const refresh = useRefreshWallet();
  return useMutation({ mutationFn: blockUser, onSettled: refresh });
}

export function useUnblockUser() {
  const refresh = useRefreshWallet();
  return useMutation({ mutationFn: unblockUser, onSettled: refresh });
}

export function useAddExpense() {
  const refresh = useRefreshWallet();
  return useMutation({ mutationFn: addExpense, onSettled: refresh });
}

export function useDeleteCashExpense() {
  const refresh = useRefreshWallet();
  return useMutation({ mutationFn: deleteCashExpense, onSuccess: refresh });
}

export function useUpdateProfileName() {
  const uid = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fullName: string) => updateProfileName(uid, fullName),
    onSettled: () => queryClient.invalidateQueries({ queryKey: walletKeys.profile(uid) }),
  });
}

export function useUploadAvatar() {
  const uid = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (photo: { uri: string; mimeType?: string | null }) => uploadAvatar(uid, photo),
    onSettled: () => queryClient.invalidateQueries({ queryKey: walletKeys.profile(uid) }),
  });
}

export function useRemoveAvatar() {
  const uid = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => removeAvatar(uid),
    onSettled: () => queryClient.invalidateQueries({ queryKey: walletKeys.profile(uid) }),
  });
}

export function useSetBudget() {
  const uid = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { categoryId: string; monthlyLimitCents: number | null }) =>
      input.monthlyLimitCents == null
        ? removeBudget({ userId: uid, categoryId: input.categoryId })
        : setBudget({
            userId: uid,
            categoryId: input.categoryId,
            monthlyLimitCents: input.monthlyLimitCents,
          }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: walletKeys.categories(uid) }),
  });
}

export function useCreateCategory() {
  const uid = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; icon: string; color: string }) =>
      createCategory({ userId: uid, ...input }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: walletKeys.categories(uid) }),
  });
}

export function useSaveContact() {
  const uid = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (contactId: string) => saveContact(uid, contactId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: walletKeys.contacts(uid) }),
  });
}

export function useRenameContact() {
  const uid = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { contactId: string; nickname: string | null }) =>
      renameContact({ userId: uid, ...input }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: walletKeys.contacts(uid) }),
  });
}

export function useRemoveContact() {
  const uid = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (contactId: string) => removeContact(uid, contactId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: walletKeys.contacts(uid) }),
  });
}

export function useDeleteCategory() {
  const uid = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCategory,
    onSettled: () => queryClient.invalidateQueries({ queryKey: walletKeys.categories(uid) }),
  });
}

/**
 * Listens for balance / transaction changes (e.g. money received from someone
 * else) and refreshes the cached data. Mount once inside the signed-in area.
 */
export function useWalletRealtime() {
  const uid = useUserId();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!uid) return;
    const refresh = () => queryClient.invalidateQueries({ queryKey: walletKeys.all(uid) });

    // Unique topic per mount: supabase.channel() returns an existing channel with
    // the same name, and removeChannel() is async, so a quick remount (Strict Mode,
    // Fast Refresh) would otherwise get the old, already-subscribed channel back.
    const channel = supabase
      .channel(`wallet-${uid}-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'wallets', filter: `user_id=eq.${uid}` },
        refresh
      )
      // Row-level security limits this to requests I sent or received.
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'money_requests' },
        async (payload) => {
          void refresh();
          const row = payload.new as { id?: string; payer_id?: string };
          if (
            payload.eventType !== 'INSERT' ||
            row.payer_id !== uid ||
            !usePrefsStore.getState().prefs.notificationsEnabled
          ) {
            return;
          }
          // The row has no name in it, so read the request the way the app shows it.
          const requests = await listMoneyRequests().catch(() => []);
          const request = requests.find((r) => r.id === row.id);
          if (request) void notifyMoneyRequested(request);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'transactions',
          filter: `user_id=eq.${uid}`,
        },
        (payload) => {
          refresh();
          const row = payload.new as {
            id?: string;
            type?: string;
            direction?: string;
            amount_cents?: number | string;
            currency?: string;
            counterparty_name?: string | null;
          };
          if (
            row.type === 'transfer' &&
            row.direction === 'in' &&
            usePrefsStore.getState().prefs.notificationsEnabled
          ) {
            void notifyMoneyReceived({
              amountCents: Number(row.amount_cents ?? 0),
              currency: row.currency ?? 'EGP',
              from: row.counterparty_name ?? undefined,
              transactionId: row.id,
            });
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [uid, queryClient]);
}
