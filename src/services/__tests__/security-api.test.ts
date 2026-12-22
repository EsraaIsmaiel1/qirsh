import { resetPin } from '../security-api';
import { supabase } from '../supabase';

jest.mock('../supabase', () => ({ supabase: { rpc: jest.fn() } }));

const rpc = supabase.rpc as jest.Mock;

describe('resetPin', () => {
  it('calls reset_pin with the new PIN', async () => {
    rpc.mockResolvedValueOnce({ data: { ok: true }, error: null });
    await resetPin('482915');
    expect(rpc).toHaveBeenCalledWith('reset_pin', { p_new_pin: '482915' });
  });

  it('asks for the password again when the server wants a fresh sign-in', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'reauth_required' } });
    await expect(resetPin('482915')).rejects.toMatchObject({
      code: 'reauth_required',
      message: 'Please enter your password again to reset your PIN.',
    });
  });

  it('rejects a weak PIN', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'pin_too_weak' } });
    await expect(resetPin('123456')).rejects.toMatchObject({ code: 'pin_too_weak' });
  });
});
