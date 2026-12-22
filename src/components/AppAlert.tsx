import React from 'react';
// eslint-disable-next-line no-restricted-imports -- the one place that may use the system alert
import { Alert, Modal, Platform, Pressable, StyleSheet, View, type AlertButton } from 'react-native';
import { create } from 'zustand';

import { Text } from '@/src/components/ui/Text';
import { t } from '@/src/i18n';
import { useWalletTheme } from '@/src/store/wallet-theme-store';

type WebAlert = { title: string; message?: string; buttons: AlertButton[] };

/** Alerts waiting to be shown on web, oldest first. */
export const useWebAlerts = create<{ queue: WebAlert[] }>(() => ({ queue: [] }));

/** Alert.alert that also works on web, where react-native-web's version does nothing. */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }
  const alert = { title, message, buttons: buttons?.length ? buttons : [{ text: t('OK') }] };
  useWebAlerts.setState((s) => ({ queue: [...s.queue, alert] }));
}

/** Closes the alert on screen, then runs the button's action (which may show another one). */
export function answerAlert(button?: AlertButton) {
  useWebAlerts.setState((s) => ({ queue: s.queue.slice(1) }));
  button?.onPress?.();
}

/** Shows alerts from showAlert() on web. Mounted once, at the root. */
export function AlertHost() {
  const { palette } = useWalletTheme();
  const alert = useWebAlerts((s) => s.queue[0]);
  // Not <Modal visible={false}>: mounting it only now puts it above a PIN modal already open.
  if (!alert) return null;

  const dismiss = () => answerAlert(alert.buttons.find((b) => b.style === 'cancel'));

  return (
    <Modal visible transparent animationType="fade" onRequestClose={dismiss}>
      <View style={styles.backdrop}>
        <View
          role="alertdialog"
          aria-label={alert.title}
          style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
        >
          <Text style={[styles.title, { color: palette.foreground }]}>{alert.title}</Text>
          {alert.message ? (
            <Text style={[styles.message, { color: palette.mutedForeground }]}>
              {alert.message}
            </Text>
          ) : null}
          <View style={styles.actions}>
            {alert.buttons.map((button) => {
              const [background, color] =
                button.style === 'cancel'
                  ? [palette.muted, palette.foreground]
                  : button.style === 'destructive'
                    ? [palette.gradientErrorStart, '#fff'] // dark enough for white text in both themes
                    : [palette.primary, palette.primaryForeground];
              return (
                <Pressable
                  key={button.text}
                  onPress={() => answerAlert(button)}
                  style={({ pressed }) => [
                    styles.button,
                    { backgroundColor: background },
                    pressed && { opacity: 0.85 },
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.buttonText, { color }]}>{button.text}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  card: { width: '100%', maxWidth: 400, borderRadius: 24, borderWidth: 1, padding: 20 },
  title: { fontSize: 17, fontWeight: '700' },
  message: { fontSize: 14, lineHeight: 21, marginTop: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 },
  button: {
    flexGrow: 1,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 15, fontWeight: '700' },
});
