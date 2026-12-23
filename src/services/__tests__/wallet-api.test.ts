import { supabase } from '../supabase';
import {
  addExpense,
  blockUser,
  listBlockedUsers,
  listMoneyRequests,
  listTransactions,
  monthOf,
  monthRange,
  normalizeNickname,
  topupState,
  type Topup,
  unblockUser,
  uploadAvatar,
  validateCategoryName,
  WalletApiError,
  walletErrorMessage,
} from '../wallet-api';

// Jest hoists this above the imports. The real client needs env vars and AsyncStorage;
// these tests never hit the network.
jest.mock('../supabase', () => ({
  supabase: { from: jest.fn(), rpc: jest.fn(), storage: { from: jest.fn() } },
}));

describe('validateCategoryName', () => {
  const existing = ['Dining', 'Transport'];

  it('trims and collapses spaces', () => {
    expect(validateCategoryName('  Pet   food ', existing)).toEqual({ name: 'Pet food' });
  });

  it.each([
    ['', 'Please enter a category name.'],
    ['   ', 'Please enter a category name.'],
    [' dining ', 'You already have a category with that name.'],
    ['TRANSPORT', 'You already have a category with that name.'],
    ['x'.repeat(41), 'Category name is too long (40 characters max).'],
  ])('rejects %p', (input, error) => {
    expect(validateCategoryName(input, existing)).toEqual({ error });
  });

  it('accepts exactly 40 characters', () => {
    expect(validateCategoryName('x'.repeat(40), existing)).toEqual({ name: 'x'.repeat(40) });
  });
});

describe('addExpense', () => {
  const expense = { amountCents: 500, categoryId: 'c', idempotencyKey: 'k' };
  const spentAt = new Date(2026, 11, 1);

  it.each([
    ['cash on an earlier day', { deductFromWallet: false, spentAt }, 'add_cash_expense'],
    ['cash today', { deductFromWallet: false }, 'add_expense'],
    // A wallet payment must never skip add_expense, which checks the PIN.
    ['a wallet payment', { deductFromWallet: true, spentAt }, 'add_expense'],
  ])('%s', async (_, input, fn) => {
    (supabase.rpc as jest.Mock).mockReset().mockResolvedValue({ data: 'id', error: null });
    await addExpense({ ...expense, ...input });
    expect((supabase.rpc as jest.Mock).mock.calls.map((call) => call[0])).toEqual([fn]);
  });
});

describe('listMoneyRequests', () => {
  it('maps rows, and falls back to the wallet ID without a name', async () => {
    const row = {
      id: 'q',
      incoming: true,
      other_id: 'u',
      full_name: '',
      wallet_tag: 'sara_1',
      amount_cents: '2500',
      currency: 'EGP',
      note: null,
      status: 'pending',
      created_at: '2026-12-22T10:00:00Z',
    };
    (supabase.rpc as jest.Mock).mockReset().mockResolvedValue({ data: [row], error: null });
    const [request] = await listMoneyRequests();
    expect(request).toMatchObject({
      incoming: true,
      amountCents: 2500,
      other: { id: 'u', name: '@sara_1', walletTag: 'sara_1' },
      status: 'pending',
    });
    expect(request.note).toBeUndefined();
  });
});

describe('blocking money requests', () => {
  const rpc = supabase.rpc as jest.Mock;

  it('sends the person to block and unblock', async () => {
    rpc.mockReset().mockResolvedValue({ data: null, error: null });
    await blockUser('u');
    await unblockUser('u');
    expect(rpc.mock.calls).toEqual([
      ['block_user', { p_user_id: 'u' }],
      ['unblock_user', { p_user_id: 'u' }],
    ]);
  });

  it('maps the blocked list', async () => {
    const row = { id: 'u', full_name: '', wallet_tag: 'sara_1' };
    rpc.mockReset().mockResolvedValue({ data: [row], error: null });
    const [person] = await listBlockedUsers();
    expect(person).toMatchObject({ id: 'u', name: '@sara_1', walletTag: 'sara_1' });
  });

  it('explains a refused request', () => {
    expect(walletErrorMessage(new Error('request_not_allowed'))).toBe(
      "You can't ask this person for money."
    );
  });
});

