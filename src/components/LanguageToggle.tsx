import { Pressable } from 'react-native';

import { showAlert } from '@/src/components/AppAlert';
import { Text } from '@/src/components/ui/Text';
import { t, useLanguageStore } from '@/src/i18n';

/** "العربية" / "English" switch for screens shown before sign-in. */
export function LanguageToggle({ color }: { color: string }) {
  const lang = useLanguageStore((s) => s.lang);
  const setLang = useLanguageStore((s) => s.setLang);

  const toggle = async () => {
    if (await setLang(lang === 'ar' ? 'en' : 'ar')) {
      showAlert(t('Restart needed'), t('Close and reopen Qirsh to finish switching the layout.'));
    }
  };

  return (
    <Pressable onPress={toggle} hitSlop={8} accessibilityRole="button">
      {/* The other language's own name, so its speakers can find it. */}
      <Text style={{ color, fontWeight: '600', fontSize: 14 }}>
        {lang === 'ar' ? 'English' : 'العربية'}
      </Text>
    </Pressable>
  );
}
