/**
 * English / Arabic text and right-to-left layout.
 *
 * Code is written in English: `t('Send money')`. In Arabic, t() looks the English
 * text up in ./ar.ts and falls back to English when a line has no translation
 * (src/i18n/__tests__ fails if any t('...') in src is missing from ar.ts).
 * Placeholders use braces: t('Hi {name}', { name }).
 *
 * Components call useT() so they re-render when the language changes; code
 * outside React (error messages, receipts) calls t() directly.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { format, formatDistanceToNow } from 'date-fns';
import { arEG } from 'date-fns/locale';
import { I18nManager, Platform } from 'react-native';
import { create } from 'zustand';

import { AR } from './ar';
import { queryClient } from '@/src/services/query-client';

export type Lang = 'en' | 'ar';

const STORAGE_KEY = 'qirsh_language';

/** Arabic when the device is set to Arabic and the user hasn't picked a language yet. */
function deviceLang(): Lang {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('ar')
      ? 'ar'
      : 'en';
  } catch {
    return 'en';
  }
}

/** Web flips the whole page with the dir attribute; native needs I18nManager and a restart. */
function applyDirection(lang: Lang) {
  const rtl = lang === 'ar';
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') {
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      document.documentElement.lang = lang;
    }
    return;
  }
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
}

type LanguageState = {
  lang: Lang;
  isReady: boolean;
  load: () => Promise<void>;
  /** Returns true when native layout direction only changes after the app restarts. */
  setLang: (lang: Lang) => Promise<boolean>;
};

export const useLanguageStore = create<LanguageState>((set) => ({
  lang: 'en',
  isReady: false,
  load: async () => {
    let lang = deviceLang();
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'ar') lang = saved;
    } catch {
      /* keep the device language */
    }
    applyDirection(lang);
    set({ lang, isReady: true });
  },
  setLang: async (lang) => {
    applyDirection(lang);
    set({ lang });
    // Category names and fallbacks are translated when rows are fetched, so fetch them again.
    void queryClient.invalidateQueries();
    try {
      await AsyncStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* still switched for this session */
    }
    return Platform.OS !== 'web' && I18nManager.isRTL !== (lang === 'ar');
  },
}));

export const isRTL = () => useLanguageStore.getState().lang === 'ar';

export function t(text: string, vars?: Record<string, string | number>): string {
  const lang = useLanguageStore.getState().lang;
  let out = lang === 'ar' ? (AR[text] ?? text) : text;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  }
  return out;
}

/** t(), plus a re-render when the language changes. */
export function useT() {
  useLanguageStore((s) => s.lang);
  return t;
}

export function useIsRTL() {
  return useLanguageStore((s) => s.lang === 'ar');
}

const dateLocale = () => (useLanguageStore.getState().lang === 'ar' ? arEG : undefined);

/** date-fns format() in the current language. */
export function formatDate(date: Date | number, pattern: string): string {
  if (!isRTL()) return format(date, pattern);
  // Arabic short months are cut with a stretch mark ("ديسـ"), and dates read day-month-year.
  const arPattern = pattern.replace('MMM dd, yyyy', 'd MMMM yyyy').replace(/(?<!M)MMM(?!M)/, 'MMMM');
  return format(date, arPattern, { locale: arEG });
}

/** "3 hours ago" in the current language. */
export function timeAgo(date: Date | number): string {
  return formatDistanceToNow(date, { addSuffix: true, locale: dateLocale() });
}
