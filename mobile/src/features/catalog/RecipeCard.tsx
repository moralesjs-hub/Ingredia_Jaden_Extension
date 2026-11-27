import { Pressable, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/src/components/ActionButton';
import { AppText } from '@/src/components/AppText';
import type { RecipeCatalogItem } from '@/src/api/client';
import { colors, radii, spacing } from '@/src/theme';

type RecipeCardProps = {
  recipe: RecipeCatalogItem;
  saved: boolean;
  saving: boolean;
  disabled?: boolean;
  onOpen: () => void;
  onToggleSaved: () => void;
};

export function RecipeCard({
  recipe,
  saved,
  saving,
  disabled = false,
  onOpen,
  onToggleSaved,
}: RecipeCardProps) {
  const calories = recipe.nutrition_per_serving.calories_kcal;
  const protein = recipe.nutrition_per_serving.protein_g;

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${recipe.name}`}
        onPress={onOpen}
        style={styles.details}
      >
        <AppText variant="eyebrow" color="muted">{recipe.category}</AppText>
        <AppText variant="sectionTitle" style={styles.name}>{recipe.name}</AppText>
        <AppText variant="small" color="muted">
          {recipe.prep_time_minutes === null ? 'Prep time not listed' : `${recipe.prep_time_minutes} min`}
          {'  ·  '}
          {calories === null ? 'Calories n/a' : `${Math.round(calories)} kcal`}
          {'  ·  '}
          {protein === null ? 'Protein n/a' : `${Math.round(protein)} g protein`}
        </AppText>
      </Pressable>
      <View style={styles.actions}>
        <ActionButton
          label="Details"
          onPress={onOpen}
          style={styles.action}
        />
        <ActionButton
          label={saved ? 'Unsave' : 'Save'}
          loading={saving}
          disabled={disabled}
          onPress={onToggleSaved}
          tone={saved ? 'quiet' : 'secondary'}
          style={styles.action}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radii.lg,
    backgroundColor: colors.white,
  },
  details: {
    gap: spacing.xs,
  },
  name: {
    marginTop: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: {
    flex: 1,
  },
});
