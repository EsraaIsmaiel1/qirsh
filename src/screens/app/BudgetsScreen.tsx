import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, TextInput } from '@/src/components/ui/Text';
import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { Header } from '@/src/components/wallet/Header';
import { EmptyState, ErrorState, LoadingState } from '@/src/components/wallet/States';
import {
  useCreateCategory,
  useDeleteCategory,
  useExpenseCategories,
  useSetBudget,
  useWallet,
} from '@/src/hooks/use-wallet-data';
import { validateCategoryName, walletErrorMessage } from '@/src/services/wallet-api';
import type { ExpenseCategory } from '@/src/types/wallet';
import { NEAR_LIMIT } from '@/src/utils/budget';
import { formatCents, parseAmountToCents, sanitizeAmountInput } from '@/src/utils/money';
import type { WalletPalette } from '@/src/utils/wallet-theme';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { formatDate, t, useT } from '@/src/i18n';

const ICONS = [
  'tag',
  'home',
  'coffee',
  'gift',
  'plane',
  'paw',
  'shopping-cart',
  'car',
  'utensils',
  'shopping-bag',
  'zap',
  'ticket',
  'heart-pulse',
  'book-open',
  'users',
  'cash',
];
const COLORS = [
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#ec4899',
  '#ef4444',
  '#8b5cf6',
  '#14b8a6',
  '#6366f1',
];

export default function BudgetsScreen() {
  const { palette } = useWalletTheme();
  useT();
  const categories = useExpenseCategories();
  const wallet = useWallet();
  const currency = wallet.data?.currency ?? 'EGP';
  const [editingId, setEditingId] = useState<string | null>(null);

  // Budgeted categories first, then the rest by name.
  const list = useMemo(
    () =>
      [...(categories.data ?? [])].sort((a, b) => {
        const aHas = a.budgetCents != null ? 0 : 1;
        const bHas = b.budgetCents != null ? 0 : 1;
        return aHas - bHas || a.name.localeCompare(b.name);
      }),
    [categories.data]
  );

  const totals = useMemo(() => {
    const budgeted = list.filter((c) => c.budgetCents != null);
    return {
      budget: budgeted.reduce((s, c) => s + (c.budgetCents ?? 0), 0),
      spent: budgeted.reduce((s, c) => s + c.spentCents, 0),
      count: budgeted.length,
    };
  }, [list]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Budgets & categories')} showBack />
      {categories.isLoading ? (
        <LoadingState />
      ) : categories.isError ? (
        <ErrorState
          message={walletErrorMessage(categories.error)}
          onRetry={() => categories.refetch()}
        />
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={categories.isRefetching}
                onRefresh={() => void categories.refetch()}
                tintColor={palette.primary}
              />
            }
          >
            <View style={[styles.summary, { backgroundColor: palette.primary }]}>
              <Text style={styles.summaryLabel}>{formatDate(new Date(), 'MMMM yyyy')}</Text>
              {totals.count > 0 ? (
                <>
                  <Text style={styles.summaryValue}>
                    {currency} {formatCents(totals.spent)}
                    <Text style={styles.summaryOf}>
                      {'  '}
                      {t('of {amount}', { amount: formatCents(totals.budget) })}
                    </Text>
                  </Text>
                  <ProgressBar
                    ratio={totals.budget > 0 ? totals.spent / totals.budget : 1}
                    fill="#F0B341"
                    track="rgba(255,255,255,0.25)"
                  />
                  <Text style={styles.summarySub}>
                    {totals.spent > totals.budget
                      ? t('Over budget by {amount}', {
                          amount: `${currency} ${formatCents(totals.spent - totals.budget)}`,
                        })
                      : totals.count === 1
                        ? t('{amount} left across 1 category', {
                            amount: `${currency} ${formatCents(totals.budget - totals.spent)}`,
                          })
                        : t('{amount} left across {count} categories', {
                            amount: `${currency} ${formatCents(totals.budget - totals.spent)}`,
                            count: totals.count,
                          })}
                  </Text>
                </>
              ) : (
                <Text style={styles.summarySub}>
                  {t(
                    "No budgets yet. Tap a category below to set a monthly limit. You'll see what is left before you confirm each expense."
                  )}
                </Text>
              )}
            </View>

            {list.length === 0 ? (
              <EmptyState icon="tag" title={t('No categories')} />
            ) : (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: palette.card,
                    borderColor: palette.border,
                  },
                ]}
              >
                {list.map((c, i) => (
                  <BudgetRow
                    key={c.id}
                    category={c}
                    currency={currency}
                    palette={palette}
                    last={i === list.length - 1}
                    editing={editingId === c.id}
                    onToggle={() => setEditingId(editingId === c.id ? null : c.id)}
                    onDone={() => setEditingId(null)}
                  />
                ))}
              </View>
            )}

            <NewCategory palette={palette} existing={list.map((c) => c.name)} />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

