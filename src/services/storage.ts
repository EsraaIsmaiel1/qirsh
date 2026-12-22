/**
 * Key-value storage for the sign-in session, language, theme and preferences.
 * On phones it is expo-sqlite's localStorage (Expo's replacement for AsyncStorage); on web,
 * the browser's own localStorage, where AsyncStorage kept the same keys anyway.
 * Same async shape as AsyncStorage, so Supabase can use it as its auth storage.
 */
import 'expo-sqlite/localStorage/install';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const MIGRATED_KEY = 'qirsh_storage_migrated';

const local = (): Storage | null => (typeof localStorage === 'undefined' ? null : localStorage);

// shortcut: AsyncStorage stays installed only to copy what older versions saved, so nobody is
// signed out or loses settings on update; drop it (and this copy) a release or two later.
const ready: Promise<void> = (async () => {
  const store = local();
  if (Platform.OS === 'web' || !store || store.getItem(MIGRATED_KEY)) return;
  try {
    const pairs = await AsyncStorage.multiGet(await AsyncStorage.getAllKeys());
    for (const [key, value] of pairs) {
      if (value != null && store.getItem(key) == null) store.setItem(key, value);
    }
    store.setItem(MIGRATED_KEY, '1');
  } catch {
    /* start from what's already here rather than block the app */
  }
})();

export const storage = {
  getItem: async (key: string): Promise<string | null> => {
    await ready;
    return local()?.getItem(key) ?? null;
  },
  setItem: async (key: string, value: string): Promise<void> => {
    await ready;
    local()?.setItem(key, value);
  },
  removeItem: async (key: string): Promise<void> => {
    await ready;
    local()?.removeItem(key);
  },
};
