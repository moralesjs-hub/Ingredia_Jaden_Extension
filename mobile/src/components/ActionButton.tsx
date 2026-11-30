import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  useReducedMotion,
  withSpring,
} from 'react-native-reanimated';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { AppText } from '@/src/components/AppText';
import { IngrediaSymbol, type SymbolName } from '@/src/components/IngrediaSymbol';
import { colors, radii, spacing } from '@/src/theme';

type ActionButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  icon?: SymbolName;
  tone?: 'primary' | 'secondary' | 'quiet';
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ActionButton({
  label,
  icon,
  tone = 'secondary',
  loading = false,
  disabled = false,
  onPressIn,
  onPressOut,
  onPress,
  style,
  ...props
}: ActionButtonProps) {
  const scale = useSharedValue(1);
  const reducedMotion = useReducedMotion();
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const isDisabled = disabled || loading;
  const foreground = tone === 'primary' ? colors.white : colors.forest;
  const buttonStyle = [
    styles.button,
    tone === 'primary' && styles.primary,
    tone === 'secondary' && styles.secondary,
    tone === 'quiet' && styles.quiet,
    isDisabled && styles.disabled,
    style,
  ];

  return (
    <Animated.View style={[animatedStyle, buttonStyle]}>
      <Pressable
        {...props}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        disabled={isDisabled}
        onPressIn={(event) => {
          scale.value = reducedMotion
            ? 1
            : withSpring(0.97, { damping: 16, stiffness: 280 });
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          scale.value = reducedMotion
            ? 1
            : withSpring(1, { damping: 15, stiffness: 240 });
          onPressOut?.(event);
        }}
        onPress={(event) => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onPress?.(event);
        }}
        style={styles.pressable}
      >
        {loading ? (
          <ActivityIndicator color={foreground} />
        ) : (
          <View style={styles.contents}>
            {icon ? (
              <IngrediaSymbol symbol={icon} color={foreground} size={18} />
            ) : null}
            <AppText
              variant="small"
              color={tone === 'primary' ? 'white' : 'forest'}
              style={styles.label}
            >
              {label}
            </AppText>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  primary: {
    backgroundColor: colors.forest,
  },
  secondary: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  quiet: {
    backgroundColor: 'transparent',
  },
  disabled: {
    opacity: 0.48,
  },
  pressable: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  contents: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  label: {
    fontFamily: 'Geist_500Medium',
    textAlign: 'center',
  },
});
