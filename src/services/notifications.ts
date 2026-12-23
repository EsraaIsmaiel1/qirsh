/**
 * "Money received" and "Money request" alerts. While the app is open they are local
 * notifications fed by Supabase Realtime (useWalletRealtime). When it is closed, the
 * send-push Edge Function sends a remote push to the token registered here.
 *
 * expo-notifications is loaded lazily so web and screens that never notify
 * don't pay for it.
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { supabase } from './supabase';
import type { MoneyRequest } from '@/src/types/wallet';
import { formatMoney } from '@/src/utils/money';
import { t, useLanguageStore } from '@/src/i18n';

type NotificationsModule = typeof import('expo-notifications');

let modulePromise: Promise<NotificationsModule | null> | null = null;

function loadModule(): Promise<NotificationsModule | null> {
  if (Platform.OS === 'web') return Promise.resolve(null);
  modulePromise ??= import('expo-notifications')
    .then(async (Notifications) => {
      Notifications.setNotificationHandler({
        // The app shows its own local alert while open, so a remote push would be a duplicate.
        handleNotification: async (notification) => {
          const trigger = notification.request.trigger as { type?: string } | null;
          const remote = trigger?.type === 'push';
          return {
            shouldShowBanner: !remote,
            shouldShowList: !remote,
            shouldPlaySound: !remote,
            shouldSetBadge: false,
          };
        },
      });
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('money', {
          name: 'Money alerts',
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

/** What a notification opens when tapped. The send-push Edge Function sends the same keys. */
export type NotificationTarget = { transactionId?: string; requestId?: string };

export function notifyMoneyReceived(input: {
  amountCents: number;
  currency: string;
  from?: string;
  transactionId?: string;
}): Promise<void> {
  const amount = formatMoney(input.amountCents, input.currency);
  return notify(
    t('Money received'),
    input.from
      ? t('{name} sent you {amount}.', { name: input.from, amount })
      : t('You received {amount}.', { amount }),
    input.transactionId ? { transactionId: input.transactionId } : {}
  );
}

export function notifyMoneyRequested(request: MoneyRequest): Promise<void> {
  return notify(
    t('Money request'),
    t('{name} is asking you for {amount}', {
      name: request.other.name,
      amount: formatMoney(request.amountCents, request.currency),
    }),
    { requestId: request.id }
  );
}

async function notify(title: string, body: string, data: NotificationTarget): Promise<void> {
  const Notifications = await loadModule();
  if (!Notifications) return;
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return;
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data },
      trigger: Platform.OS === 'android' ? { channelId: 'money' } : null,
    });
  } catch {
    /* a missed banner is not worth crashing over */
  }
}

let registeredToken: string | null = null;

/**
 * Saves this phone's Expo push token for the signed-in user, in the current language.
 * Needs notification permission and a development or store build (not Expo Go or a simulator).
 */
export async function registerPushToken(): Promise<void> {
  const Notifications = await loadModule();
  if (!Notifications) return;
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await supabase.rpc('register_push_token', {
      p_token: token,
      p_platform: Platform.OS,
      p_lang: useLanguageStore.getState().lang,
    });
    if (!error) registeredToken = token;
  } catch {
    /* no push on this device; local alerts still work while the app is open */
  }
}

/** Stops pushes to this phone. Call while still signed in. */
export async function unregisterPushToken(): Promise<void> {
  if (!registeredToken) return;
  const token = registeredToken;
  registeredToken = null;
  try {
    await supabase.rpc('unregister_push_token', { p_token: token });
  } catch {
    /* the token is dropped server-side once Expo reports it gone */
  }
}

/**
 * Calls onOpen with what to show when a notification (local or push) is tapped, including
 * the tap that launched the app. Returns a function that stops listening.
 */
export function onNotificationOpen(onOpen: (target: NotificationTarget) => void): () => void {
  let stopped = false;
  let remove: (() => void) | undefined;
  void loadModule().then(async (Notifications) => {
    if (!Notifications || stopped) return;
    const open = (response: { notification: { request: { content: { data?: unknown } } } }) => {
      const data = response.notification.request.content.data as NotificationTarget | undefined;
      if (data?.transactionId || data?.requestId) onOpen(data);
    };
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    remove = () => sub.remove();
    // The tap that opened the app from closed arrives before any listener exists.
    const last = await Notifications.getLastNotificationResponseAsync();
    if (last && !stopped) {
      open(last);
      await Notifications.clearLastNotificationResponseAsync();
    }
  });
  return () => {
    stopped = true;
    remove?.();
  };
}
