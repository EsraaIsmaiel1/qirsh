import { LOCK_AFTER_MS, useAppLockStore } from '../app-lock-store';

const { unlock, handleAppState } = useAppLockStore.getState();
const unlocked = () => useAppLockStore.getState().unlocked;

beforeEach(() => useAppLockStore.setState({ unlocked: false, leftAt: null }));

describe('app lock', () => {
  it('starts locked and stays locked when the app is left and reopened', () => {
    handleAppState('background', 0);
    handleAppState('active', 10);
    expect(unlocked()).toBe(false);
  });

  it('stays unlocked for a short switch to another app', () => {
    unlock();
    handleAppState('background', 1000);
    handleAppState('active', 1000 + LOCK_AFTER_MS - 1);
    expect(unlocked()).toBe(true);
  });

  it('locks after being away for a minute', () => {
    unlock();
    handleAppState('background', 1000);
    handleAppState('active', 1000 + LOCK_AFTER_MS);
    expect(unlocked()).toBe(false);
  });

  it('is not locked again by a slow device check that sends the app to the background', () => {
    handleAppState('background', 0); // the phone's passcode screen opens
    unlock();
    handleAppState('active', LOCK_AFTER_MS * 2);
    expect(unlocked()).toBe(true);
  });

  it('ignores the brief inactive state while the app stays open', () => {
    unlock();
    handleAppState('inactive', 0);
    handleAppState('active', LOCK_AFTER_MS * 2);
    expect(unlocked()).toBe(true);
  });
});
