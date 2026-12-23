import type { Transaction } from '@/src/types/wallet';

import { activityText, hasUnreadIncoming, matchesSearch } from '../activity';

function tx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: '1',
    type: 'expense',
    direction: 'out',
    amountCents: 125000,
    currency: 'EGP',
    category: 'Dining',
    icon: 'utensils',
    date: '2026-12-01T10:00:00Z',
    status: 'completed',
    affectsBalance: true,
    topupRefund: false,
    ...overrides,
  };
}

describe('matchesSearch', () => {
  const dinner = tx({ note: 'Search test dinner', recipient: 'Cafe Nile' });

  it('matches everything when the query is blank', () => {
    expect(matchesSearch(dinner, '')).toBe(true);
    expect(matchesSearch(dinner, '   ')).toBe(true);
  });

  it.each(['dining', 'DINNER', 'cafe', '1,250.00', '1250', '1,250', ' dinner '])(
    'matches %p',
    (q) => {
      expect(matchesSearch(dinner, q)).toBe(true);
    }
  );

  it.each(['groceries', '999', 'utensils'])('does not match %p', (q) => {
    expect(matchesSearch(dinner, q)).toBe(false);
  });

  it('matches the sender of incoming money', () => {
    expect(matchesSearch(tx({ type: 'transfer', direction: 'in', sender: 'Omar' }), 'omar')).toBe(
      true
    );
  });
});

describe('activityText', () => {
  it('describes each kind of row', () => {
    expect(activityText(tx({ type: 'transfer', direction: 'in', sender: 'Omar' }))).toEqual({
      title: 'Money received',
      body: 'Omar sent you EGP 1,250.00.',
    });
    expect(activityText(tx({ type: 'transfer', direction: 'out' })).body).toBe(
      'You sent EGP 1,250.00 to a contact.'
    );
    expect(
      activityText(tx({ type: 'transfer', recipient: 'Paymob', topupRefund: true })).title
    ).toBe('Top-up refunded');
    expect(activityText(tx({ type: 'income', direction: 'in' })).title).toBe('Money added');
    expect(activityText(tx())).toEqual({
      title: 'Expense paid',
      body: 'EGP 1,250.00 on Dining from your wallet.',
    });
    expect(activityText(tx({ affectsBalance: false }))).toEqual({
      title: 'Cash expense logged',
      body: 'EGP 1,250.00 on Dining.',
    });
  });
});

describe('hasUnreadIncoming', () => {
  const incoming = tx({ type: 'transfer', direction: 'in', date: '2026-12-10T00:00:00Z' });

  it('is false with no data', () => {
    expect(hasUnreadIncoming(undefined, null)).toBe(false);
    expect(hasUnreadIncoming([], null)).toBe(false);
  });

  it('only counts incoming money newer than the last visit', () => {
    expect(hasUnreadIncoming([incoming], null)).toBe(true);
    expect(hasUnreadIncoming([incoming], '2026-12-09T00:00:00Z')).toBe(true);
    expect(hasUnreadIncoming([incoming], '2026-12-11T00:00:00Z')).toBe(false);
    expect(hasUnreadIncoming([tx({ date: '2026-12-10T00:00:00Z' })], null)).toBe(false);
  });
});
