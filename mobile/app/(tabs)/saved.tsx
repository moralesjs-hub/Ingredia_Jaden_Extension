import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { ActionButton } from '@/src/components/ActionButton';
import { AppText } from '@/src/components/AppText';
import { ScreenFrame } from '@/src/components/ScreenFrame';
import { getRecipe, type RecipeDetail } from '@/src/api/client';
import { useDataStore } from '@/src/data/store';
import { RecipeCard } from '@/src/features/catalog/RecipeCard';
import { RecipeDetailPanel } from '@/src/features/catalog/RecipeDetailPanel';
import { colors, radii, spacing } from '@/src/theme';

export default function SavedScreen() {
  const store = useDataStore();
  const [recipes, setRecipes] = useState<RecipeDetail[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSaved = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const saved = await store.listSaved();
      const ids = saved.map((entry) => entry.recipeId);
      setSavedIds(ids);
      if (ids.length === 0) {
        setRecipes([]);
        return;
      }

      const results = await Promise.allSettled(ids.map((id) => getRecipe(id)));
      const loaded = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
      const failedCount = results.length - loaded.length;
      setRecipes(loaded);
      if (failedCount > 0) {
        setError(loaded.length
          ? `${failedCount} saved recipe${failedCount === 1 ? '' : 's'} could not be loaded. Check your connection and try again.`
          : 'Saved recipes could not be loaded. Check your connection and try again.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Saved recipes could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [store]);

  useFocusEffect(
    useCallback(() => {
      void loadSaved();
    }, [loadSaved]),
  );

  const unsave = async (recipeId: string) => {
    setSavingId(recipeId);
    setError(null);
    try {
      await store.unsaveRecipe(recipeId);
      setSavedIds((current) => current.filter((id) => id !== recipeId));
      setRecipes((current) => current.filter((recipe) => recipe.id !== recipeId));
      if (selectedId === recipeId) setSelectedId(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'This recipe could not be removed from saved.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <ScreenFrame>
      <View style={styles.content}>
        <AppText variant="eyebrow" color="muted">KEPT CLOSE</AppText>
        <AppText variant="display" style={styles.title}>Keep the good ones.</AppText>
        <AppText variant="body" color="muted" style={styles.subtitle}>
          Your saved recipes are ready whenever you need a little inspiration.
        </AppText>

        {error ? (
          <View style={styles.errorCard} accessibilityRole="alert">
            <AppText variant="small" color="warm">{error}</AppText>
            <ActionButton label="Try again" onPress={() => void loadSaved()} />
          </View>
        ) : null}
        {loading && recipes.length === 0 ? (
          <View style={styles.stateCard}>
            <AppText variant="body" color="muted">Loading saved recipes...</AppText>
          </View>
        ) : null}
        {!loading && !error && savedIds.length === 0 ? (
          <View style={styles.stateCard}>
            <AppText variant="sectionTitle">Nothing saved yet</AppText>
            <AppText variant="small" color="muted" style={styles.stateDescription}>
              Save a recipe from the catalog and it will be waiting here.
            </AppText>
          </View>
        ) : null}
        {recipes.map((recipe) => (
          <RecipeCard
            key={recipe.id}
            recipe={recipe}
            saved
            saving={savingId === recipe.id}
            disabled={savingId !== null && savingId !== recipe.id}
            onOpen={() => setSelectedId(recipe.id)}
            onToggleSaved={() => void unsave(recipe.id)}
          />
        ))}
      </View>
      <RecipeDetailPanel
        recipeId={selectedId}
        saved={selectedId !== null && savedIds.includes(selectedId)}
        saving={selectedId !== null && savingId === selectedId}
        onClose={() => setSelectedId(null)}
        onToggleSaved={() => {
          if (selectedId) void unsave(selectedId);
        }}
      />
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
  },
  subtitle: {
    marginBottom: spacing.sm,
  },
  stateCard: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
    borderRadius: radii.md,
    backgroundColor: colors.white,
  },
  stateDescription: {
    textAlign: 'center',
  },
  errorCard: {
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.warmSurface,
    borderRadius: radii.md,
    backgroundColor: colors.white,
  },
});
