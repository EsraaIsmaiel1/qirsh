/**
 * Crash and error reporting with Sentry. Off unless EXPO_PUBLIC_SENTRY_DSN is set.
 * Qirsh shows balances and transactions, so nothing personal is sent: no IP or email
 * (sendDefaultPii off) and no session replay.
 */
import * as Sentry from '@sentry/react-native';
import { isRunningInExpoGo } from 'expo';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

export const monitoringEnabled = !!dsn;

if (dsn) {
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    // A sample of screen loads and navigations, enough to spot slow screens.
    tracesSampleRate: 0.2,
    integrations: [Sentry.expoRouterIntegration({ enableTimeToInitialDisplay: !isRunningInExpoGo() })],
    enableNativeFramesTracking: !isRunningInExpoGo(),
    environment: __DEV__ ? 'development' : 'production',
  });
}

/** Wraps the root layout so render crashes are reported (a no-op wrapper when Sentry is off). */
export const withMonitoring = Sentry.wrap;

/** Tags reports with the user's id only (no name or email), to group one person's errors. */
export function setMonitoringUser(id: string | null) {
  if (dsn) Sentry.setUser(id ? { id } : null);
}
