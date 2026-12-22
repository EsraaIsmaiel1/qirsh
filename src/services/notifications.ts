/**
 * Local notifications for money received while the app is open (fed by Supabase
 * Realtime in useWalletRealtime). Remote push for a closed app is not set up yet.
 *
 * expo-notifications is loaded lazily so web and screens that never notify
 * don't pay for it.
 */
import { Platform } from 'react-native';

import { formatMoney } from '@/src/utils/money';
import { t } from '@/src/i18n';

type NotificationsModule = typeof import('expo-notifications');

let modulePromise: Promise<NotificationsModule | null> | null = null;

function loadModule(): Promise<NotificationsModule | null> {
  if (Platform.OS === 'web') return Promise.resolve(null);
  modulePromise ??= import('expo-notifications')
    .then(async (Notifications) => {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('money', {
          name: 'Money received',
          importance: Notifications.AndroidImportance.HIGH,
        });
      }
      return Notifications;
    })
    .catch(() => null);
  return modulePromise;
}

/** True when the device can show local notifications from this app. */
export function notificationsSupported(): boolean {
  return Platform.OS !== 'web';
}

/** Asks for permission if needed. Returns whether notifications are allowed. */
export async function requestNotificationPermission(): Promise<boolean> {
  const Notifications = await loadModule();
  if (!Notifications) return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const next = await Notifications.requestPermissionsAsync();
    return next.granted;
  } catch {
    return false;
  }
}

export async function notifyMoneyReceived(input: {
  amountCents: number;
  currency: string;
  from?: string;
}): Promise<void> {
  const Notifications = await loadModule();
  if (!Notifications) return;
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return;
    const amount = formatMoney(input.amountCents, input.currency);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: t('Money received'),
        body: input.from
          ? t('{name} sent you {amount}.', { name: input.from, amount })
          : t('You received {amount}.', { amount }),
      },
      trigger: Platform.OS === 'android' ? { channelId: 'money' } : null,
    });
  } catch {
    /* a missed banner is not worth crashing over */
  }
}
