import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/src/components/AppText';
import { colors, radii, spacing } from '@/src/theme';

type AuthFieldProps = {
  label: string;
  value: string;
  onChangeText(value: string): void;
  secureTextEntry?: boolean;
  keyboardType?: 'email-address' | 'default';
  autoCapitalize?: 'none' | 'sentences';
  autoComplete?: 'email' | 'password' | 'new-password';
};

export function AuthField({
  label,
  value,
  onChangeText,
  secureTextEntry = false,
  keyboardType = 'default',
  autoCapitalize = 'none',
  autoComplete,
}: AuthFieldProps) {
  return (
    <View style={styles.field}>
      <AppText variant="small" color="forest">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        autoCorrect={false}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry}
        style={styles.input}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.xs,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    color: colors.ink,
    fontFamily: 'Geist_400Regular',
    fontSize: 16,
  },
});
