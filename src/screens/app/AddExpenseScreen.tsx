import { subDays } from 'date-fns';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { showAlert } from '@/src/components/AppAlert';
import { Text, TextInput } from '@/src/components/ui/Text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { EmptyState, ErrorState, LoadingState } from '@/src/components/wallet/States';
import { useAddExpense, useExpenseCategories, useWallet } from '@/src/hooks/use-wallet-data';
import { usePinGate } from '@/src/hooks/use-pin-gate';
import { monthOf, walletErrorMessage } from '@/src/services/wallet-api';
import {
  formatCents,
  newIdempotencyKey,
  parseAmountToCents,
  sanitizeAmountInput,
} from '@/src/utils/money';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { formatDate, useT } from '@/src/i18n';

// shortcut: cash can be logged up to a month back; the database allows a year if this grows.
const DAYS_BACK = 31;

type Step = 'amount' | 'category' | 'confirm';

export default function AddExpenseScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const categoriesQuery = useExpenseCategories();
  const wallet = useWallet();
  const addExpense = useAddExpense();
  const { authorize, pinModal } = usePinGate();
  const [authorizing, setAuthorizing] = useState(false);

  const [step, setStep] = useState<Step>('amount');
  const [amount, setAmount] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [paidFromWallet, setPaidFromWallet] = useState(true);
  const [daysAgo, setDaysAgo] = useState(0);
  const idempotencyKey = useRef<string>(newIdempotencyKey());

  const expenseCategories = categoriesQuery.data ?? [];
  const cat = expenseCategories.find((c) => c.id === selectedCategory);
  const spentDaysAgo = paidFromWallet ? 0 : daysAgo;
  // The budget that matters is the one for the month the money was spent in.
  const spentMonth = useExpenseCategories(monthOf(subDays(new Date(), spentDaysAgo)));
  const spentMonthCat = spentMonth.data?.find((c) => c.id === selectedCategory);
  const amountCents = parseAmountToCents(amount);
  const currency = wallet.data?.currency ?? 'EGP';
  const balanceCents = wallet.data?.balanceCents;
  const overBalance =
    paidFromWallet && amountCents != null && balanceCents != null && amountCents > balanceCents;
  const loading = addExpense.isPending || authorizing;

  const handleBack = () => {
    if (loading) return;
    if (step === 'category') setStep('amount');
    else if (step === 'confirm') setStep('category');
    else router.back();
  };

  const handleAmountNext = () => {
    if (amountCents != null) setStep('category');
  };

  const handleConfirm = async () => {
    if (!cat || amountCents == null || loading || overBalance) return;
    // Only spending from the wallet needs the PIN; cash expenses are just tracked.
    let authToken: string | undefined;
    if (paidFromWallet) {
      setAuthorizing(true);
      const auth = await authorize({
        title: t('Confirm with PIN'),
        subtitle: t('Pay {amount} for {category} from your wallet', {
          amount: `${currency} ${formatCents(amountCents)}`,
          category: cat.name,
        }),
      });
      setAuthorizing(false);
      if (!auth) return;
      authToken = auth.token;
    }
    try {
      await addExpense.mutateAsync({
        amountCents,
        categoryId: cat.id,
        note,
        deductFromWallet: paidFromWallet,
        idempotencyKey: idempotencyKey.current,
        authToken,
        spentAt: spentDaysAgo > 0 ? subDays(new Date(), spentDaysAgo) : undefined,
      });
      router.replace('/(app)/(tabs)/home');
    } catch (e) {
      showAlert(t("Couldn't save expense"), walletErrorMessage(e));
    }
  };

  if (step === 'amount') {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
        <Header title={t('Add Expense')} showBack onBack={handleBack} />
        <View style={styles.center}>
          <Text style={[styles.hint, { color: palette.mutedForeground }]}>{t('Expense Amount')}</Text>
          <View style={styles.amountRow}>
            <Text style={[styles.currency, { color: palette.mutedForeground }]}>EGP</Text>
            <TextInput
              value={amount}
              onChangeText={(text) => setAmount(sanitizeAmountInput(text))}
              placeholder="0.00"
              placeholderTextColor={palette.mutedForeground}
              keyboardType="decimal-pad"
              style={[styles.amountInput, { color: palette.error }]}
            />
          </View>
          <GradientButton
            variant="error"
            title={t('Continue')}
            onPress={handleAmountNext}
            disabled={amountCents == null}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (step === 'category') {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
        <Header title={t('Select Category')} showBack onBack={handleBack} />
        <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
          {categoriesQuery.isLoading ? <LoadingState /> : null}
          {categoriesQuery.isError ? (
            <ErrorState
              message={walletErrorMessage(categoriesQuery.error)}
              onRetry={() => categoriesQuery.refetch()}
            />
          ) : null}
          {categoriesQuery.isSuccess && expenseCategories.length === 0 ? (
            <EmptyState
              icon="tag"
              title={t('No categories')}
              subtitle={t('Categories could not be found.')}
            />
          ) : null}
          <View style={styles.gridInner}>
            {expenseCategories.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => {
                  setSelectedCategory(c.id);
                  idempotencyKey.current = newIdempotencyKey();
                  setStep('confirm');
                }}
                style={[
                  styles.catCell,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
                accessibilityRole="button"
              >
                <View
                  style={[
                    styles.catIcon,
                    { backgroundColor: `${c.color}33`, borderColor: `${c.color}44` },
                  ]}
                >
                  <DynamicIcon name={c.icon} size={28} color={c.color} />
                </View>
                <Text style={[styles.catName, { color: palette.foreground }]}>{c.name}</Text>
                <Text style={[styles.catBudget, { color: palette.mutedForeground }]}>
                  {c.budgetCents != null
                    ? `${formatCents(c.spentCents)} / ${formatCents(c.budgetCents)}`
                    : t('{amount} this month', { amount: formatCents(c.spentCents) })}
                </Text>
              </Pressable>
            ))}
            {categoriesQuery.isSuccess ? (
              <Pressable
                onPress={() => router.push('/(app)/budgets')}
                style={[styles.catCell, styles.newCatCell, { borderColor: palette.border }]}
                accessibilityRole="button"
              >
                <View style={[styles.catIcon, { backgroundColor: palette.muted }]}>
                  <DynamicIcon name="plus" size={28} color={palette.primary} />
                </View>
                <Text style={[styles.catName, { color: palette.primary }]}>{t('New category')}</Text>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const amt = amountCents ?? 0;
  const remaining =
    spentMonthCat && spentMonthCat.budgetCents != null
      ? spentMonthCat.budgetCents - spentMonthCat.spentCents - amt
      : null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Confirm Expense')} showBack onBack={handleBack} />
      <ScrollView contentContainerStyle={styles.confirmScroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.centerHint, { color: palette.mutedForeground }]}>
            {t('Expense Amount')}
          </Text>
        <Text style={[styles.bigAmount, { color: palette.error }]}>
          -{currency} {formatCents(amt)}
        </Text>

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <View style={styles.catRow}>
            <View
              style={[
                styles.catIconLg,
                {
                  backgroundColor: cat ? `${cat.color}33` : palette.muted,
                },
              ]}
            >
              <DynamicIcon
                name={cat?.icon ?? 'help-circle'}
                size={28}
                color={cat?.color ?? palette.foreground}
              />
            </View>
            <View>
              <Text style={[styles.smallMuted, { color: palette.mutedForeground }]}>{t('Category')}</Text>
              <Text style={[styles.catTitle, { color: palette.foreground }]}>{cat?.name}</Text>
            </View>
          </View>
          <View style={[styles.divider, { borderColor: palette.border }]} />
          <View style={styles.rowBetween}>
            <Text style={{ color: palette.mutedForeground }}>{t('Budget Left After This')}</Text>
            <Text
              style={{
                fontWeight: '700',
                color: remaining != null && remaining < 0 ? palette.error : palette.foreground,
              }}
            >
              {!spentMonthCat
                ? '…'
                : remaining == null
                  ? t('No budget set')
                  : `${remaining < 0 ? '-' : ''}${currency} ${formatCents(Math.abs(remaining))}`}
            </Text>
          </View>
          <View style={[styles.rowBetween, { alignItems: 'center' }]}>
            <View style={{ flex: 1, paddingEnd: 12 }}>
              <Text style={{ color: palette.foreground, fontWeight: '600' }}>{t('Paid from wallet')}</Text>
              <Text style={{ color: palette.mutedForeground, fontSize: 12, marginTop: 2 }}>
                {paidFromWallet
                  ? t('Deducted from your balance')
                  : t('Paid another way (cash/card), only tracked')}
              </Text>
            </View>
            <Switch
              value={paidFromWallet}
              onValueChange={setPaidFromWallet}
              disabled={loading}
              trackColor={{ true: palette.primary, false: palette.muted }}
            />
          </View>
          {!paidFromWallet ? (
            <View>
              <Text style={[styles.smallMuted, { color: palette.mutedForeground }]}>
                {t('When did you spend it?')}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.days}
              >
                {Array.from({ length: DAYS_BACK + 1 }, (_, n) => {
                  const active = n === daysAgo;
                  return (
                    <Pressable
                      key={n}
                      onPress={() => setDaysAgo(n)}
                      disabled={loading}
                      style={[
                        styles.day,
                        { backgroundColor: active ? palette.primary : palette.muted },
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text
                        style={{
                          fontWeight: '600',
                          color: active ? palette.primaryForeground : palette.foreground,
                        }}
                      >
                        {n === 0
                          ? t('Today')
                          : n === 1
                            ? t('Yesterday')
                            : formatDate(subDays(new Date(), n), 'EEE d MMM')}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
          {overBalance && balanceCents != null ? (
            <Text style={{ color: palette.error, fontSize: 13, marginTop: 4 }}>
              {t(
                'Not enough balance (available {amount}). Turn off "Paid from wallet" to only track it.',
                { amount: `${currency} ${formatCents(balanceCents)}` }
              )}
            </Text>
          ) : null}
        </View>

        <Text style={[styles.label, { color: palette.foreground }]}>{t('Add Note (Optional)')}</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={t('What did you spend on?')}
          placeholderTextColor={palette.mutedForeground}
          maxLength={280}
          editable={!loading}
          multiline
          style={[styles.textarea, { backgroundColor: palette.muted, color: palette.foreground }]}
        />

        <GradientButton
          variant="error"
          title={loading ? t('Processing...') : t('Confirm Expense')}
          onPress={handleConfirm}
          loading={loading}
          disabled={overBalance}
        />
        {pinModal}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, paddingHorizontal: 17, justifyContent: 'center', paddingBottom: 40 },
  hint: { textAlign: 'center', marginBottom: 8, fontSize: 14 },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
    gap: 8,
  },
  currency: { fontSize: 28, fontWeight: '800' },
  amountInput: { fontSize: 48, fontWeight: '800', minWidth: 120, textAlign: 'center', padding: 0 },
  grid: { padding: 24, paddingBottom: 40 },
  gridInner: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  catCell: {
    width: '48%',
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    alignItems: 'center',
    marginBottom: 4,
  },
  catIcon: {
    width: 64,
    height: 64,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  newCatCell: {
    borderWidth: 1,
    borderStyle: 'dashed',
    justifyContent: 'center',
  },
  catName: { fontWeight: '700', fontSize: 15, marginBottom: 6, textAlign: 'center' },
  catBudget: { fontSize: 11, textAlign: 'center' },
  confirmScroll: { padding: 24, paddingBottom: 40 },
  centerHint: { textAlign: 'center', marginBottom: 8 },
  bigAmount: { textAlign: 'center', fontSize: 40, fontWeight: '800', marginBottom: 24 },
  card: {
    borderRadius: 24,
    padding: 20,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 20,
  },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 8 },
  catIconLg: {
    width: 64,
    height: 64,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallMuted: { fontSize: 13, marginBottom: 4 },
  catTitle: { fontSize: 18, fontWeight: '700' },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, marginVertical: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  days: { gap: 8, paddingVertical: 4 },
  day: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 12 },
  label: { fontWeight: '600', marginBottom: 8 },
  textarea: {
    borderRadius: 16,
    padding: 16,
    minHeight: 88,
    textAlignVertical: 'top',
    marginBottom: 24,
  },
});
