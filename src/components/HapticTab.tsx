import { BottomTabBarButtonProps } from 'expo-router/js-tabs';
import * as Haptics from 'expo-haptics';
import { Pressable } from 'react-native';

// The tab bar passes an untyped ref; Pressable's ref is a native element, so it is left out.
export function HapticTab({ ref: _ref, ...props }: BottomTabBarButtonProps) {
  return (
    <Pressable
      {...props}
      onPressIn={(ev) => {
        if (process.env.EXPO_OS === 'ios') {
          // Add a soft haptic feedback when pressing down on the tabs.
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        props.onPressIn?.(ev);
      }}
    />
  );
}
