import type { Transaction } from '@/src/types/wallet';

import { formatCents, formatMoney } from './money';
import { t } from '@/src/i18n';

/** Turns a ledger row into a one-line activity message for the notifications feed. */
export function activityText(tx: Transaction): { title: string; body: string } {
  const amount = formatMoney(tx.amountCents, tx.currency);
  if (tx.type === 'transfer' && tx.direction === 'in') {
    return {
      title: t('Money received'),
      body: tx.sender
        ? t('{name} sent you {amount}.', { name: tx.sender, amount })
        : t('Someone sent you {amount}.', { amount }),
    };
  }
  if (tx.topupRefund) {
    return {
      title: t('Top-up refunded'),
      body: t('{amount} from a refunded top-up was taken out of your wallet.', { amount }),
    };
  }
  if (tx.type === 'transfer') {
    return {
      title: t('Money sent'),
      body: tx.recipient
        ? t('You sent {amount} to {name}.', { amount, name: tx.recipient })
        : t('You sent {amount} to a contact.', { amount }),
    };
  }
  if (tx.type === 'income') {
    return {
      title: t('Money added'),
      body: t('{amount} was added to your wallet.', { amount }),
    };
  }
  return {
    title: tx.affectsBalance ? t('Expense paid') : t('Cash expense logged'),
    body: tx.affectsBalance
      ? t('{amount} on {category} from your wallet.', { amount, category: tx.category })
      : t('{amount} on {category}.', { amount, category: tx.category }),
  };
}

export function statusLabel(status: Transaction['status']): string {
  if (status === 'pending') return t('Pending');
  if (status === 'failed') return t('Failed');
  return t('Completed');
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
