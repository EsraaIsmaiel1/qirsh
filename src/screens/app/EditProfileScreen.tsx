import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, TextInput } from '@/src/components/ui/Text';
import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { ErrorState, LoadingState } from '@/src/components/wallet/States';
import { useProfile, useUpdateProfileName } from '@/src/hooks/use-wallet-data';
import { walletErrorMessage } from '@/src/services/wallet-api';
import { initials } from '@/src/utils/money';
import type { WalletPalette } from '@/src/utils/wallet-theme';
import { useWalletTheme } from '@/src/store/wallet-theme-store';

const MAX_NAME = 100;

export default function EditProfileScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const profile = useProfile();
  const updateName = useUpdateProfileName();
  // null = untouched, so the field shows the saved name once it loads.
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const savedName = profile.data?.fullName ?? '';
  const name = draft ?? savedName;
  const changed = name.trim() !== savedName.trim();

  const handleSave = async () => {
    setError(null);
    try {
      await updateName.mutateAsync(name);
      router.back();
    } catch (e) {
      setError(walletErrorMessage(e));
    }
  };

  const copyTag = async () => {
    if (!profile.data) return;
    await Clipboard.setStringAsync(`@${profile.data.walletTag}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleBack = () => {
    if (!changed || updateName.isPending) {
      router.back();
      return;
    }
    Alert.alert('Discard changes?', 'Your new name has not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => router.back() },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title="Profile" showBack onBack={handleBack} />
      {profile.isLoading ? (
        <LoadingState />
      ) : profile.isError || !profile.data ? (
        <ErrorState message={walletErrorMessage(profile.error)} onRetry={() => profile.refetch()} />
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.avatarWrap}>
              <View style={[styles.avatar, { backgroundColor: palette.primary }]}>
                <Text style={styles.avatarText}>{initials(name || profile.data.email)}</Text>
              </View>
            </View>

            <Text style={[styles.label, { color: palette.foreground }]}>Full name</Text>
            <View style={[styles.inputRow, { backgroundColor: palette.muted }]}>
              <DynamicIcon name="user" size={20} color={palette.mutedForeground} />
              <TextInput
                value={name}
                onChangeText={(t) => {
                  setDraft(t);
                  setError(null);
                }}
                placeholder="Your name"
                placeholderTextColor={palette.mutedForeground}
                maxLength={MAX_NAME}
                autoCapitalize="words"
                autoComplete="name"
                returnKeyType="done"
                onSubmitEditing={() => changed && name.trim() && handleSave()}
                style={[styles.input, { color: palette.foreground }]}
              />
            </View>
            <Text style={[styles.hint, { color: palette.mutedForeground }]}>
              People see this name when you send them money.
            </Text>

            <View
              style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
            >
              <ReadOnlyRow label="Email" value={profile.data.email} palette={palette} />
              <View style={[styles.divider, { backgroundColor: palette.border }]} />
              <View style={styles.readRow}>
                <View style={styles.readText}>
                  <Text style={[styles.readLabel, { color: palette.mutedForeground }]}>
                    Wallet ID
                  </Text>
                  <Text style={[styles.readValue, { color: palette.foreground }]}>
                    @{profile.data.walletTag}
                  </Text>
                </View>
                <Pressable
                  onPress={copyTag}
                  style={[styles.copyBtn, { backgroundColor: palette.muted }]}
                  accessibilityRole="button"
                  accessibilityLabel="Copy wallet ID"
                >
                  <DynamicIcon
                    name={copied ? 'check' : 'copy'}
                    size={18}
                    color={copied ? palette.success : palette.foreground}
                  />
                </Pressable>
              </View>
            </View>
            <Text style={[styles.hint, { color: palette.mutedForeground }]}>
              Your email and wallet ID can&apos;t be changed.
            </Text>

            {error ? (
              <Text style={[styles.error, { color: palette.error }]} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}

            <GradientButton
              title={updateName.isPending ? 'Saving...' : 'Save changes'}
              onPress={handleSave}
              loading={updateName.isPending}
              disabled={!changed || !name.trim()}
              style={styles.save}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

function ReadOnlyRow({
  label,
  value,
  palette,
}: {
  label: string;
  value: string;
  palette: WalletPalette;
}) {
  return (
    <View style={styles.readRow}>
      <View style={styles.readText}>
        <Text style={[styles.readLabel, { color: palette.mutedForeground }]}>{label}</Text>
        <Text style={[styles.readValue, { color: palette.foreground }]} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 17, paddingTop: 24, paddingBottom: 40 },
  avatarWrap: { alignItems: 'center', marginBottom: 24 },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 30, fontWeight: '800' },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  input: { fontSize: 16, flex: 1, padding: 0 },
  hint: { fontSize: 12, marginTop: 8, marginBottom: 20, paddingHorizontal: 4 },
  card: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16 },
  readRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  readText: { flex: 1 },
  readLabel: { fontSize: 12, marginBottom: 2 },
  readValue: { fontSize: 15, fontWeight: '600' },
  divider: { height: StyleSheet.hairlineWidth },
  copyBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: { fontSize: 14, fontWeight: '600', marginBottom: 12, textAlign: 'center' },
  save: { marginTop: 4 },
});
