import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { showAlert } from '@/src/components/AppAlert';
import { Text } from '@/src/components/ui/Text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import type { WalletPalette } from '@/src/utils/wallet-theme';
import { Header } from '@/src/components/wallet/Header';
import { usePinGate } from '@/src/hooks/use-pin-gate';
import {
  useContacts,
  useProfile,
  useSecurityStatus,
  useTransactionCount,
  useWallet,
} from '@/src/hooks/use-wallet-data';
import { supabase } from '@/src/services/supabase';
import { deleteMyAccount, walletErrorMessage } from '@/src/services/wallet-api';
import {
  notificationsSupported,
  requestNotificationPermission,
} from '@/src/services/notifications';
import { useAppLockStore } from '@/src/store/app-lock-store';
import { usePrefs, usePrefsStore } from '@/src/store/prefs-store';
import {
  confirmDeviceOwner,
  disableBiometric,
  enableBiometric,
  isBiometricAvailable,
  isBiometricEnabled,
  isDeviceSecured,
} from '@/src/services/biometric';
import { authErrorMessage, useSession } from '@/src/store/session-store';
import { formatCents, initials } from '@/src/utils/money';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { useLanguageStore, useT } from '@/src/i18n';
import { gradientStyle } from '@/src/utils/wallet-theme';

