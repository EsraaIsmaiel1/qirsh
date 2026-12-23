import type { ExpenseCategory } from '@/src/types/wallet';

/** Share of a budget that counts as nearly used up. */
export const NEAR_LIMIT = 0.8;

/** Categories that are over budget or close to it, the most used first. */
export function budgetWarnings(categories: ExpenseCategory[]) {
  return categories
    .flatMap((c) =>
      c.budgetCents
        ? [{ ...c, budgetCents: c.budgetCents, leftCents: c.budgetCents - c.spentCents }]
        : []
    )
    .filter((c) => c.spentCents >= c.budgetCents * NEAR_LIMIT)
    .sort((a, b) => b.spentCents / b.budgetCents - a.spentCents / a.budgetCents);
}
