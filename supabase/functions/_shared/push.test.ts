import { moneyReceivedMessage, moneyRequestedMessage } from './push';

describe('moneyRequestedMessage', () => {
  it('writes English and Arabic', () => {
    const input = { amountCents: 125000, currency: 'EGP', from: 'Omar' };
    expect(moneyRequestedMessage({ ...input, lang: 'en' })).toEqual({
      title: 'Money request',
      body: 'Omar is asking you for EGP 1,250.00',
    });
    expect(moneyRequestedMessage({ ...input, lang: 'ar' })).toEqual({
      title: 'طلب أموال',
      body: 'طلب منك Omar مبلغ EGP 1,250.00',
    });
  });
});

describe('moneyReceivedMessage', () => {
  it('writes English with the sender and amount', () => {
    expect(
      moneyReceivedMessage({ lang: 'en', amountCents: 125000, currency: 'EGP', from: 'Omar' })
    ).toEqual({ title: 'Money received', body: 'Omar sent you EGP 1,250.00.' });
  });

  it('writes Arabic, and works without a sender name', () => {
    expect(
      moneyReceivedMessage({ lang: 'ar', amountCents: 5000, currency: 'EGP', from: 'Omar' })
    ).toEqual({ title: 'تم استلام أموال', body: 'أرسل إليك Omar مبلغ EGP 50.00.' });
    expect(
      moneyReceivedMessage({ lang: 'en', amountCents: 5000, currency: 'EGP', from: '  ' }).body
    ).toBe('You received EGP 50.00.');
  });
});
