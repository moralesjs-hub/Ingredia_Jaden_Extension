import { SafeAreaView } from 'react-native-safe-area-context';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type ViewProps,
} from 'react-native';

import { AppText } from '@/src/components/AppText';
import { IngrediaSymbol } from '@/src/components/IngrediaSymbol';
import { colors, radii, spacing } from '@/src/theme';

type ScreenFrameProps = ViewProps & {
  children: React.ReactNode;
  scrollable?: boolean;
};

export function ScreenFrame({
  children,
  style,
  scrollable = true,
  ...props
}: ScreenFrameProps) {
  const content = (
    <>
      <View style={styles.brandRow}>
        <View style={styles.brandMark}>
          <IngrediaSymbol symbol="find" size={18} color={colors.forest} />
        </View>
        <View>
          <AppText variant="eyebrow" color="forest">
            INGREDIA
          </AppText>
          <AppText variant="small" color="muted">
            Cook with what you have
          </AppText>
        </View>
      </View>
      <View {...props} style={[styles.pageContent, style]}>
        {children}
      </View>
    </>
  );

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.safeArea}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {scrollable ? (
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {content}
          </ScrollView>
        ) : (
          <View style={styles.fixedContent}>{content}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bone,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  fixedContent: {
    flex: 1,
    paddingHorizontal: spacing.xl,
  },
  brandRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  brandMark: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: colors.sageLight,
  },
  pageContent: {
    flex: 1,
  },
});
