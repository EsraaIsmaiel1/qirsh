import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/src/components/ui/Text';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { EmptyState, LoadingState } from '@/src/components/wallet/States';
import { useT } from '@/src/i18n';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { parsePayLink } from '@/src/utils/pay-link';

/** Scans someone's Receive QR code and opens Send with them filled in. */
export default function ScanScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const [permission, requestPermission] = useCameraPermissions();
  const [wrongCode, setWrongCode] = useState(false);
  const done = useRef(false); // the camera reports the same code many times a second

  const onScanned = ({ data }: { data: string }) => {
    if (done.current) return;
    const link = parsePayLink(data);
    if (!link) {
      setWrongCode(true);
      return;
    }
    done.current = true;
    router.replace({ pathname: '/(app)/send', params: link });
  };

  const canAsk = permission?.canAskAgain ?? true;

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.background }]}
      edges={['top', 'bottom']}
    >
      <Header title={t('Scan to pay')} showBack />
      {!permission ? (
        <LoadingState />
      ) : !permission.granted ? (
        <View style={styles.ask}>
          <EmptyState
            icon="camera"
            title={t('Camera access needed')}
            subtitle={
              canAsk
                ? t('Qirsh uses the camera only to scan QR codes.')
                : t('Allow the camera for Qirsh in your settings, then come back.')
            }
          />
          {canAsk ? (
            <GradientButton title={t('Allow camera')} onPress={() => void requestPermission()} />
          ) : Platform.OS !== 'web' ? (
            <GradientButton
              title={t('Open settings')}
              onPress={() => void Linking.openSettings()}
            />
          ) : null}
        </View>
      ) : (
        <>
          <CameraView
            style={styles.camera}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={onScanned}
          />
          <Text
            style={[styles.hint, { color: wrongCode ? palette.error : palette.mutedForeground }]}
            accessibilityLiveRegion="polite"
          >
            {wrongCode
              ? t("That isn't a Qirsh payment code. Try another one.")
              : t('Point the camera at a Qirsh QR code.')}
          </Text>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  ask: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  camera: { flex: 1 },
  hint: { textAlign: 'center', fontSize: 14, padding: 20 },
});
