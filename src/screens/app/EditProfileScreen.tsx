import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { showAlert } from '@/src/components/AppAlert';
import { Text, TextInput } from '@/src/components/ui/Text';
import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { GradientButton } from '@/src/components/wallet/GradientButton';
import { Header } from '@/src/components/wallet/Header';
import { ErrorState, LoadingState } from '@/src/components/wallet/States';
import {
  useProfile,
  useRemoveAvatar,
  useUpdateProfileName,
  useUploadAvatar,
} from '@/src/hooks/use-wallet-data';
import { walletErrorMessage } from '@/src/services/wallet-api';
import { initials } from '@/src/utils/money';
import type { WalletPalette } from '@/src/utils/wallet-theme';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { useT } from '@/src/i18n';

const MAX_NAME = 100;

export default function EditProfileScreen() {
  const router = useRouter();
  const { palette } = useWalletTheme();
  const t = useT();
  const profile = useProfile();
  const updateName = useUpdateProfileName();
  // null = untouched, so the field shows the saved name once it loads.
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const uploadAvatar = useUploadAvatar();
  const removeAvatar = useRemoveAvatar();
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoBusy = uploadAvatar.isPending || removeAvatar.isPending;

  const pickPhoto = async () => {
    setPhotoError(null);
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (picked.canceled) return;
    try {
      await uploadAvatar.mutateAsync(picked.assets[0]);
    } catch (e) {
      setPhotoError(walletErrorMessage(e));
    }
  };

  const deletePhoto = async () => {
    setPhotoError(null);
    try {
      await removeAvatar.mutateAsync();
    } catch (e) {
      setPhotoError(walletErrorMessage(e));
    }
  };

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
    showAlert(t('Discard changes?'), t('Your new name has not been saved.'), [
      { text: t('Keep editing'), style: 'cancel' },
      { text: t('Discard'), style: 'destructive', onPress: () => router.back() },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Profile')} showBack onBack={handleBack} />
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
              <Pressable
                onPress={pickPhoto}
                disabled={photoBusy}
                accessibilityRole="button"
                accessibilityLabel={
                  profile.data.avatarUrl ? t('Change profile photo') : t('Add profile photo')
                }
              >
                {profile.data.avatarUrl ? (
                  <Image
                    source={{ uri: profile.data.avatarUrl }}
                    style={styles.avatar}
                    contentFit="cover"
                  />
                ) : (
                  <View style={[styles.avatar, { backgroundColor: palette.primary }]}>
                    <Text style={styles.avatarText}>{initials(name || profile.data.email)}</Text>
                  </View>
                )}
                <View
                  style={[
                    styles.camBadge,
                    { backgroundColor: palette.card, borderColor: palette.border },
                  ]}
                >
                  {photoBusy ? (
                    <ActivityIndicator size="small" color={palette.primary} />
                  ) : (
                    <DynamicIcon name="camera" size={16} color={palette.foreground} />
                  )}
                </View>
              </Pressable>
              {profile.data.avatarUrl ? (
                <Pressable
                  onPress={deletePhoto}
                  disabled={photoBusy}
                  accessibilityRole="button"
                  hitSlop={8}
                >
                  <Text style={[styles.removePhoto, { color: palette.mutedForeground }]}>
                    {t('Remove photo')}
                  </Text>
                </Pressable>
              ) : null}
              {photoError ? (
                <Text
                  style={[styles.photoError, { color: palette.error }]}
                  accessibilityRole="alert"
                >
                  {photoError}
                </Text>
              ) : null}
            </View>

            <Text style={[styles.label, { color: palette.foreground }]}>{t('Full name')}</Text>
            <View style={[styles.inputRow, { backgroundColor: palette.muted }]}>
              <DynamicIcon name="user" size={20} color={palette.mutedForeground} />
              <TextInput
                value={name}
                onChangeText={(text) => {
                  setDraft(text);
                  setError(null);
                }}
                placeholder={t('Your name')}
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
              {t('People see this name when you send them money.')}
            </Text>

            <View
              style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
            >
              <ReadOnlyRow label={t('Email')} value={profile.data.email} palette={palette} />
              <View style={[styles.divider, { backgroundColor: palette.border }]} />
              <View style={styles.readRow}>
                <View style={styles.readText}>
                  <Text style={[styles.readLabel, { color: palette.mutedForeground }]}>
                    {t('Wallet ID')}
                  </Text>
                  <Text style={[styles.readValue, { color: palette.foreground }]}>
                    @{profile.data.walletTag}
                  </Text>
                </View>
                <Pressable
                  onPress={copyTag}
                  style={[styles.copyBtn, { backgroundColor: palette.muted }]}
                  accessibilityRole="button"
                  accessibilityLabel={t('Copy wallet ID')}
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
              {t("Your email and wallet ID can't be changed.")}
            </Text>

            {error ? (
              <Text style={[styles.error, { color: palette.error }]} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}

            <GradientButton
              title={updateName.isPending ? t('Saving...') : t('Save changes')}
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
  camBadge: {
    position: 'absolute',
    end: -6,
    bottom: -6,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removePhoto: { fontSize: 13, fontWeight: '600', marginTop: 14 },
  photoError: { fontSize: 13, marginTop: 8, textAlign: 'center' },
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
