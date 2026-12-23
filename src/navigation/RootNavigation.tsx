import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { AlertHost } from '@/src/components/AppAlert';
import { FONT } from '@/src/components/ui/Text';
import { useLanguageStore } from '@/src/i18n';
import { withMonitoring } from '@/src/services/monitoring';
import { queryClient } from '@/src/services/query-client';
import { SessionProvider } from '@/src/store/session-store';
import { useWalletTheme, WalletThemeProvider } from '@/src/store/wallet-theme-store';

SplashScreen.preventAutoHideAsync().catch(() => {
  /* already prevented or unavailable */
});

// The screen kept underneath when the app opens on a deep link. Must name a
// direct child of this layout; (app) itself opens on its (tabs) group.
export const unstable_settings = {
  anchor: '(app)',
};

function NativeSplashSync({ fontsReady }: { fontsReady: boolean }) {
  const { isReady: themeReady } = useWalletTheme();
  const langReady = useLanguageStore((s) => s.isReady);
  const loadLang = useLanguageStore((s) => s.load);

  useEffect(() => {
    void loadLang();
  }, [loadLang]);

  useEffect(() => {
    if (!themeReady || !fontsReady || !langReady) return;
    void SplashScreen.hideAsync();
  }, [themeReady, fontsReady, langReady]);

  return null;
}

function RootNavigation() {
  const { navigationTheme, scheme } = useWalletTheme();
  const lang = useLanguageStore((s) => s.lang);
  const langReady = useLanguageStore((s) => s.isReady);
  // Readex Pro, the Qirsh brand font. If loading fails the app falls back to the system font.
  const [fontsLoaded, fontError] = useFonts({
    [FONT.regular]: require('../../assets/fonts/ReadexPro-Regular.ttf'),
    [FONT.medium]: require('../../assets/fonts/ReadexPro-Medium.ttf'),
    [FONT.semibold]: require('../../assets/fonts/ReadexPro-SemiBold.ttf'),
    [FONT.bold]: require('../../assets/fonts/ReadexPro-Bold.ttf'),
  });

  return (
    <NavThemeProvider value={navigationTheme}>
      <NativeSplashSync fontsReady={fontsLoaded || !!fontError} />
      {/* React Compiler caches t() output, so a language switch remounts the screens.
          Wait for the saved language so startup doesn't remount and drop a deep link. */}
      {langReady && (
        <Stack key={lang} screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(app)" />
          <Stack.Screen name="legal" />
          <Stack.Screen name="help" />
        </Stack>
      )}
      <AlertHost />
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
    </NavThemeProvider>
  );
}

function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <WalletThemeProvider>
          <RootNavigation />
        </WalletThemeProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}

export default withMonitoring(RootLayout);
