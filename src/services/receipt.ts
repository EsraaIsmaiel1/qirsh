/**
 * Transaction receipts: a PDF (expo-print) that the user can save or send,
 * and a short plain-text version for the system share sheet.
 */
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

import type { Transaction } from '@/src/types/wallet';
import { formatCents } from '@/src/utils/money';
import { formatDate, isRTL, t } from '@/src/i18n';
import { statusLabel } from '@/src/utils/activity';

export const BRAND = { green: '#0B5F57', gold: '#F0B341', sand: '#FAF6EC', ink: '#13201E', muted: '#5F6B68' };

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function transactionTitle(tx: Transaction): string {
  if (tx.topupRefund) return t('Top-up refunded');
  if (tx.type === 'transfer') return tx.direction === 'in' ? t('Money received') : t('Money sent');
  if (tx.type === 'income') return t('Income');
  return t('Expense');
}

function signedAmount(tx: Transaction): string {
  return `${tx.direction === 'in' ? '+' : '-'}${tx.currency} ${formatCents(tx.amountCents)}`;
}

/** [label, value, monospace] */
function receiptRows(tx: Transaction): [string, string, boolean?][] {
  const date = new Date(tx.date);
  const rows: [string, string, boolean?][] = [[t('Category'), tx.category]];
  if (tx.recipient) rows.push([t('To'), tx.recipient]);
  if (tx.sender) rows.push([t('From'), tx.sender]);
  rows.push([t('Status'), statusLabel(tx.status)]);
  rows.push([t('Paid with'), tx.affectsBalance ? t('Qirsh wallet') : t('Cash (tracking only)')]);
  rows.push([t('Date'), formatDate(date, 'MMM dd, yyyy')]);
  rows.push([t('Time'), formatDate(date, 'hh:mm a')]);
  if (tx.affectsBalance && tx.balanceAfterCents != null) {
    rows.push([t('Balance after'), `${tx.currency} ${formatCents(tx.balanceAfterCents)}`]);
  }
  rows.push([t('Transaction ID'), tx.id, true]);
  if (tx.note) rows.push([t('Note'), tx.note]);
  return rows;
}

export function buildReceiptHtml(tx: Transaction): string {
  const rows = receiptRows(tx)
    .map(
      ([k, v, mono]) =>
        `<tr><td class="k">${escapeHtml(k)}</td><td class="v${mono ? ' mono' : ''}">${escapeHtml(v)}</td></tr>`
    )
    .join('');

  return `<!doctype html>
<html dir="${isRTL() ? 'rtl' : 'ltr'}"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(t('Qirsh receipt'))} ${escapeHtml(tx.id.slice(0, 8).toUpperCase())}</title>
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
  td.v { text-align: end; font-weight: 600; word-break: break-word; }
  td.mono { font-family: Menlo, Consolas, monospace; font-size: 12px; direction: ltr; }
  .foot { padding: 16px 24px 24px; color: ${BRAND.muted}; font-size: 12px; text-align: center; }
</style></head>
<body>
  <div class="card">
    <div class="head">
      <div class="brand">Qirsh <span>·</span> قرش</div>
      <div class="sub">${escapeHtml(t('Transaction receipt'))}</div>
    </div>
    <div class="amount">
      <div class="label">${escapeHtml(transactionTitle(tx))}</div>
      <div class="value">${escapeHtml(signedAmount(tx))}</div>
    </div>
    <table>${rows}</table>
    <div class="foot">${escapeHtml(
      t('Generated {time}', { time: formatDate(new Date(), 'MMM dd, yyyy hh:mm a') })
    )} · ${escapeHtml(t('Every qirsh counts'))}</div>
  </div>
</body></html>`;
}

/** expo-print ignores `html` on web and prints the app itself, so print a hidden frame instead. */
function printOnWeb(html: string) {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
  frame.setAttribute('aria-hidden', 'true');
  frame.srcdoc = html;
  frame.onload = () => {
    const page = frame.contentWindow;
    if (!page) return;
    page.onafterprint = () => frame.remove();
    page.focus();
    page.print();
  };
  document.body.appendChild(frame);
}

/**
 * Native: renders a PDF and opens the share sheet (Save to Files, Drive, WhatsApp…).
 * Web: opens the browser print dialog, where "Save as PDF" is available.
 */
export async function savePdf(html: string, dialogTitle: string): Promise<void> {
  if (Platform.OS === 'web') {
    printOnWeb(html);
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  await shareFile(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle });
}

async function shareFile(uri: string, options: Sharing.SharingOptions): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error(t('Sharing is not available on this device.'));
  }
  await Sharing.shareAsync(uri, options);
}

/** Native: opens the share sheet. Web: downloads the file. */
export async function saveCsv(csv: string, name: string, dialogTitle: string): Promise<void> {
  // Without this mark, Excel shows Arabic as gibberish.
  const content = `\uFEFF${csv}`;
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    // Revoking right away cancels the download in some browsers.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return;
  }
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(content);
  await shareFile(file.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
    dialogTitle,
  });
}

export async function downloadReceipt(tx: Transaction): Promise<void> {
  await savePdf(buildReceiptHtml(tx), t('Save or send receipt'));
}

export function receiptText(tx: Transaction): string {
  const lines = [`${t('Qirsh receipt')}: ${transactionTitle(tx)}`, signedAmount(tx), ''];
  for (const [k, v] of receiptRows(tx)) lines.push(`${k}: ${v}`);
  return lines.join('\n');
}

export async function shareReceiptText(tx: Transaction): Promise<void> {
  await Share.share({ message: receiptText(tx), title: t('Qirsh receipt') });
}
