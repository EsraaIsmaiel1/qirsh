import { categoryLabel } from '@/src/services/wallet-api';
import type { Transaction } from '@/src/types/wallet';
import { activityText } from '@/src/utils/activity';

import { formatDate, t, useLanguageStore } from '..';

jest.mock('@/src/services/supabase', () => ({ supabase: {} }));

afterEach(() => useLanguageStore.setState({ lang: 'en' }));

describe('t', () => {
  it('returns English, filling placeholders', () => {
    expect(t('Send {amount} to {name}', { amount: 'EGP 5.00', name: 'Omar' })).toBe(
      'Send EGP 5.00 to Omar'
    );
  });

  it('returns Arabic after switching, filling every placeholder', () => {
    useLanguageStore.setState({ lang: 'ar' });
    expect(t('Send')).toBe('إرسال');
    expect(t('Send {amount} to {name}', { amount: 'EGP 5.00', name: 'Omar' })).toBe(
      'إرسال EGP 5.00 إلى Omar'
    );
  });

  it('falls back to English for a line with no translation', () => {
    useLanguageStore.setState({ lang: 'ar' });
    expect(t('Not a real key')).toBe('Not a real key');
  });

  it('translates built-in categories but leaves users’ own as typed', () => {
    useLanguageStore.setState({ lang: 'ar' });
    expect(categoryLabel('Dining')).toBe('المطاعم');
    expect(categoryLabel('Pets')).toBe('Pets');
  });

  it('translates activity messages', () => {
    useLanguageStore.setState({ lang: 'ar' });
    const tx = {
      id: '1',
      type: 'transfer',
      direction: 'in',
      amountCents: 125000,
      currency: 'EGP',
      category: 'Transfer',
      icon: 'send',
      sender: 'Omar',
      date: '2026-12-01T10:00:00Z',
      status: 'completed',
      affectsBalance: true,
    } as Transaction;
    expect(activityText(tx)).toEqual({
      title: 'تم استلام أموال',
      body: 'أرسل إليك Omar مبلغ EGP 1,250.00.',
    });
  });

  it('formats dates in Arabic', () => {
    useLanguageStore.setState({ lang: 'ar' });
    const d = new Date(2026, 11, 21, 15, 5);
    expect(formatDate(d, 'MMMM yyyy')).toBe('ديسمبر 2026');
    expect(formatDate(d, 'MMM dd, yyyy')).toBe('21 ديسمبر 2026');
    expect(formatDate(d, 'MMM')).toBe('ديسمبر');
    expect(formatDate(d, 'hh:mm a')).toBe('03:05 م');
    useLanguageStore.setState({ lang: 'en' });
    expect(formatDate(d, 'MMM dd, yyyy')).toBe('Dec 21, 2026');
  });
});
