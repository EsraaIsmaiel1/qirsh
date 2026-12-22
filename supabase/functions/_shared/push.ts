/**
 * "Money received" push text, in the language the phone registered with. Same wording as the
 * app's local notification (src/services/notifications.ts and src/i18n/ar.ts).
 */
export function moneyReceivedMessage(input: {
  lang: string;
  amountCents: number;
  currency: string;
  from: string | null;
}): { title: string; body: string } {
  const amount = `${input.currency} ${(input.amountCents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  const from = input.from?.trim();
  if (input.lang === 'ar') {
    return {
      title: 'تم استلام أموال',
      body: from ? `أرسل إليك ${from} مبلغ ${amount}.` : `استلمت ${amount}.`,
    };
  }
  return {
    title: 'Money received',
    body: from ? `${from} sent you ${amount}.` : `You received ${amount}.`,
  };
}
