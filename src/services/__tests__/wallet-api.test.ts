import { supabase } from '../supabase';
import {
  normalizeNickname,
  uploadAvatar,
  validateCategoryName,
  WalletApiError,
  walletErrorMessage,
} from '../wallet-api';

// Jest hoists this above the imports. The real client needs env vars and AsyncStorage;
// these tests never hit the network.
jest.mock('../supabase', () => ({ supabase: { storage: { from: jest.fn() } } }));

describe('validateCategoryName', () => {
  const existing = ['Dining', 'Transport'];

  it('trims and collapses spaces', () => {
    expect(validateCategoryName('  Pet   food ', existing)).toEqual({ name: 'Pet food' });
  });

  it.each([
    ['', 'Please enter a category name.'],
    ['   ', 'Please enter a category name.'],
    [' dining ', 'You already have a category with that name.'],
    ['TRANSPORT', 'You already have a category with that name.'],
    ['x'.repeat(41), 'Category name is too long (40 characters max).'],
  ])('rejects %p', (input, error) => {
    expect(validateCategoryName(input, existing)).toEqual({ error });
  });

  it('accepts exactly 40 characters', () => {
    expect(validateCategoryName('x'.repeat(40), existing)).toEqual({ name: 'x'.repeat(40) });
  });
});

describe('normalizeNickname', () => {
  it.each([
    ['  Mom  ', { nickname: 'Mom' }],
    ['Big   Bro', { nickname: 'Big Bro' }],
    ['', { nickname: null }],
    ['   ', { nickname: null }],
    ['x'.repeat(60), { nickname: 'x'.repeat(60) }],
    ['x'.repeat(61), { error: 'Nickname is too long (60 characters max).' }],
  ])('%p', (input, expected) => {
    expect(normalizeNickname(input)).toEqual(expected);
  });
});

describe('walletErrorMessage', () => {
  it.each([
    ['insufficient_funds', "You don't have enough balance for this."],
    ['wallet_not_empty', 'Send or spend your remaining balance before deleting your account.'],
    [
      'duplicate key value violates unique constraint "categories_unique_name_idx"',
      'You already have a category with that name.',
    ],
    [
      'The object exceeded the maximum allowed size',
      'That photo is too large (2 MB max). Choose a smaller one.',
    ],
    ['TypeError: Failed to fetch', 'Network error. Check your connection and try again.'],
  ])('maps %p', (raw, message) => {
    expect(walletErrorMessage(new Error(raw))).toBe(message);
  });

  it('hides unknown database errors from the user', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(walletErrorMessage(new Error('relation "secret_table" does not exist'))).toBe(
      'Something went wrong. Please try again.'
    );
    warn.mockRestore();
  });

  it('passes WalletApiError messages through and handles non-errors', () => {
    expect(walletErrorMessage(new WalletApiError('Please enter your name.'))).toBe(
      'Please enter your name.'
    );
    expect(walletErrorMessage('boom')).toBe('Something went wrong. Please try again.');
  });
});

describe('uploadAvatar', () => {
  it('rejects file types the bucket does not allow, before uploading', async () => {
    await expect(
      uploadAvatar('user-1', { uri: 'file:///photo.gif', mimeType: 'image/gif' })
    ).rejects.toThrow('Please choose a JPEG, PNG or WebP photo.');
    expect(supabase.storage.from).not.toHaveBeenCalled();
  });
});
