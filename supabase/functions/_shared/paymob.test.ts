import { createHmac } from 'crypto';

import { allowedReturnUrl, callbackAction, hmacString, verifyHmac } from './paymob';

// The sample transaction from Paymob's HMAC docs.
const obj = {
  id: 192036465,
  pending: false,
  amount_cents: 100000,
  success: true,
  is_auth: false,
  is_capture: false,
  is_standalone_payment: true,
  is_voided: false,
  is_refunded: false,
  is_3d_secure: true,
  integration_id: 4097558,
  has_parent_transaction: false,
  order: { id: 217503754, merchant_order_id: 'abc' },
  created_at: '2024-06-13T11:33:44.592345',
  currency: 'EGP',
  source_data: { pan: '2346', type: 'card', sub_type: 'MasterCard' },
  error_occured: false,
  owner: 302852,
};

describe('Paymob HMAC', () => {
  it('builds the same string as the docs example', () => {
    expect(hmacString(obj)).toBe(
      '1000002024-06-13T11:33:44.592345EGPfalsefalse1920364654097558truefalsefalsefalsetruefalse217503754302852false2346MasterCardcardtrue'
    );
  });

  const secret = 'test_hmac_secret';
  const good = createHmac('sha512', secret).update(hmacString(obj)).digest('hex');

  it('accepts a correct signature', async () => {
    await expect(verifyHmac(obj, good, secret)).resolves.toBe(true);
  });

  it('rejects a changed amount or a wrong secret', async () => {
    await expect(verifyHmac({ ...obj, amount_cents: 1 }, good, secret)).resolves.toBe(false);
    await expect(verifyHmac(obj, good, 'other')).resolves.toBe(false);
    await expect(verifyHmac(obj, '', secret)).resolves.toBe(false);
  });
});

describe('callbackAction', () => {
  it('settles a payment', () => {
    expect(callbackAction({ ...obj })).toBe('settle');
    expect(callbackAction({ ...obj, success: false })).toBe('settle');
  });

  it('reverses a successful refund or void', () => {
    expect(callbackAction({ ...obj, is_refund: true })).toBe('reverse');
    expect(callbackAction({ ...obj, is_void: true })).toBe('reverse');
  });

  it('ignores pending callbacks and failed refunds', () => {
    expect(callbackAction({ ...obj, pending: true })).toBe('ignore');
    expect(callbackAction({ ...obj, is_refund: true, success: false })).toBe('ignore');
  });
});

describe('allowedReturnUrl', () => {
  const web = ['https://qirsh.app'];

  it('allows the app and listed web origins', () => {
    expect(allowedReturnUrl('qirsh://add-money', web)).toBe('qirsh://add-money');
    expect(allowedReturnUrl('exp://192.168.1.5:8081/--/add-money', web)).toBe(
      'exp://192.168.1.5:8081/--/add-money'
    );
    expect(allowedReturnUrl('https://qirsh.app/add-money', web)).toBe('https://qirsh.app/add-money');
  });

  it('rejects anything else', () => {
    expect(allowedReturnUrl('https://evil.example/add-money', web)).toBeNull();
    expect(allowedReturnUrl('https://qirsh.app.evil.example/x', web)).toBeNull();
    expect(allowedReturnUrl('javascript:alert(1)', web)).toBeNull();
    expect(allowedReturnUrl('not a url', web)).toBeNull();
    expect(allowedReturnUrl(42, web)).toBeNull();
  });
});
