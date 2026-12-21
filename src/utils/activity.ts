import type { Transaction } from '@/src/types/wallet';

import { formatCents, formatMoney } from './money';

/** Turns a ledger row into a one-line activity message for the notifications feed. */
export function activityText(tx: Transaction): { title: string; body: string } {
  const amount = formatMoney(tx.amountCents, tx.currency);
  if (tx.type === 'transfer' && tx.direction === 'in') {
    return {
      title: 'Money received',
      body: `${tx.sender ?? 'Someone'} sent you ${amount}.`,
    };
  }
  if (tx.type === 'transfer') {
    return {
      title: 'Money sent',
      body: `You sent ${amount} to ${tx.recipient ?? 'a contact'}.`,
    };
  }
  if (tx.type === 'income') {
    return {
      title: 'Money added',
      body: `${amount} was added to your wallet.`,
    };
  }
  return {
    title: tx.affectsBalance ? 'Expense paid' : 'Cash expense logged',
    body: `${amount} on ${tx.category}${tx.affectsBalance ? ' from your wallet' : ''}.`,
  };
}

/** True when there is incoming money newer than the last time the notifications screen was opened. */
export function hasUnreadIncoming(list: Transaction[] | undefined, seenAt: string | null): boolean {
  if (!list) return false;
  const seen = seenAt ? new Date(seenAt).getTime() : 0;
  return list.some((t) => t.direction === 'in' && new Date(t.date).getTime() > seen);
}

/**
 * Case-insensitive match on who, what and how much: category, sender, recipient,
 * note, and the amount as shown ("1,250.00") or typed ("1250").
 */
export function matchesSearch(tx: Transaction, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const amount = formatCents(tx.amountCents);
  return [tx.category, tx.sender, tx.recipient, tx.note, amount, amount.replace(/,/g, '')].some(
    (field) => field?.toLowerCase().includes(q)
  );
}
