import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Text } from '@/src/components/ui/Text';

import { useWalletTheme } from '@/src/store/wallet-theme-store';
import { gradientStyle } from '@/src/utils/wallet-theme';

type GradientButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'error';
  style?: StyleProp<ViewStyle>;
};

export function GradientButton({
  title,
  onPress,
  disabled,
  loading,
  variant = 'primary',
  style,
}: GradientButtonProps) {
  const { palette } = useWalletTheme();
  const colors =
    variant === 'error'
      ? ([palette.gradientErrorStart, palette.gradientErrorEnd] as const)
      : ([palette.gradientStart, palette.gradientEnd] as const);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      style={({ pressed }) => [
        styles.press,
        (disabled || loading) && styles.disabled,
        pressed && !disabled && !loading && { opacity: 0.92 },
        style,
      ]}>
      <View style={[styles.grad, gradientStyle(colors[0], colors[1])]}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.text}>{title}</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  press: {
    borderRadius: 16,
    overflow: 'hidden',
    boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.15)',
  },
  grad: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  text: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.5,
  },
});
