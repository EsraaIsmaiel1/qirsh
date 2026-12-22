import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, TextInput } from '@/src/components/ui/Text';
import { DynamicIcon } from '@/src/components/wallet/DynamicIcon';
import { Header } from '@/src/components/wallet/Header';
import { EmptyState, ErrorState, LoadingState } from '@/src/components/wallet/States';
import {
  useContacts,
  useFindRecipient,
  useRemoveContact,
  useRenameContact,
  useSaveContact,
} from '@/src/hooks/use-wallet-data';
import { normalizeNickname, walletErrorMessage } from '@/src/services/wallet-api';
import { useWalletTheme } from '@/src/store/wallet-theme-store';
import type { Contact } from '@/src/types/wallet';
import type { WalletPalette } from '@/src/utils/wallet-theme';
import { t, useT } from '@/src/i18n';

export default function ContactsScreen() {
  const { palette } = useWalletTheme();
  useT();
  const contacts = useContacts();
  const [editingId, setEditingId] = useState<string | null>(null);
  const list = contacts.data ?? [];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <Header title={t('Contacts')} showBack />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={contacts.isRefetching}
              onRefresh={() => void contacts.refetch()}
              tintColor={palette.primary}
            />
          }
        >
          <AddContact palette={palette} saved={list} />

          {contacts.isLoading ? (
            <LoadingState />
          ) : contacts.isError ? (
            <ErrorState
              message={walletErrorMessage(contacts.error)}
              onRetry={() => contacts.refetch()}
            />
          ) : list.length === 0 ? (
            <EmptyState
              icon="users"
              title={t('No contacts yet')}
              subtitle={t('People you send money to are saved here automatically.')}
            />
          ) : (
            <View
              style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
            >
              {list.map((c, i) => (
                <ContactRow
                  key={c.id}
                  contact={c}
                  palette={palette}
                  last={i === list.length - 1}
                  editing={editingId === c.id}
                  onToggle={() => setEditingId(editingId === c.id ? null : c.id)}
                  onDone={() => setEditingId(null)}
                />
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function AddContact({ palette, saved }: { palette: WalletPalette; saved: Contact[] }) {
  const find = useFindRecipient();
  const save = useSaveContact();
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<Contact | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const search = async () => {
    if (!query.trim()) return;
    setError(null);
    try {
      setResult(await find.mutateAsync(query));
    } catch (e) {
      setError(walletErrorMessage(e));
    }
  };

  const add = async (c: Contact) => {
    setError(null);
    try {
      await save.mutateAsync(c.id);
      setQuery('');
      setResult(undefined);
    } catch (e) {
      setError(walletErrorMessage(e));
    }
  };

  const alreadySaved = !!result && saved.some((c) => c.id === result.id);

  return (
    <View
      style={[
        styles.card,
        styles.addCard,
        { backgroundColor: palette.card, borderColor: palette.border },
      ]}
    >
      <Text style={[styles.addTitle, { color: palette.foreground }]}>{t('Add a contact')}</Text>
      <View style={styles.searchRow}>
        <View style={[styles.searchWrap, { backgroundColor: palette.muted }]}>
          <DynamicIcon name="search" size={20} color={palette.mutedForeground} />
          <TextInput
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              setResult(undefined);
              setError(null);
            }}
            onSubmitEditing={search}
            placeholder={t('@wallet_id or email')}
            placeholderTextColor={palette.mutedForeground}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            returnKeyType="search"
            accessibilityLabel={t('Wallet ID or email to add')}
            style={[styles.input, { color: palette.foreground }]}
          />
        </View>
        <Pressable
          onPress={search}
          disabled={!query.trim() || find.isPending}
          style={[
            styles.btn,
            { backgroundColor: palette.primary, opacity: !query.trim() || find.isPending ? 0.5 : 1 },
          ]}
          accessibilityRole="button"
        >
          <Text style={[styles.btnText, { color: palette.primaryForeground }]}>
            {find.isPending ? '...' : t('Find')}
          </Text>
        </Pressable>
      </View>

      {result === null ? (
        <Text style={[styles.hint, { color: palette.mutedForeground }]}>
          {t('No Qirsh user has that wallet ID or email.')}
        </Text>
      ) : result ? (
        <View style={styles.rowHead}>
          <Avatar text={result.avatar} palette={palette} />
          <View style={styles.rowMid}>
            <Text style={[styles.name, { color: palette.foreground }]} numberOfLines={1}>
              {result.name}
            </Text>
            <Text style={[styles.sub, { color: palette.mutedForeground }]}>@{result.walletTag}</Text>
          </View>
          {alreadySaved ? (
            <Text style={[styles.sub, { color: palette.mutedForeground }]}>{t('Already saved')}</Text>
          ) : (
            <Pressable
              onPress={() => add(result)}
              disabled={save.isPending}
              style={[
                styles.btn,
                { backgroundColor: palette.primary, opacity: save.isPending ? 0.5 : 1 },
              ]}
              accessibilityRole="button"
            >
              <Text style={[styles.btnText, { color: palette.primaryForeground }]}>
                {save.isPending ? t('Saving...') : t('Save')}
              </Text>
            </Pressable>
          )}
        </View>
      ) : null}

      {error ? (
        <Text style={[styles.error, { color: palette.error }]} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function ContactRow({
  contact,
  palette,
  last,
  editing,
  onToggle,
  onDone,
}: {
  contact: Contact;
  palette: WalletPalette;
  last: boolean;
  editing: boolean;
  onToggle: () => void;
  onDone: () => void;
}) {
  const router = useRouter();
  const rename = useRenameContact();
  const remove = useRemoveContact();
  const [nickname, setNickname] = useState(contact.nickname ?? '');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveName = async () => {
    const result = normalizeNickname(nickname);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setError(null);
    try {
      await rename.mutateAsync({ contactId: contact.id, nickname: result.nickname });
      onDone();
    } catch (e) {
      setError(walletErrorMessage(e));
    }
  };

  const removeContact = async () => {
    if (!confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    setError(null);
    try {
      await remove.mutateAsync(contact.id);
    } catch (e) {
      setConfirmRemove(false);
      setError(walletErrorMessage(e));
    }
  };

  return (
    <View
      style={[
        styles.row,
        !last && { borderBottomColor: palette.border, borderBottomWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <View style={styles.rowHead}>
        <Pressable
          onPress={onToggle}
          style={[styles.rowHead, styles.rowMid]}
          accessibilityRole="button"
          accessibilityLabel={t('Edit {name}', { name: contact.name })}
          accessibilityState={{ expanded: editing }}
        >
          <Avatar text={contact.avatar} palette={palette} />
          <View style={styles.rowMid}>
            <Text style={[styles.name, { color: palette.foreground }]} numberOfLines={1}>
              {contact.name}
            </Text>
            <Text style={[styles.sub, { color: palette.mutedForeground }]} numberOfLines={1}>
              {contact.nickname && contact.fullName
                ? `${contact.fullName} · @${contact.walletTag}`
                : `@${contact.walletTag}`}
            </Text>
          </View>
          <DynamicIcon
            name={editing ? 'x' : 'chevron-right'}
            size={20}
            color={palette.mutedForeground}
          />
        </Pressable>
        <Pressable
          onPress={() =>
            router.push({ pathname: '/(app)/send', params: { to: contact.walletTag } })
          }
          style={[styles.sendBtn, { backgroundColor: palette.muted }]}
          accessibilityRole="button"
          accessibilityLabel={t('Send to {name}', { name: contact.name })}
        >
          <DynamicIcon name="send" size={18} color={palette.primary} />
        </Pressable>
      </View>

      {editing ? (
        <View style={styles.editor}>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/(app)/send',
                params: { to: contact.walletTag, request: '1' },
              })
            }
            style={[styles.btn, { backgroundColor: palette.muted }]}
            accessibilityRole="button"
          >
            <Text style={[styles.btnText, { color: palette.foreground }]}>
              {t('Ask for money')}
            </Text>
          </Pressable>
          <TextInput
            value={nickname}
            onChangeText={(text) => {
              setNickname(text);
              setError(null);
            }}
            placeholder={contact.fullName || t('Nickname')}
            placeholderTextColor={palette.mutedForeground}
            maxLength={60}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={saveName}
            accessibilityLabel={t('Nickname for {name}', { name: contact.fullName || contact.name })}
            style={[
              styles.input,
              styles.nickInput,
              { color: palette.foreground, backgroundColor: palette.muted },
            ]}
          />
          {error ? (
            <Text style={[styles.error, { color: palette.error }]} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Pressable
              onPress={removeContact}
              disabled={remove.isPending}
              style={[
                styles.btn,
                { backgroundColor: confirmRemove ? palette.error : palette.errorLight },
              ]}
              accessibilityRole="button"
            >
              <Text style={[styles.btnText, { color: confirmRemove ? '#fff' : palette.error }]}>
                {remove.isPending
                ? t('Removing...')
                : confirmRemove
                  ? t('Tap again to remove')
                  : t('Remove')}
              </Text>
            </Pressable>
            <Pressable
              onPress={saveName}
              disabled={rename.isPending}
              style={[
                styles.btn,
                styles.btnGrow,
                { backgroundColor: palette.primary, opacity: rename.isPending ? 0.5 : 1 },
              ]}
              accessibilityRole="button"
            >
              <Text style={[styles.btnText, { color: palette.primaryForeground }]}>
                {rename.isPending ? t('Saving...') : t('Save nickname')}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Avatar({ text, palette }: { text: string; palette: WalletPalette }) {
  return (
    <View style={[styles.avatar, { backgroundColor: palette.primary }]}>
      <Text style={styles.avatarText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 40, gap: 16 },
  card: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16 },
  addCard: { paddingVertical: 16, gap: 12 },
  addTitle: { fontSize: 15, fontWeight: '700' },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  input: { flex: 1, fontSize: 15, paddingVertical: 0 },
  nickInput: { flex: 0, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  hint: { fontSize: 13 },
  row: { paddingVertical: 14 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowMid: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600' },
  sub: { fontSize: 13, marginTop: 2 },
  avatar: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  editor: { marginTop: 14, gap: 10 },
  error: { fontSize: 13, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 10 },
  btn: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnGrow: { flex: 1 },
  btnText: { fontSize: 15, fontWeight: '700' },
});