export default function SettingsScreen() {
  const router = useRouter();
  const { signOut, session } = useSession();
  const userId = session?.user.id ?? '';
  const { palette, scheme, toggleTheme } = useWalletTheme();
  const t = useT();
  const lang = useLanguageStore((s) => s.lang);
  const setLang = useLanguageStore((s) => s.setLang);
  const { notificationsEnabled, appLock } = usePrefs();
  const updatePrefs = usePrefsStore((s) => s.update);
  const [biometric, setBiometric] = useState(false);
  const profile = useProfile();
  const wallet = useWallet();
  const txCount = useTransactionCount();
  const contacts = useContacts();
  const security = useSecurityStatus();
  const hasPin = security.data?.hasPin ?? false;
  const { authorize, pinModal } = usePinGate();
  const [bioAvailable, setBioAvailable] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [available, enabled] = await Promise.all([
        isBiometricAvailable(),
        isBiometricEnabled(userId),
      ]);
      if (alive) {
        setBioAvailable(available);
        setBiometric(enabled);
      }
    })();
    return () => {
      alive = false;
    };
  }, [userId]);

  const toggleBiometric = async () => {
    if (biometric) {
      await disableBiometric(userId);
      setBiometric(false);
      return;
    }
    if (!bioAvailable) {
      showAlert(
        t('Not available'),
        t('Set up a fingerprint or Face ID in your phone settings first, then try again.')
      );
      return;
    }
    const auth = await authorize({
      title: t('Enter your PIN'),
      subtitle: t('Confirm your PIN to turn on fingerprint / Face ID for payments'),
      allowBiometric: false,
    });
    if (!auth?.pin) return;
    setBiometric(await enableBiometric(userId, auth.pin));
  };

  const toggleAppLock = async () => {
    if (appLock) {
      await updatePrefs({ appLock: false });
      return;
    }
    if (!(await isDeviceSecured())) {
      showAlert(
        t('Not available'),
        Platform.OS === 'web'
          ? t('App lock works in the Qirsh app on your phone.')
          : t('Set up a screen lock in your phone settings first, then try again.')
      );
      return;
    }
    // Prove it works before relying on it.
    if (!(await confirmDeviceOwner(t('Confirm to lock Qirsh')))) return;
    useAppLockStore.getState().unlock();
    await updatePrefs({ appLock: true });
  };

  const toggleNotifications = async () => {
    if (notificationsEnabled) {
      await updatePrefs({ notificationsEnabled: false });
      return;
    }
    if (!notificationsSupported()) {
      showAlert(t('Not available'), t('Money alerts work in the Qirsh app on your phone.'));
      return;
    }
    if (!(await requestNotificationPermission())) {
      showAlert(
        t('Notifications are off'),
        t(
          'Allow notifications for Qirsh in your phone settings to get alerts about money and requests.'
        )
      );
      return;
    }
    await updatePrefs({ notificationsEnabled: true });
  };

  const toggleLanguage = async () => {
    if (await setLang(lang === 'ar' ? 'en' : 'ar')) {
      showAlert(t('Restart needed'), t('Close and reopen Qirsh to finish switching the layout.'));
    }
  };

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const balanceCents = wallet.data?.balanceCents ?? 0;

  const handleDeleteAccount = async () => {
    setDeleteError(null);
    const auth = await authorize({
      title: t('Delete account'),
      subtitle: t('Enter your PIN to permanently delete your Qirsh account'),
      allowBiometric: false,
    });
    if (!auth) return;
    setDeleting(true);
    try {
      await deleteMyAccount(userId, auth.token);
      await disableBiometric(userId);
      await signOut();
      router.replace('/(auth)/login');
    } catch (e) {
      setDeleteError(walletErrorMessage(e));
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    router.replace('/(auth)/login');
  };

  const signOutOthers = () => {
    showAlert(
      t('Sign out other devices?'),
      t('Every other phone or browser signed in to your account will be signed out. This one stays signed in.'),
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Sign out others'),
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase.auth.signOut({ scope: 'others' });
            if (error) showAlert(t('Something went wrong'), authErrorMessage(error));
            else showAlert(t('Done'), t('Your other devices have been signed out.'));
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Settings')} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Pressable
            onPress={() => router.push('/(app)/edit-profile')}
            style={styles.profileRow}
            accessibilityRole="button"
            accessibilityLabel={t('Edit profile')}
          >
            <LinearAvatar
              text={initials(profile.data?.fullName || profile.data?.email)}
              url={profile.data?.avatarUrl}
            />
            <View style={styles.profileText}>
              <Text style={[styles.profileName, { color: palette.foreground }]} numberOfLines={1}>
                {profile.data?.fullName || '—'}
              </Text>
              <Text
                style={[styles.profileEmail, { color: palette.mutedForeground }]}
                numberOfLines={1}
              >
                {profile.data?.email ?? ''}
              </Text>
            </View>
            <View style={[styles.smallIcon, { backgroundColor: palette.muted }]}>
              <DynamicIcon name="chevron-right" size={20} color={palette.mutedForeground} />
            </View>
          </Pressable>
          <View style={[styles.statsRow, { borderTopColor: palette.border }]}>
            <View style={styles.stat}>
              <Text style={[styles.statNum, { color: palette.primary }]}>
                {txCount.data ?? '—'}
              </Text>
              <Text style={[styles.statLabel, { color: palette.mutedForeground }]}>
                {t('Transactions')}
              </Text>
            </View>
            <View style={styles.stat}>
              <Text style={[styles.statNum, { color: palette.success }]}>
                {contacts.data?.length ?? '—'}
              </Text>
              <Text style={[styles.statLabel, { color: palette.mutedForeground }]}>
                {t('Contacts')}
              </Text>
            </View>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.foreground }]}>{t('Preferences')}</Text>

          <SettingsRow
            palette={palette}
            icon={scheme === 'dark' ? 'moon' : 'sun'}
            title={t('Theme')}
            subtitle={scheme === 'dark' ? t('Dark mode') : t('Light mode')}
            onPress={toggleTheme}
          />
          <SettingsRow
            palette={palette}
            icon="tag"
            title={t('Budgets & categories')}
            subtitle={t('Set spending limits and add your own categories')}
            onPress={() => router.push('/(app)/budgets')}
          />
          <SettingsRow
            palette={palette}
            icon="users"
            title={t('Contacts')}
            subtitle={t('Save, rename or remove people you pay')}
            onPress={() => router.push('/(app)/contacts')}
          />
          <SettingsRow
            palette={palette}
            icon="globe"
            title={t('Language')}
            // Each language's own name, so it can be found whichever language is showing.
            subtitle={lang === 'ar' ? 'العربية' : 'English'}
            onPress={toggleLanguage}
          />
          <SettingsRow
            palette={palette}
            icon="cash"
            title={t('Wallet currency')}
            subtitle={wallet.data?.currency ?? '—'}
            showChevron={false}
          />
          <SettingsToggleRow
            palette={palette}
            icon="bell"
            title={t('Money alerts')}
            subtitle={
              !notificationsSupported()
                ? t('Not available on web')
                : notificationsEnabled
                  ? t('When you receive money or a request')
                  : t('Off')
            }
            value={notificationsEnabled && notificationsSupported()}
            onToggle={toggleNotifications}
          />
        </View>

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.foreground }]}>{t('Security')}</Text>
          <SettingsToggleRow
            palette={palette}
            icon="shield"
            title={t('Fingerprint / Face ID')}
            subtitle={
              biometric
                ? t('Used to confirm payments')
                : bioAvailable
                  ? t('Off')
                  : t('Not set up on this device')
            }
            value={biometric}
            onToggle={toggleBiometric}
          />
          <SettingsToggleRow
            palette={palette}
            icon="lock"
            title={t('Lock Qirsh')}
            subtitle={
              Platform.OS === 'web'
                ? t('Not available on web')
                : t('Ask for your fingerprint, face or phone passcode when you open it')
            }
            value={appLock && Platform.OS !== 'web'}
            onToggle={toggleAppLock}
          />
          <SettingsRow
            palette={palette}
            icon="lock"
            title={hasPin ? t('Change PIN') : t('Set Payment PIN')}
            subtitle={
              hasPin ? t('Update your 6-digit payment PIN') : t('Required before you can send money')
            }
            onPress={() => router.push('/(app)/change-pin')}
            showChevron
          />
          <SettingsRow
            palette={palette}
            icon="shield"
            title={t('Two-factor sign-in')}
            subtitle={t('Ask for an authenticator app code when signing in')}
            onPress={() => router.push('/(app)/two-factor-setup')}
            showChevron
          />
          <SettingsRow
            palette={palette}
            icon="mail"
            title={t('Change email')}
            subtitle={session?.user.email ?? ''}
            onPress={() => router.push('/(app)/change-email')}
            showChevron
          />
          <SettingsRow
            palette={palette}
            icon="logout"
            title={t('Sign out other devices')}
            subtitle={t('Keep only this device signed in')}
            onPress={signOutOthers}
          />
        </View>
        {pinModal}

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.foreground }]}>
            {t('Help and legal')}
          </Text>
          <SettingsRow
            palette={palette}
            icon="help-circle"
            title={t('Help')}
            subtitle={t('Common questions and contact')}
            onPress={() => router.push('/help')}
          />
          <SettingsRow
            palette={palette}
            icon="statement"
            title={t('Terms of Service')}
            subtitle={t('The rules for using Qirsh')}
            onPress={() => router.push('/legal')}
          />
          <SettingsRow
            palette={palette}
            icon="shield"
            title={t('Privacy Policy')}
            subtitle={t('What Qirsh stores and who sees it')}
            onPress={() => router.push({ pathname: '/legal', params: { doc: 'privacy' } })}
          />
        </View>

        <Pressable
          onPress={handleLogout}
          style={[styles.logout, { backgroundColor: `${palette.error}1a` }]}
          accessibilityRole="button"
        >
          <DynamicIcon name="logout" size={20} color={palette.error} />
          <Text style={[styles.logoutText, { color: palette.error }]}>{t('Logout')}</Text>
        </Pressable>

        {deleteOpen ? (
          <View
            style={[styles.card, { backgroundColor: palette.card, borderColor: palette.error }]}
          >
            <Text style={[styles.sectionTitle, { color: palette.error }]}>
              {t('Delete account')}
            </Text>
            <Text style={[styles.deleteText, { color: palette.mutedForeground }]}>
              {t(
                'This permanently deletes your wallet, transaction history, budgets, categories and contacts. It cannot be undone. People you paid keep their own records of those payments.'
              )}
            </Text>
            {balanceCents !== 0 ? (
              <Text style={[styles.deleteText, { color: palette.error }]}>
                {t('Your wallet still has {amount}. Send or spend it first.', {
                  amount: `${wallet.data?.currency ?? 'EGP'} ${formatCents(balanceCents)}`,
                })}
              </Text>
            ) : null}
            {!hasPin ? (
              <Text style={[styles.deleteText, { color: palette.error }]}>
                {t('Set a payment PIN first. It confirms that it is really you.')}
              </Text>
            ) : null}
            {deleteError ? (
              <Text style={[styles.deleteText, { color: palette.error }]} accessibilityRole="alert">
                {deleteError}
              </Text>
            ) : null}
            <View style={styles.deleteActions}>
              <Pressable
                onPress={() => {
                  setDeleteOpen(false);
                  setDeleteError(null);
                }}
                style={[styles.deleteBtn, { backgroundColor: palette.muted }]}
                accessibilityRole="button"
              >
                <Text style={[styles.logoutText, { color: palette.foreground }]}>{t('Cancel')}</Text>
              </Pressable>
              {hasPin ? (
                <Pressable
                  onPress={handleDeleteAccount}
                  disabled={deleting || balanceCents !== 0 || !wallet.data}
                  style={[
                    styles.deleteBtn,
                    styles.deleteGrow,
                    {
                      backgroundColor: palette.error,
                      opacity: deleting || balanceCents !== 0 || !wallet.data ? 0.5 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.logoutText, { color: '#fff' }]}>
                    {deleting ? t('Deleting...') : t('Delete my account')}
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => router.push('/(app)/change-pin')}
                  style={[styles.deleteBtn, styles.deleteGrow, { backgroundColor: palette.primary }]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.logoutText, { color: palette.primaryForeground }]}>
                    {t('Set PIN')}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => setDeleteOpen(true)}
            style={styles.deleteLink}
            accessibilityRole="button"
          >
            <Text style={[styles.deleteLinkText, { color: palette.mutedForeground }]}>
              {t('Delete account')}
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function LinearAvatar({ text, url }: { text: string; url?: string }) {
  if (url) return <Image source={{ uri: url }} style={styles.avatar} contentFit="cover" />;
  return (
    <View style={[styles.avatar, gradientStyle('#13877B', '#0B5F57')]}>
      <Text style={styles.avatarText}>{text}</Text>
    </View>
  );
}

function SettingsRow({
  palette,
  icon,
  title,
  subtitle,
  onPress,
  showChevron,
}: {
  palette: WalletPalette;
  icon: string;
  title: string;
  subtitle: string;
  /** Omit for a read-only row. */
  onPress?: () => void;
  showChevron?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={styles.row}
      accessibilityRole={onPress ? 'button' : 'text'}
    >
      <View style={[styles.rowIcon, { backgroundColor: palette.muted }]}>
        <DynamicIcon name={icon} size={20} color={palette.foreground} />
      </View>
      <View style={styles.rowMid}>
        <Text style={[styles.rowTitle, { color: palette.foreground }]}>{title}</Text>
        <Text style={[styles.rowSub, { color: palette.mutedForeground }]}>{subtitle}</Text>
      </View>
      {(showChevron ?? true) && (
        <DynamicIcon name="chevron-right" size={20} color={palette.mutedForeground} />
      )}
    </Pressable>
  );
}

function SettingsToggleRow({
  palette,
  icon,
  title,
  subtitle,
  value,
  onToggle,
}: {
  palette: WalletPalette;
  icon: string;
  title: string;
  subtitle: string;
  value: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      onPress={onToggle}
      style={styles.row}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
    >
      <View style={[styles.rowIcon, { backgroundColor: palette.muted }]}>
        <DynamicIcon name={icon} size={20} color={palette.foreground} />
      </View>
      <View style={styles.rowMid}>
        <Text style={[styles.rowTitle, { color: palette.foreground }]}>{title}</Text>
        <Text style={[styles.rowSub, { color: palette.mutedForeground }]}>{subtitle}</Text>
      </View>
      <View
        style={[
          styles.track,
          {
            backgroundColor: value ? palette.primary : palette.muted,
            justifyContent: value ? 'flex-end' : 'flex-start',
          },
        ]}
      >
        <View style={styles.knob} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 17, paddingBottom: 100, paddingTop: 8, gap: 16 },
  card: {
    borderRadius: 24,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 16 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 22, fontWeight: '800' },
  profileText: { flex: 1 },
  profileName: { fontSize: 18, fontWeight: '700' },
  profileEmail: { fontSize: 14, marginTop: 4 },
  smallIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 16,
    gap: 12,
  },
  stat: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 11, marginTop: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 8, paddingHorizontal: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 16,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMid: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 13, marginTop: 2 },
  track: {
    width: 48,
    height: 28,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  knob: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#fff',
    marginTop: 0,
  },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
    marginTop: 8,
  },
  logoutText: { fontSize: 16, fontWeight: '700' },
  deleteText: { fontSize: 14, lineHeight: 20, marginBottom: 10, paddingHorizontal: 4 },
  deleteActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  deleteBtn: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteGrow: { flex: 1 },
  deleteLink: { alignItems: 'center', paddingVertical: 14 },
  deleteLinkText: { fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' },
});
