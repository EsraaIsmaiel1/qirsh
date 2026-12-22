import { parseAmountToCents } from './money';

/** qirsh://send link behind the Receive QR code; opens Send with the person (and amount) filled in. */
export function payLink(walletTag: string, amountCents?: number | null): string {
  const link = `qirsh://send?to=${encodeURIComponent(walletTag)}`;
  return amountCents ? `${link}&amount=${(amountCents / 100).toFixed(2)}` : link;
}

/** Reads a scanned code. Null if it isn't a Qirsh pay link; an unusable amount is left out. */
export function parsePayLink(text: string): { to: string; amount?: string } | null {
  const query = /^qirsh:\/\/send\?(.+)$/i.exec(text)?.[1];
  if (!query) return null;
  const params = new URLSearchParams(query);
  const to = params.get('to');
  const amount = params.get('amount');
  // Same shape as profiles.wallet_tag in the database.
  if (!to || !/^[a-z0-9_]{4,32}$/.test(to)) return null;
  return amount && parseAmountToCents(amount) != null ? { to, amount } : { to };
}
