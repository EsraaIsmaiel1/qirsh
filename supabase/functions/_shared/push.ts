/**
 * Push texts, in the language the phone registered with. Same wording as the app's local
 * notifications (src/services/notifications.ts and src/i18n/ar.ts).
 */
type PushInput = { lang: string; amountCents: number; currency: string; from: string | null };

function formatAmount(input: PushInput): string {
  return `${input.currency} ${(input.amountCents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function moneyReceivedMessage(input: PushInput): { title: string; body: string } {
  const amount = formatAmount(input);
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

/** `from` is a name or a wallet ID; every profile has a wallet ID. */
export function moneyRequestedMessage(input: PushInput): { title: string; body: string } {
  const amount = formatAmount(input);
  return input.lang === 'ar'
    ? { title: 'طلب أموال', body: `طلب منك ${input.from} مبلغ ${amount}` }
    : { title: 'Money request', body: `${input.from} is asking you for ${amount}` };
}
