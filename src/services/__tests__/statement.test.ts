import type { Transaction } from '@/src/types/wallet';

import { buildStatementCsv, buildStatementHtml, summarize } from '../statement';

const tx = (over: Partial<Transaction>): Transaction => ({
  id: 'id',
  type: 'transfer',
  direction: 'out',
  amountCents: 100,
  currency: 'EGP',
  category: 'Transfer',
  icon: 'send',
  date: '2026-11-10T10:00:00Z',
  status: 'completed',
  affectsBalance: true,
  topupRefund: false,
  ...over,
});

// Newest first, the way listTransactions returns them.
const month = [
  tx({ amountCents: 3000, balanceAfterCents: 12000, recipient: 'Sara <b>' }),
  tx({ type: 'expense', amountCents: 9999, affectsBalance: false }),
  tx({ amountCents: 777, status: 'failed' }),
  tx({ type: 'income', direction: 'in', amountCents: 10000, balanceAfterCents: 15000 }),
];

describe('statement', () => {
  it('adds up: opening + in - out = closing, without cash or failed rows', () => {
    const s = summarize(month);
    expect(s).toMatchObject({
      openingCents: 5000,
      inCents: 10000,
      outCents: 3000,
      closingCents: 12000,
    });
    expect(s.rows.map((r) => r.amountCents)).toEqual([10000, 3000]);
  });

  it('has no balances for a month without wallet activity', () => {
    expect(summarize([month[1]])).toEqual({
      rows: [],
      inCents: 0,
      outCents: 0,
      openingCents: undefined,
      closingCents: undefined,
    });
  });

  it('writes a spreadsheet with plain numbers, and no formulas from names or notes', () => {
    const lines = buildStatementCsv(
      [
        tx({ direction: 'in', amountCents: 123456, balanceAfterCents: 200000, note: 'a "b", c' }),
        tx({ amountCents: 5, recipient: 'Sara', note: '=HYPERLINK("http://x")' }),
        tx({ recipient: 'Sara', note: ' +1' }),
      ],
      'EGP'
    ).split('\r\n');
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('"Amount (EGP)"');
    expect(lines[1]).toContain('"a ""b"", c",1234.56,2000.00');
    expect(lines[2]).toContain('"\'=HYPERLINK(""http://x"")",-0.05,');
    expect(lines[3]).toContain('"\' +1"');
  });

  it('escapes names that contain HTML', () => {
    const html = buildStatementHtml(
      {
        month: new Date(2026, 10, 1),
        profile: {
          id: 'u',
          fullName: '<script>x</script>',
          email: '',
          walletTag: 'demo_1',
          preferredCurrency: 'EGP',
        },
        wallet: { id: 'w', currency: 'EGP', balanceCents: 0 },
      },
      summarize(month)
    );
    expect(html).toContain('November 2026');
    expect(html).toContain('Sara &lt;b&gt;');
    expect(html).not.toContain('<script>');
  });
});
