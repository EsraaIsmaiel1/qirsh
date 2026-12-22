import { moneyReceivedMessage } from './push';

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
