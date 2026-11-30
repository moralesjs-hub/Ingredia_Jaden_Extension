import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/src/components/ActionButton';
import { AppText } from '@/src/components/AppText';
import { useDataStore } from '@/src/data/store';
import { getRecipe, type RecipeDetail } from '@/src/api/client';
import { colors, radii, spacing } from '@/src/theme';

type RecipeDetailPanelProps = {
  recipeId: string | null;
  saved: boolean;
  saving: boolean;
  onClose: () => void;
  onToggleSaved: () => void;
};

export function RecipeDetailPanel({
  recipeId,
  saved,
  saving,
  onClose,
  onToggleSaved,
}: RecipeDetailPanelProps) {
  const store = useDataStore();
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [listMessage, setListMessage] = useState<string | null>(null);
  const requestId = useRef(0);

  const loadRecipe = useCallback(async (id: string) => {
    const activeRequest = ++requestId.current;
    setLoading(true);
    setError(null);
    setRecipe(null);
    try {
      const result = await getRecipe(id);
      if (activeRequest === requestId.current) setRecipe(result);
    } catch (cause) {
      if (activeRequest === requestId.current) {
        setError(cause instanceof TypeError
          ? "Can't connect to the recipe service. Check your connection and try again."
          : cause instanceof Error ? cause.message : 'Recipe details could not be loaded.');
      }
    } finally {
      if (activeRequest === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (recipeId) {
      void loadRecipe(recipeId);
      setListMessage(null);
    } else {
      requestId.current += 1;
      setRecipe(null);
      setError(null);
    }
    return () => {
      requestId.current += 1;
    };
  }, [loadRecipe, recipeId]);

  const addIngredients = async () => {
    if (!recipe) return;
    setAdding(true);
    setListMessage(null);
    try {
      const current = await store.listShopping();
      const existing = new Set(current.map((item) => item.name.trim().toLocaleLowerCase()));
      const additions: Array<{ name: string; checked: boolean }> = [];
      for (const rawName of recipe.ingredients) {
        const name = rawName.trim();
        const key = name.toLocaleLowerCase();
        if (key && !existing.has(key)) {
          existing.add(key);
          additions.push({ name, checked: false });
        }
      }
      await store.setShopping([...current, ...additions]);
      setListMessage(additions.length
        ? `${additions.length} ingredient${additions.length === 1 ? '' : 's'} added to your list.`
        : 'Your list already has these ingredients.');
    } catch (cause) {
      setListMessage(cause instanceof Error ? cause.message : 'Ingredients could not be added.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent={false}
      visible={recipeId !== null}
    >
      <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
        <View style={styles.header}>
          <AppText variant="eyebrow" color="muted">RECIPE DETAILS</AppText>
          <ActionButton label="Close" onPress={onClose} tone="quiet" style={styles.closeButton} />
        </View>
        {loading ? (
          <View style={styles.center}>
            <AppText variant="body" color="muted">Loading recipe…</AppText>
          </View>
        ) : error ? (
          <View style={styles.center}>
            <AppText variant="body" color="warm" accessibilityRole="alert">{error}</AppText>
            {recipeId ? <ActionButton label="Try again" onPress={() => void loadRecipe(recipeId)} /> : null}
          </View>
        ) : recipe ? (
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <AppText variant="eyebrow" color="muted">{recipe.category}</AppText>
            <AppText variant="display" style={styles.title}>{recipe.name}</AppText>
            <AppText variant="small" color="muted">
              {recipe.prep_time_minutes === null ? 'Prep time not listed' : `${recipe.prep_time_minutes} min`}
            </AppText>

            <View style={styles.actions}>
              <ActionButton
                label={saved ? 'Remove from saved' : 'Save recipe'}
                loading={saving}
                onPress={onToggleSaved}
                tone={saved ? 'secondary' : 'primary'}
                style={styles.action}
              />
              <ActionButton
                label="Add ingredients"
                loading={adding}
                onPress={() => void addIngredients()}
                style={styles.action}
              />
            </View>
            {listMessage ? (
              <AppText variant="small" color={listMessage.includes('could not') ? 'warm' : 'muted'} accessibilityRole="alert">
                {listMessage}
              </AppText>
            ) : null}

            <View style={styles.section}>
              <AppText variant="sectionTitle">Ingredients</AppText>
              {recipe.ingredients.map((ingredient, index) => (
                <View key={`${ingredient}-${index}`} style={styles.bulletRow}>
                  <View style={styles.bullet} />
                  <AppText variant="body" style={styles.listText}>{ingredient}</AppText>
                </View>
              ))}
            </View>

            <View style={styles.section}>
              <AppText variant="sectionTitle">Instructions</AppText>
              {recipe.instructions.map((instruction, index) => (
                <View key={`${index}-${instruction}`} style={styles.instructionRow}>
                  <View style={styles.stepNumber}>
                    <AppText variant="small" color="forest">{index + 1}</AppText>
                  </View>
                  <AppText variant="body" style={styles.instruction}>{instruction}</AppText>
                </View>
              ))}
            </View>

            <View style={styles.section}>
              <AppText variant="sectionTitle">Nutrition per serving</AppText>
              <View style={styles.nutritionGrid}>
                <Nutrition value={recipe.nutrition_per_serving.calories_kcal} unit="kcal" label="Calories" />
                <Nutrition value={recipe.nutrition_per_serving.protein_g} unit="g" label="Protein" />
                <Nutrition value={recipe.nutrition_per_serving.carbs_g} unit="g" label="Carbs" />
                <Nutrition value={recipe.nutrition_per_serving.fat_g} unit="g" label="Fat" />
              </View>
            </View>
          </ScrollView>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

function Nutrition({ value, unit, label }: { value: number | null; unit: string; label: string }) {
  return (
    <View style={styles.nutritionCard}>
      <AppText variant="sectionTitle">{value === null ? '—' : `${Math.round(value)} ${unit}`}</AppText>
      <AppText variant="small" color="muted">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bone,
  },
  header: {
    minHeight: 64,
    paddingTop: spacing.xxl + spacing.md,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  closeButton: {
    minWidth: 76,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  content: {
    gap: spacing.lg,
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  title: {
    fontSize: 34,
    lineHeight: 40,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  action: {
    flexGrow: 1,
    flexBasis: 140,
  },
  section: {
    gap: spacing.md,
    paddingTop: spacing.md,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  bullet: {
    width: 7,
    height: 7,
    marginTop: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.forest,
  },
  listText: {
    flex: 1,
  },
  instructionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  stepNumber: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.sageLight,
  },
  instruction: {
    flex: 1,
  },
  nutritionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  nutritionCard: {
    minWidth: '47%',
    flexGrow: 1,
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.white,
  },
});
