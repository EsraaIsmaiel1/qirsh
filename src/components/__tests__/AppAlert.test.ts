import { Alert, Platform } from 'react-native';

import { answerAlert, showAlert, useWebAlerts } from '../AppAlert';

jest.mock('@/src/store/wallet-theme-store', () => ({ useWalletTheme: jest.fn() }));

const queue = () => useWebAlerts.getState().queue;

describe('showAlert', () => {
  const native = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

  afterEach(() => {
    jest.restoreAllMocks();
    useWebAlerts.setState({ queue: [] });
  });

  it('uses the system alert on a phone', () => {
    showAlert('Done', 'Saved.');
    expect(native).toHaveBeenCalledWith('Done', 'Saved.', undefined);
    expect(queue()).toEqual([]);
  });

  it('queues alerts on web, with an OK button by default', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    showAlert('First');
    showAlert('Second');
    expect(queue().map((a) => a.title)).toEqual(['First', 'Second']);
    expect(queue()[0].buttons).toEqual([{ text: 'OK' }]);
    answerAlert(queue()[0].buttons[0]);
    expect(queue().map((a) => a.title)).toEqual(['Second']);
  });

  it('runs the chosen button on web, which can show a follow-up alert', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const cancel = jest.fn();
    showAlert('Turn off?', undefined, [
      { text: 'Cancel', style: 'cancel', onPress: cancel },
      { text: 'Turn off', style: 'destructive', onPress: () => showAlert('Done') },
    ]);
    answerAlert(queue()[0].buttons[1]);
    expect(cancel).not.toHaveBeenCalled();
    expect(queue().map((a) => a.title)).toEqual(['Done']);
  });
});
