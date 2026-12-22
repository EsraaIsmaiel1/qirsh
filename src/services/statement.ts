/** Monthly wallet statement: every row that moved the balance, as a PDF or a spreadsheet. */
import { format } from 'date-fns';

import { formatDate, isRTL, t } from '@/src/i18n';
import type { Profile, Transaction, Wallet } from '@/src/types/wallet';
import { formatCents, formatMoney } from '@/src/utils/money';

import { BRAND, escapeHtml, saveCsv, savePdf, transactionTitle } from './receipt';

const details = (tx: Transaction) =>
  `${transactionTitle(tx)} · ${tx.recipient ?? tx.sender ?? tx.category}`;
const signed = (tx: Transaction) => (tx.direction === 'in' ? tx.amountCents : -tx.amountCents);

/**
 * Takes a month of transactions, newest first. Cash expenses are left out because they never
 * touched the wallet, so opening + in - out always equals closing.
 */
export function summarize(transactions: Transaction[]) {
  const rows = transactions
    .filter((tx) => tx.affectsBalance && tx.status === 'completed')
    .reverse();
  const total = (direction: Transaction['direction']) =>
    rows.reduce((sum, tx) => (tx.direction === direction ? sum + tx.amountCents : sum), 0);
  const first = rows[0]?.balanceAfterCents;
  return {
    /** Oldest first. */
    rows,
    inCents: total('in'),
    outCents: total('out'),
    openingCents: first == null ? undefined : first - signed(rows[0]),
    closingCents: rows[rows.length - 1]?.balanceAfterCents,
  };
}

export function buildStatementHtml(
  { month, profile, wallet }: { month: Date; profile: Profile; wallet: Wallet },
  { rows, inCents, outCents, openingCents, closingCents }: ReturnType<typeof summarize>
): string {
  const monthName = formatDate(month, 'MMMM yyyy');
  const money = (cents?: number) => (cents == null ? '—' : formatMoney(cents, wallet.currency));
  const totals = [
    [t('Opening balance'), money(openingCents)],
    [t('Money In'), money(inCents)],
    [t('Money Out'), money(outCents)],
    [t('Closing balance'), money(closingCents)],
  ]
    .map(([k, v]) => `<div><small>${escapeHtml(k)}</small><b>${escapeHtml(v)}</b></div>`)
    .join('');
  const body = rows
    .map((tx) => {
      const amount = `${tx.direction === 'in' ? '+' : '-'}${formatCents(tx.amountCents)}`;
      const balance = tx.balanceAfterCents == null ? '—' : formatCents(tx.balanceAfterCents);
      return (
        `<tr><td>${escapeHtml(formatDate(new Date(tx.date), 'MMM dd, yyyy'))}</td>` +
        `<td>${escapeHtml(details(tx))}</td><td class="n">${amount}</td><td class="n">${balance}</td></tr>`
      );
    })
    .join('');

  return `<!doctype html>
<html dir="${isRTL() ? 'rtl' : 'ltr'}"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(t('Account statement'))} ${escapeHtml(monthName)}</title>
<style>
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; padding: 32px; background: #fff; color: ${BRAND.ink}; font-size: 13px;
         font-family: -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; }
  .head { background: ${BRAND.green}; color: ${BRAND.sand}; padding: 24px; border-radius: 16px; }
  .brand { font-size: 22px; font-weight: 800; }
  .brand span { color: ${BRAND.gold}; }
  .sub { font-size: 14px; margin-top: 6px; }
  .totals { display: flex; gap: 12px; margin: 20px 0; }
  .totals div { flex: 1; border: 1px solid #E6E0D2; border-radius: 12px; padding: 12px; }
  .totals small { display: block; color: ${BRAND.muted}; margin-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: start; color: ${BRAND.muted}; font-weight: 600; }
  th, td { padding: 9px 8px; border-bottom: 1px solid #F0EBDF; vertical-align: top; }
  tr { break-inside: avoid; }
  td:nth-child(2) { word-break: break-word; }
  th.n { text-align: end; }
  /* Numbers read left to right in Arabic too, but stay under their header. */
  td.n { direction: ltr; text-align: ${isRTL() ? 'left' : 'right'}; white-space: nowrap; font-weight: 600; }
  .foot { color: ${BRAND.muted}; font-size: 12px; margin-top: 16px; }
</style></head>
<body>
  <div class="head">
    <div class="brand">Qirsh <span>·</span> قرش</div>
    <div class="sub">${escapeHtml(t('Account statement'))} · ${escapeHtml(monthName)}</div>
    <div class="sub">${escapeHtml(profile.fullName)} · <bdi>@${escapeHtml(profile.walletTag)}</bdi></div>
  </div>
  <div class="totals">${totals}</div>
  <table>
    <thead><tr><th>${escapeHtml(t('Date'))}</th><th>${escapeHtml(t('Details'))}</th>
      <th class="n">${escapeHtml(t('Amount'))} (${escapeHtml(wallet.currency)})</th>
      <th class="n">${escapeHtml(t('Balance after'))}</th></tr></thead>
    <tbody>${body}</tbody>
  </table>
  <div class="foot">${escapeHtml(t('Cash expenses are not included.'))} ${escapeHtml(
    t('Generated {time}', { time: formatDate(new Date(), 'MMM dd, yyyy hh:mm a') })
  )}</div>
</body></html>`;
}

/** Names and notes come from other people, so none may run as a formula when the file is opened. */
function csvText(value: string): string {
  const safe = /^\s*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

const csvMoney = (cents?: number) => (cents == null ? '' : (cents / 100).toFixed(2));

export function buildStatementCsv(rows: Transaction[], currency: string): string {
  const header = [
    t('Date'),
    t('Details'),
    t('Note'),
    `${t('Amount')} (${currency})`,
    t('Balance after'),
  ].map(csvText);
  const lines = rows.map((tx) => [
    format(new Date(tx.date), 'yyyy-MM-dd HH:mm'),
    csvText(details(tx)),
    csvText(tx.note ?? ''),
    csvMoney(signed(tx)),
    csvMoney(tx.balanceAfterCents),
  ]);
  return [header, ...lines].map((line) => line.join(',')).join('\r\n');
}

export type StatementFormat = 'pdf' | 'csv';

export async function downloadStatement(
  account: Parameters<typeof buildStatementHtml>[0],
  summary: ReturnType<typeof summarize>,
  as: StatementFormat
): Promise<void> {
  if (as === 'csv') {
    await saveCsv(
      buildStatementCsv(summary.rows, account.wallet.currency),
      `qirsh-${format(account.month, 'yyyy-MM')}.csv`,
      t('Save or send statement')
    );
    return;
  }
  await savePdf(buildStatementHtml(account, summary), t('Save or send statement'));
}
