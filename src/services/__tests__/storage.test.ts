jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

// A minimal localStorage, like the one expo-sqlite installs on phones.
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
    key: (i) => [...data.keys()][i] ?? null,
  };
}

/** A fresh app start: AsyncStorage holds `old` (what an older version saved), then storage loads. */
async function startApp(old: Record<string, string> = {}) {
  let storage!: typeof import('../storage').storage;
  await jest.isolateModulesAsync(async () => {
    // require: each simulated app start needs fresh module copies.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-async-storage/async-storage');
    const AsyncStorage = mod.default ?? mod;
    for (const [k, v] of Object.entries(old)) await AsyncStorage.setItem(k, v);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    storage = require('../storage').storage;
  });
  return storage;
}

describe('storage', () => {
  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = memoryStorage();
  });

  it('copies what older versions saved in AsyncStorage, once', async () => {
    const storage = await startApp({
      qirsh_language: 'ar',
      'sb-project-auth-token': '{"access_token":"x"}',
    });
    expect(await storage.getItem('qirsh_language')).toBe('ar');
    expect(await storage.getItem('sb-project-auth-token')).toBe('{"access_token":"x"}');

    // On the next start the copy doesn't run again, so it can't undo a newer value.
    await storage.setItem('qirsh_language', 'en');
    const next = await startApp({ qirsh_language: 'ar' });
    expect(await next.getItem('qirsh_language')).toBe('en');
  });

  it('keeps a value already in the new storage', async () => {
    localStorage.setItem('qirsh_theme', 'dark');
    const storage = await startApp({ qirsh_theme: 'light' });
    expect(await storage.getItem('qirsh_theme')).toBe('dark');
  });

  it('sets and removes values', async () => {
    const storage = await startApp();
    await storage.setItem('k', 'v');
    expect(await storage.getItem('k')).toBe('v');
    await storage.removeItem('k');
    expect(await storage.getItem('k')).toBeNull();
  });
});
