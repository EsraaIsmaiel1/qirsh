export type TransactionType = 'income' | 'expense' | 'transfer';
export type TransactionDirection = 'in' | 'out';
export type TransactionStatus = 'completed' | 'pending' | 'failed';

export interface Transaction {
  id: string;
  type: TransactionType;
  /** 'in' adds to the wallet, 'out' takes from it. Transfers can be either. */
  direction: TransactionDirection;
  amountCents: number;
  currency: string;
  category: string;
  icon: string;
  recipient?: string;
  sender?: string;
  /** The other person's user id, unless they deleted their account. */
  counterpartyId?: string;
  date: string;
  status: TransactionStatus;
  note?: string;
  /** false when the row was only logged for tracking (e.g. a cash expense). */
  affectsBalance: boolean;
  balanceAfterCents?: number;
  /** true when a refunded top-up was taken back out of the wallet (not money sent to someone). */
  topupRefund: boolean;
}

export interface Profile {
  id: string;
  fullName: string;
  email: string;
  walletTag: string;
  preferredCurrency: 'EGP' | 'USD';
  avatarUrl?: string;
}

export interface Wallet {
  id: string;
  currency: string;
  balanceCents: number;
}

/** Someone you can send money to. */
export interface Contact {
  id: string;
  name: string;
  walletTag: string;
  avatar: string;
  nickname?: string;
  /** The person's own name, shown under a nickname. */
  fullName?: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  /** Spent in the month asked for. */
  spentCents: number;
  /** Monthly budget, or null if the user hasn't set one. */
  budgetCents: number | null;
  /** true for a category the user created (can be deleted), false for built-ins. */
  custom: boolean;
}

export interface MonthlyTotal {
  /** First day of the month, YYYY-MM-DD. */
  month: string;
  inCents: number;
  outCents: number;
  expenseCents: number;
}

/** One person asking another for money. */
export type MoneyRequest = {
  id: string;
  /** True when someone is asking me. */
  incoming: boolean;
  /** The person asking me, or the one I asked. */
  other: Contact;
  amountCents: number;
  currency: string;
  note?: string;
  status: 'pending' | 'paid' | 'declined' | 'cancelled';
  createdAt: string;
};
