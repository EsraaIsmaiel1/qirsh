import type { ExpenseCategory } from '@/src/types/wallet';

import { budgetWarnings } from '../budget';

const category = (name: string, spentCents: number, budgetCents: number | null) =>
  ({ id: name, name, spentCents, budgetCents }) as ExpenseCategory;

describe('budgetWarnings', () => {
  it('lists budgets from 80% used, the most used first', () => {
    const warnings = budgetWarnings([
      category('fine', 7999, 10000),
      category('near', 8000, 10000),
      category('over', 12000, 10000),
      category('no budget', 50000, null),
      category('unspent', 0, 10000),
    ]);
    expect(warnings.map((w) => [w.name, w.leftCents])).toEqual([
      ['over', -2000],
      ['near', 2000],
    ]);
  });
});