describe('monthRange', () => {
  it('runs from midnight to midnight where the phone is, across a year end', () => {
    expect(monthRange('2026-12-01')).toEqual({
      from: new Date(2026, 11, 1).toISOString(),
      before: new Date(2027, 0, 1).toISOString(),
    });
  });

  it('puts the first and last minute of a month in that month', () => {
    expect(monthOf(new Date(2026, 11, 1, 0, 1))).toBe('2026-12-01');
    expect(monthOf(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-01');
  });
});

describe('normalizeNickname', () => {
  it.each([
    ['  Mom  ', { nickname: 'Mom' }],
    ['Big   Bro', { nickname: 'Big Bro' }],
    ['', { nickname: null }],
    ['   ', { nickname: null }],
    ['x'.repeat(60), { nickname: 'x'.repeat(60) }],
    ['x'.repeat(61), { error: 'Nickname is too long (60 characters max).' }],
  ])('%p', (input, expected) => {
    expect(normalizeNickname(input)).toEqual(expected);
  });
});

describe('walletErrorMessage', () => {
  it.each([
    ['insufficient_funds', "You don't have enough balance for this."],
    ['wallet_not_empty', 'Send or spend your remaining balance before deleting your account.'],
    [
      'duplicate key value violates unique constraint "categories_unique_name_idx"',
      'You already have a category with that name.',
    ],
    [
      'The object exceeded the maximum allowed size',
      'That photo is too large (2 MB max). Choose a smaller one.',
    ],
    ['TypeError: Failed to fetch', 'Network error. Check your connection and try again.'],
  ])('maps %p', (raw, message) => {
    expect(walletErrorMessage(new Error(raw))).toBe(message);
  });

  it('hides unknown database errors from the user', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(walletErrorMessage(new Error('relation "secret_table" does not exist'))).toBe(
      'Something went wrong. Please try again.'
    );
    warn.mockRestore();
  });

  it('passes WalletApiError messages through and handles non-errors', () => {
    expect(walletErrorMessage(new WalletApiError('Please enter your name.'))).toBe(
      'Please enter your name.'
    );
    expect(walletErrorMessage('boom')).toBe('Something went wrong. Please try again.');
  });
});

describe('uploadAvatar', () => {
  it('rejects file types the bucket does not allow, before uploading', async () => {
    await expect(
      uploadAvatar('user-1', { uri: 'file:///photo.gif', mimeType: 'image/gif' })
    ).rejects.toThrow('Please choose a JPEG, PNG or WebP photo.');
    expect(supabase.storage.from).not.toHaveBeenCalled();
  });
});

describe('listTransactions', () => {
  /** A fake transactions table with `total` rows, returning the range each query asks for. */
  function fakeTable(total: number, row: object = {}) {
    const ranges: [number, number][] = [];
    const filters: string[] = [];
    (supabase.from as jest.Mock).mockImplementation(() => {
      let range: [number, number] = [0, 0];
      const query = {
        select: () => query,
        eq: (column: string, value: string) => {
          if (column !== 'user_id') filters.push(`${column} = ${value}`);
          return query;
        },
        order: () => query,
        gte: (column: string, value: string) => {
          filters.push(`${column} >= ${value}`);
          return query;
        },
        lt: (column: string, value: string) => {
          filters.push(`${column} < ${value}`);
          return query;
        },
        range: (from: number, to: number) => {
          range = [from, to];
          ranges.push(range);
          return query;
        },
        then: (resolve: (res: object) => void) => {
          const count = Math.max(Math.min(range[1] + 1, total) - range[0], 0);
          const data = Array.from({ length: count }, (_, i) => ({
            id: `tx-${range[0] + i}`,
            type: 'transfer',
            direction: 'out',
            amount_cents: 100,
            transfer_group: 'group',
            ...row,
          }));
          resolve({ data, error: null });
        },
      };
      return query;
    });
    return { ranges, filters };
  }

  it('keeps reading past the 1000-row page so search covers older history', async () => {
    const { ranges } = fakeTable(2500);
    const list = await listTransactions('u', { limit: 10000 });
    expect(new Set(list.map((tx) => tx.id)).size).toBe(2500);
    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it('reads every row of a period', async () => {
    const { filters } = fakeTable(1200);
    const list = await listTransactions('u', { from: 'A', before: 'B', limit: Infinity });
    expect(list).toHaveLength(1200);
    expect(filters.slice(0, 2)).toEqual(['created_at >= A', 'created_at < B']);
    expect(filters).toHaveLength(4); // both pages
  });

  it('reads one category', async () => {
    const { filters } = fakeTable(1);
    await listTransactions('u', { categoryId: 'food' });
    expect(filters).toEqual(['category_id = food']);
  });

  it('stops at the limit', async () => {
    const { ranges } = fakeTable(2500);
    expect(await listTransactions('u', { limit: 100 })).toHaveLength(100);
    expect(ranges).toEqual([[0, 99]]);
  });

  it('tells a refunded top-up from money sent to a person', async () => {
    fakeTable(1);
    expect((await listTransactions('u'))[0]).toMatchObject({
      topupRefund: false,
      category: 'Transfer',
    });
    fakeTable(1, { transfer_group: null });
    expect((await listTransactions('u'))[0]).toMatchObject({
      topupRefund: true,
      category: 'Top-up refunded',
    });
  });
});

describe('topupState', () => {
  const now = new Date('2026-12-22T12:00:00Z').getTime();
  const base: Topup = {
    id: '1',
    amountCents: 25000,
    currency: 'EGP',
    status: 'paid',
    reversedCents: 0,
    createdAt: '2026-12-22T11:30:00Z',
  };

  it('shows a fresh checkout as pending and an old one as abandoned', () => {
    expect(topupState({ ...base, status: 'pending' }, now)).toBe('pending');
    expect(topupState({ ...base, status: 'pending', createdAt: '2026-12-22T10:00:00Z' }, now)).toBe(
      'abandoned'
    );
  });

  it('tells paid, partly refunded, refunded and failed apart', () => {
    expect(topupState(base, now)).toBe('paid');
    expect(topupState({ ...base, reversedCents: 10000 }, now)).toBe('partly_refunded');
    expect(topupState({ ...base, status: 'refunded', reversedCents: 25000 }, now)).toBe('refunded');
    expect(topupState({ ...base, status: 'failed' }, now)).toBe('failed');
  });
});