function BudgetRow({
  category,
  currency,
  palette,
  last,
  editing,
  onToggle,
  onDone,
}: {
  category: ExpenseCategory;
  currency: string;
  palette: WalletPalette;
  last: boolean;
  editing: boolean;
  onToggle: () => void;
  onDone: () => void;
}) {
  const setBudget = useSetBudget();
  const deleteCategory = useDeleteCategory();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [amount, setAmount] = useState(
    category.budgetCents != null ? (category.budgetCents / 100).toFixed(2) : ''
  );
  const [error, setError] = useState<string | null>(null);

  const budget = category.budgetCents;
  const ratio = budget != null && budget > 0 ? category.spentCents / budget : 0;
  const over = budget != null && category.spentCents > budget;
  const barColor = over ? palette.error : ratio >= NEAR_LIMIT ? palette.warning : palette.success;

  const save = async (cents: number | null) => {
    setError(null);
    try {
      await setBudget.mutateAsync({
        categoryId: category.id,
        monthlyLimitCents: cents,
      });
      if (cents == null) setAmount('');
      onDone();
    } catch (e) {
      setError(walletErrorMessage(e));
    }
  };

  const remove = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setError(null);
    try {
      await deleteCategory.mutateAsync(category.id);
      onDone();
    } catch (e) {
      setConfirmDelete(false);
      setError(walletErrorMessage(e));
    }
  };

  const parsed = parseAmountToCents(amount);

  return (
    <View
      style={[
        styles.row,
        !last && {
          borderBottomColor: palette.border,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      <Pressable
        onPress={onToggle}
        style={styles.rowHead}
        accessibilityRole="button"
        accessibilityLabel={t('{name} budget', { name: category.name })}
        accessibilityState={{ expanded: editing }}
      >
        <View style={[styles.icon, { backgroundColor: `${category.color}26` }]}>
          <DynamicIcon name={category.icon} size={20} color={category.color} />
        </View>
        <View style={styles.rowMid}>
          <Text style={[styles.rowTitle, { color: palette.foreground }]} numberOfLines={1}>
            {category.name}
          </Text>
          <Text style={[styles.rowSub, { color: over ? palette.error : palette.mutedForeground }]}>
            {budget != null
              ? `${t('{spent} of {budget}', { spent: formatCents(category.spentCents), budget: formatCents(budget) })}${over ? ` · ${t('over')}` : ''}`
              : category.spentCents > 0
                ? t('{amount} spent · no budget', { amount: formatCents(category.spentCents) })
                : t('No budget')}
          </Text>
        </View>
        <DynamicIcon
          name={editing ? 'x' : budget != null ? 'chevron-right' : 'plus'}
          size={20}
          color={palette.mutedForeground}
        />
      </Pressable>

      {budget != null ? <ProgressBar ratio={ratio} fill={barColor} track={palette.muted} /> : null}

      {editing ? (
        <View style={styles.editor}>
          <View style={[styles.amountRow, { backgroundColor: palette.muted }]}>
            <Text style={[styles.currency, { color: palette.mutedForeground }]}>{currency}</Text>
            <TextInput
              value={amount}
              onChangeText={(text) => {
                setAmount(sanitizeAmountInput(text));
                setError(null);
              }}
              placeholder={t('Monthly limit')}
              placeholderTextColor={palette.mutedForeground}
              keyboardType="decimal-pad"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => parsed && save(parsed)}
              style={[styles.amountInput, { color: palette.foreground }]}
              accessibilityLabel={t('Monthly limit for {name}', { name: category.name })}
            />
          </View>
          {error ? (
            <Text style={[styles.error, { color: palette.error }]} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <View style={styles.editorActions}>
            {budget != null ? (
              <Pressable
                onPress={() => save(null)}
                disabled={setBudget.isPending}
                style={[styles.btn, { backgroundColor: palette.errorLight }]}
                accessibilityRole="button"
              >
                <Text style={[styles.btnText, { color: palette.error }]}>{t('Remove')}</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => parsed && save(parsed)}
              disabled={!parsed || setBudget.isPending}
              style={[
                styles.btn,
                styles.btnGrow,
                {
                  backgroundColor: palette.primary,
                  opacity: !parsed || setBudget.isPending ? 0.5 : 1,
                },
              ]}
              accessibilityRole="button"
            >
              <Text style={[styles.btnText, { color: palette.primaryForeground }]}>
                {setBudget.isPending
                  ? t('Saving...')
                  : budget != null
                    ? t('Update budget')
                    : t('Set budget')}
              </Text>
            </Pressable>
          </View>
          {category.custom ? (
            <Pressable
              onPress={remove}
              disabled={deleteCategory.isPending}
              style={[
                styles.btn,
                {
                  backgroundColor: confirmDelete ? palette.error : 'transparent',
                  borderColor: palette.error,
                  borderWidth: 1,
                },
              ]}
              accessibilityRole="button"
            >
              <Text style={[styles.btnText, { color: confirmDelete ? '#fff' : palette.error }]}>
                {deleteCategory.isPending
                  ? t('Deleting...')
                  : confirmDelete
                    ? t('Tap again to delete {name}', { name: category.name })
                    : t('Delete category')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function NewCategory({ palette, existing }: { palette: WalletPalette; existing: string[] }) {
  const create = useCreateCategory();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState(ICONS[0]);
  const [color, setColor] = useState(COLORS[0]);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setOpen(false);
    setName('');
    setIcon(ICONS[0]);
    setColor(COLORS[0]);
    setError(null);
  };

  const save = async () => {
    const result = validateCategoryName(name, existing);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setError(null);
    try {
      await create.mutateAsync({ name: result.name, icon, color });
      reset();
    } catch (e) {
      setError(walletErrorMessage(e));
    }
  };

  if (!open) {
    return (
      <Pressable
        onPress={() => setOpen(true)}
        style={[styles.newBtn, { borderColor: palette.border }]}
        accessibilityRole="button"
      >
        <DynamicIcon name="plus" size={20} color={palette.primary} />
        <Text style={[styles.btnText, { color: palette.primary }]}>{t('New category')}</Text>
      </Pressable>
    );
  }

  return (
    <View
      style={[
        styles.card,
        styles.newCard,
        { backgroundColor: palette.card, borderColor: palette.border },
      ]}
    >
      <View style={styles.rowHead}>
        <View style={[styles.icon, { backgroundColor: `${color}26` }]}>
          <DynamicIcon name={icon} size={20} color={color} />
        </View>
        <TextInput
          value={name}
          onChangeText={(text) => {
            setName(text);
            setError(null);
          }}
          placeholder={t('Category name')}
          placeholderTextColor={palette.mutedForeground}
          maxLength={40}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={save}
          accessibilityLabel={t('New category name')}
          style={[styles.nameInput, { color: palette.foreground, backgroundColor: palette.muted }]}
        />
      </View>

      <Text style={[styles.pickLabel, { color: palette.mutedForeground }]}>{t('Icon')}</Text>
      <View style={styles.pickRow}>
        {ICONS.map((i) => (
          <Pressable
            key={i}
            onPress={() => setIcon(i)}
            style={[
              styles.pickIcon,
              { backgroundColor: i === icon ? `${color}33` : palette.muted },
              i === icon && { borderColor: color, borderWidth: 2 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t('Icon {name}', { name: i })}
            accessibilityState={{ selected: i === icon }}
          >
            <DynamicIcon name={i} size={20} color={i === icon ? color : palette.mutedForeground} />
          </Pressable>
        ))}
      </View>

      <Text style={[styles.pickLabel, { color: palette.mutedForeground }]}>{t('Colour')}</Text>
      <View style={styles.pickRow}>
        {COLORS.map((c) => (
          <Pressable
            key={c}
            onPress={() => setColor(c)}
            style={[
              styles.swatch,
              { backgroundColor: c },
              c === color && {
                borderColor: palette.foreground,
                borderWidth: 3,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t('Colour {name}', { name: c })}
            accessibilityState={{ selected: c === color }}
          />
        ))}
      </View>

      {error ? (
        <Text style={[styles.error, { color: palette.error }]} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      <View style={styles.editorActions}>
        <Pressable
          onPress={reset}
          style={[styles.btn, { backgroundColor: palette.muted }]}
          accessibilityRole="button"
        >
          <Text style={[styles.btnText, { color: palette.foreground }]}>{t('Cancel')}</Text>
        </Pressable>
        <Pressable
          onPress={save}
          disabled={create.isPending}
          style={[
            styles.btn,
            styles.btnGrow,
            {
              backgroundColor: palette.primary,
              opacity: create.isPending ? 0.5 : 1,
            },
          ]}
          accessibilityRole="button"
        >
          <Text style={[styles.btnText, { color: palette.primaryForeground }]}>
            {create.isPending ? t('Saving...') : t('Add category')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function ProgressBar({ ratio, fill, track }: { ratio: number; fill: string; track: string }) {
  const pct = Math.max(0, Math.min(1, ratio)) * 100;
  return (
    <View style={[styles.track, { backgroundColor: track }]}>
      <View style={[styles.fill, { width: `${pct}%`, backgroundColor: fill }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 40, gap: 16 },
  summary: { borderRadius: 24, padding: 20 },
  summaryLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '600',
  },
  summaryValue: {
    color: '#fff',
    fontSize: 26,
    fontWeight: '800',
    marginTop: 6,
  },
  summaryOf: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 15,
    fontWeight: '600',
  },
  summarySub: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    marginTop: 10,
    lineHeight: 19,
  },
  card: {
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
  },
  row: { paddingVertical: 14 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMid: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 13, marginTop: 2 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 12 },
  fill: { height: 6, borderRadius: 3 },
  editor: { marginTop: 14, gap: 10 },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  currency: { fontSize: 15, fontWeight: '700' },
  amountInput: { flex: 1, fontSize: 18, fontWeight: '700', padding: 0 },
  error: { fontSize: 13, fontWeight: '600' },
  editorActions: { flexDirection: 'row', gap: 10 },
  btn: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnGrow: { flex: 1 },
  btnText: { fontSize: 15, fontWeight: '700' },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  newCard: { paddingVertical: 16, gap: 10 },
  nameInput: {
    flex: 1,
    fontSize: 15,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pickLabel: { fontSize: 13, fontWeight: '600', marginTop: 4 },
  pickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pickIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: 32, height: 32, borderRadius: 16 },
});
