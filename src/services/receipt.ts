/**
 * Transaction receipts: a PDF (expo-print) that the user can save or send,
 * and a short plain-text version for the system share sheet.
 */
import { format } from 'date-fns';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

import type { Transaction } from '@/src/types/wallet';
import { formatCents } from '@/src/utils/money';

const BRAND = { green: '#0B5F57', gold: '#F0B341', sand: '#FAF6EC', ink: '#13201E', muted: '#5F6B68' };

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function title(tx: Transaction): string {
  if (tx.type === 'transfer') return tx.direction === 'in' ? 'Money received' : 'Money sent';
  if (tx.type === 'income') return 'Income';
  return 'Expense';
}

function signedAmount(tx: Transaction): string {
  return `${tx.direction === 'in' ? '+' : '-'}${tx.currency} ${formatCents(tx.amountCents)}`;
}

function receiptRows(tx: Transaction): [string, string][] {
  const date = new Date(tx.date);
  const rows: [string, string][] = [['Category', tx.category]];
  if (tx.recipient) rows.push(['To', tx.recipient]);
  if (tx.sender) rows.push(['From', tx.sender]);
  rows.push(['Status', tx.status.charAt(0).toUpperCase() + tx.status.slice(1)]);
  rows.push(['Paid with', tx.affectsBalance ? 'Qirsh wallet' : 'Cash (tracking only)']);
  rows.push(['Date', format(date, 'MMM dd, yyyy')]);
  rows.push(['Time', format(date, 'hh:mm a')]);
  if (tx.affectsBalance && tx.balanceAfterCents != null) {
    rows.push(['Balance after', `${tx.currency} ${formatCents(tx.balanceAfterCents)}`]);
  }
  rows.push(['Transaction ID', tx.id]);
  if (tx.note) rows.push(['Note', tx.note]);
  return rows;
}

export function buildReceiptHtml(tx: Transaction): string {
  const rows = receiptRows(tx)
    .map(
      ([k, v]) =>
        `<tr><td class="k">${escapeHtml(k)}</td><td class="v${k === 'Transaction ID' ? ' mono' : ''}">${escapeHtml(v)}</td></tr>`
    )
    .join('');

  return `<!doctype html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Qirsh receipt ${escapeHtml(tx.id.slice(0, 8).toUpperCase())}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px; background: #fff; color: ${BRAND.ink};
         font-family: -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; }
  .card { max-width: 520px; margin: 0 auto; border: 1px solid #E6E0D2; border-radius: 20px; overflow: hidden; }
  .head { background: ${BRAND.green}; color: ${BRAND.sand}; padding: 24px; }
  .brand { font-size: 22px; font-weight: 800; letter-spacing: 0.3px; }
  .brand span { color: ${BRAND.gold}; }
  .sub { opacity: 0.85; font-size: 13px; margin-top: 4px; }
  .amount { text-align: center; padding: 28px 24px 8px; }
  .amount .label { color: ${BRAND.muted}; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; }
  .amount .value { font-size: 34px; font-weight: 800; margin-top: 6px; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0 8px; }
  td { padding: 12px 24px; border-top: 1px solid #F0EBDF; font-size: 14px; vertical-align: top; }
  td.k { color: ${BRAND.muted}; width: 40%; }
  td.v { text-align: right; font-weight: 600; word-break: break-word; }
  td.mono { font-family: Menlo, Consolas, monospace; font-size: 12px; }
  .foot { padding: 16px 24px 24px; color: ${BRAND.muted}; font-size: 12px; text-align: center; }
</style></head>
<body>
  <div class="card">
    <div class="head">
      <div class="brand">Qirsh <span>·</span> قرش</div>
      <div class="sub">Transaction receipt</div>
    </div>
    <div class="amount">
      <div class="label">${escapeHtml(title(tx))}</div>
      <div class="value">${escapeHtml(signedAmount(tx))}</div>
    </div>
    <table>${rows}</table>
    <div class="foot">Generated ${escapeHtml(format(new Date(), 'MMM dd, yyyy hh:mm a'))} · Every qirsh counts</div>
  </div>
</body></html>`;
}

/**
 * Native: renders a PDF and opens the share sheet (Save to Files, Drive, WhatsApp…).
 * Web: opens the browser print dialog, where "Save as PDF" is available.
 */
export async function downloadReceipt(tx: Transaction): Promise<void> {
  const html = buildReceiptHtml(tx);
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: 'Save or send receipt',
  });
}

export function receiptText(tx: Transaction): string {
  const lines = [`Qirsh receipt: ${title(tx)}`, signedAmount(tx), ''];
  for (const [k, v] of receiptRows(tx)) lines.push(`${k}: ${v}`);
  return lines.join('\n');
}

export async function shareReceiptText(tx: Transaction): Promise<void> {
  await Share.share({ message: receiptText(tx), title: 'Qirsh receipt' });
}
