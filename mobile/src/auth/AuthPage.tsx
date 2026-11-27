import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/src/components/AppText';
import { ScreenFrame } from '@/src/components/ScreenFrame';
import { spacing } from '@/src/theme';

type AuthPageProps = PropsWithChildren<{
  title: string;
  description: string;
}>;

export function AuthPage({ title, description, children }: AuthPageProps) {
  return (
    <ScreenFrame>
      <View style={styles.content}>
        <AppText variant="eyebrow" color="forest">YOUR KITCHEN, YOUR ACCOUNT</AppText>
        <AppText variant="display" style={styles.title}>{title}</AppText>
        <AppText variant="body" color="muted" style={styles.description}>
          {description}
        </AppText>
        <View style={styles.form}>{children}</View>
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  title: {
    marginTop: spacing.md,
  },
  description: {
    marginTop: spacing.md,
  },
  form: {
    gap: spacing.md,
    marginTop: spacing.xxl,
  },
});
