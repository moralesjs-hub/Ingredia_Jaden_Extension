import { Text, type TextProps, type TextStyle } from 'react-native';

import { colors, type ColorToken, typography } from '@/src/theme';

const textStyles = {
  display: {
    fontFamily: typography.semibold,
    fontSize: 38,
    lineHeight: 43,
    letterSpacing: -1.7,
  },
  sectionTitle: {
    fontFamily: typography.semibold,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.5,
  },
  body: {
    fontFamily: typography.regular,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: -0.15,
  },
  small: {
    fontFamily: typography.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  eyebrow: {
    fontFamily: typography.semibold,
    fontSize: 10,
    lineHeight: 15,
    letterSpacing: 1.4,
  },
  mono: {
    fontFamily: typography.monoMedium,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.3,
  },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof textStyles;

type AppTextProps = TextProps & {
  variant?: TextVariant;
  color?: ColorToken;
};

export function AppText({
  variant = 'body',
  color = 'ink',
  style,
  ...props
}: AppTextProps) {
  return (
    <Text
      {...props}
      style={[textStyles[variant], { color: colors[color] }, style]}
    />
  );
}
