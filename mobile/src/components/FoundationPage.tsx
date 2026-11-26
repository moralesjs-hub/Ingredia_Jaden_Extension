import { StyleSheet, View } from 'react-native';

import { AppText } from '@/src/components/AppText';
import { IngrediaSymbol, type SymbolName } from '@/src/components/IngrediaSymbol';
import { ScreenFrame } from '@/src/components/ScreenFrame';
import { colors, radii, spacing } from '@/src/theme';

type FoundationPageProps = {
  eyebrow: string;
  title: string;
  description: string;
  icon: SymbolName;
};

export function FoundationPage({
  eyebrow,
  title,
  description,
  icon,
}: FoundationPageProps) {
  return (
    <ScreenFrame>
      <View style={styles.content}>
        <AppText variant="eyebrow" color="muted">
          {eyebrow}
        </AppText>
        <AppText variant="display" style={styles.title}>
          {title}
        </AppText>
        <AppText variant="body" color="muted" style={styles.description}>
          {description}
        </AppText>
        <View style={styles.mark}>
          <IngrediaSymbol symbol={icon} size={25} color={colors.forest} />
        </View>
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: spacing.xxxl,
  },
  title: {
    marginTop: spacing.md,
    maxWidth: 330,
  },
  description: {
    maxWidth: 300,
    marginTop: spacing.md,
  },
  mark: {
    width: 56,
    height: 56,
    marginTop: spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.sageEdge,
    borderRadius: radii.md,
    backgroundColor: colors.sageLight,
  },
});
