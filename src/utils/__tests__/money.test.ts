import {
  formatCents,
  formatMoney,
  initials,
  newIdempotencyKey,
  parseAmountToCents,
  sanitizeAmountInput,
} from '../money';

describe('sanitizeAmountInput', () => {
  it.each([
    ['12a3', '123'],
    ['1,5', '1.5'],
    ['1.2.3', '1.23'],
    ['1.239', '1.23'],
    ['007', '7'],
    ['0.5', '0.5'],
    ['0', '0'],
    ['-50', '50'],
    ['1234567890123', '123456789012'],
  ])('%p -> %p', (input, expected) => {
    expect(sanitizeAmountInput(input)).toBe(expected);
  });
});

describe('parseAmountToCents', () => {
  it.each([
    ['125.5', 12550],
    ['125.05', 12505],
    ['125', 12500],
    ['125.', 12500],
    [' 1 ', 100],
    ['0.01', 1],
    ['999999999.99', 99999999999],
  ])('%p -> %p cents', (input, expected) => {
    expect(parseAmountToCents(input)).toBe(expected);
  });

  it.each(['', '0', '0.00', '-5', 'abc', '1.234', '1,000', '.5', '1234567890'])(
    'rejects %p',
    (input) => {
      expect(parseAmountToCents(input)).toBeNull();
    }
  );

  it('does not lose cents to float rounding', () => {
    // 0.1 + 0.2 style errors: 19.99 * 100 is 1998.9999... in floating point
    expect(parseAmountToCents('19.99')).toBe(1999);
    expect(parseAmountToCents('4.35')).toBe(435);
  });
});

describe('formatCents / formatMoney', () => {
  it('formats with two decimals and thousands separators', () => {
    expect(formatCents(0)).toBe('0.00');
    expect(formatCents(5)).toBe('0.05');
    expect(formatCents(125000)).toBe('1,250.00');
    expect(formatMoney(12550)).toBe('EGP 125.50');
    expect(formatMoney(100, 'USD')).toBe('USD 1.00');
  });
});

describe('initials', () => {
  it.each([
    ['Mohamed Ahmed', 'MA'],
    ['mohamed ali ahmed', 'MA'],
    ['  Sara  ', 'S'],
    ['', '?'],
    [null, '?'],
    [undefined, '?'],
  ])('%p -> %p', (input, expected) => {
    expect(initials(input)).toBe(expected);
  });
});

describe('newIdempotencyKey', () => {
  it('returns distinct v4 UUIDs, also without crypto.randomUUID', () => {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(newIdempotencyKey()).toMatch(uuid);
    expect(newIdempotencyKey()).not.toBe(newIdempotencyKey());

    const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    try {
      expect(newIdempotencyKey()).toMatch(uuid);
    } finally {
      if (original) Object.defineProperty(globalThis, 'crypto', original);
      else delete (globalThis as { crypto?: unknown }).crypto;
    }
  });
});
