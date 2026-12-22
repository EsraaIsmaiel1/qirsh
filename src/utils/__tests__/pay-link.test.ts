import { parsePayLink, payLink } from '../pay-link';

describe('pay links', () => {
  it('reads back the person and amount it wrote', () => {
    expect(payLink('sara_6945')).toBe('qirsh://send?to=sara_6945');
    expect(parsePayLink(payLink('sara_6945'))).toEqual({ to: 'sara_6945' });
    expect(parsePayLink(payLink('sara_6945', 125050))).toEqual({
      to: 'sara_6945',
      amount: '1250.50',
    });
  });

  it.each(['-5', '0', '1e9', 'abc', '1.234'])('ignores the bad amount %p', (amount) => {
    expect(parsePayLink(`qirsh://send?to=sara_6945&amount=${amount}`)).toEqual({ to: 'sara_6945' });
  });

  it.each([
    'https://example.com/send?to=sara_6945',
    'qirsh://change-pin?to=sara_6945',
    'qirsh://send?amount=5',
    'qirsh://send?to=a%20b',
    'sara_6945',
    '',
  ])('rejects %p', (text) => {
    expect(parsePayLink(text)).toBeNull();
  });
});
