import { useCallback, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';

import { ActionButton } from '@/src/components/ActionButton';
import { AppText } from '@/src/components/AppText';
import { ScreenFrame } from '@/src/components/ScreenFrame';
import { useDataStore } from '@/src/data/store';
import {
  getRecipes,
  type RecipeCatalogItem,
  type RecipeCatalogQuery,
} from '@/src/api/client';
import { RecipeCard } from '@/src/features/catalog/RecipeCard';
import { RecipeDetailPanel } from '@/src/features/catalog/RecipeDetailPanel';
import { colors, radii, spacing, typography } from '@/src/theme';

const PAGE_SIZE = 12;
const categories = ['All', 'Breakfast', 'Lunch', 'Dinner', 'High protein', 'Quick meals', 'Low calorie'];
const prepTimes = [20, 30, 45, 60];
const calorieLimits = [350, 500, 700];
const proteinMinimums = [15, 25, 35];

type Filters = {
  search: string;
  category: string;
  prepTime: number | null;
  calories: number | null;
  protein: number | null;
};

const emptyFilters: Filters = {
  search: '',
  category: '',
  prepTime: null,
  calories: null,
  protein: null,
};

export default function CatalogScreen() {
  const store = useDataStore();
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [items, setItems] = useState<RecipeCatalogItem[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const loadCatalog = useCallback(async (nextFilters: Filters, nextOffset: number) => {
    const activeRequest = ++requestId.current;
    setLoading(true);
    setError(null);
    const query: RecipeCatalogQuery = {
      search: nextFilters.search.trim() || undefined,
      category: nextFilters.category || undefined,
      max_prep_time: nextFilters.prepTime ?? undefined,
      max_calories_per_serving: nextFilters.calories ?? undefined,
      min_protein_g: nextFilters.protein ?? undefined,
      limit: PAGE_SIZE,
      offset: nextOffset,
    };

    try {
      const [response, saved] = await Promise.all([
        getRecipes(query),
        store.listSaved(),
      ]);
      if (activeRequest !== requestId.current) return;
      setItems(response.items);
      setTotal(response.total);
      setSavedIds(saved.map((entry) => entry.recipeId));
      setOffset(nextOffset);
    } catch (cause) {
      if (activeRequest !== requestId.current) return;
      setError(cause instanceof TypeError
        ? "Can't connect to the recipe catalog. Check your connection and try again."
        : cause instanceof Error ? cause.message : 'Recipes could not be loaded.');
    } finally {
      if (activeRequest === requestId.current) setLoading(false);
    }
  }, [store]);

  useFocusEffect(
    useCallback(() => {
      void loadCatalog(filters, offset);
    }, [filters, offset, loadCatalog]),
  );

  const applyFilters = () => {
    setFilters({ ...draft });
    setOffset(0);
  };

  const changePage = (nextOffset: number) => {
    setOffset(nextOffset);
  };

  const toggleSaved = async (recipeId: string) => {
    setSavingId(recipeId);
    setError(null);
    try {
      if (savedIds.includes(recipeId)) {
        await store.unsaveRecipe(recipeId);
        setSavedIds((current) => current.filter((id) => id !== recipeId));
      } else {
        await store.saveRecipe(recipeId);
        setSavedIds((current) => current.includes(recipeId) ? current : [...current, recipeId]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your saved recipes could not be updated.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <ScreenFrame>
      <View style={styles.content}>
        <AppText variant="eyebrow" color="muted">THE RECIPE SHELF</AppText>
        <AppText variant="display" style={styles.title}>Find a new favorite.</AppText>
        <AppText variant="body" color="muted" style={styles.subtitle}>
          Search recipes and narrow the shelf to what suits today.
        </AppText>

        <View style={styles.searchRow}>
          <TextInput
            accessibilityLabel="Search recipes"
            autoCapitalize="none"
            onChangeText={(search) => setDraft((current) => ({ ...current, search }))}
            onSubmitEditing={applyFilters}
            placeholder="Search recipes"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            style={styles.searchInput}
            value={draft.search}
          />
          <ActionButton label="Search" tone="primary" onPress={applyFilters} style={styles.searchButton} />
        </View>

        <FilterRail
          label="Category"
          values={categories}
          selected={draft.category || 'All'}
          onSelect={(value) => setDraft((current) => ({
            ...current,
            category: value === 'All' ? '' : value,
          }))}
        />
        <FilterRail
          label="Maximum prep"
          values={prepTimes.map((value) => `${value} min`)}
          selected={draft.prepTime === null ? 'Any' : `${draft.prepTime} min`}
          includeAny
          onSelect={(value) => setDraft((current) => ({
            ...current,
            prepTime: value === 'Any' ? null : Number.parseInt(value, 10),
          }))}
        />
        <FilterRail
          label="Maximum calories per serving"
          values={calorieLimits.map((value) => `${value} kcal`)}
          selected={draft.calories === null ? 'Any' : `${draft.calories} kcal`}
          includeAny
          onSelect={(value) => setDraft((current) => ({
            ...current,
            calories: value === 'Any' ? null : Number.parseInt(value, 10),
          }))}
        />
        <FilterRail
          label="Minimum protein per serving"
          values={proteinMinimums.map((value) => `${value} g`)}
          selected={draft.protein === null ? 'Any' : `${draft.protein} g`}
          includeAny
          onSelect={(value) => setDraft((current) => ({
            ...current,
            protein: value === 'Any' ? null : Number.parseInt(value, 10),
          }))}
        />

        {error ? (
          <View style={styles.errorCard} accessibilityRole="alert">
            <AppText variant="small" color="warm">{error}</AppText>
            <ActionButton label="Try again" onPress={() => void loadCatalog(filters, offset)} />
          </View>
        ) : null}

        {loading && items.length === 0 ? (
          <View style={styles.stateCard}>
            <AppText variant="body" color="muted">Loading recipes...</AppText>
          </View>
        ) : null}

        {!loading && !error && items.length === 0 ? (
          <View style={styles.stateCard}>
            <AppText variant="sectionTitle">No recipes found</AppText>
            <AppText variant="small" color="muted" style={styles.stateDescription}>
              Try a different search or relax one of the filters.
            </AppText>
          </View>
        ) : null}

        {items.map((recipe) => (
          <RecipeCard
            key={recipe.id}
            recipe={recipe}
            saved={savedIds.includes(recipe.id)}
            saving={savingId === recipe.id}
            disabled={savingId !== null && savingId !== recipe.id}
            onOpen={() => setSelectedId(recipe.id)}
            onToggleSaved={() => void toggleSaved(recipe.id)}
          />
        ))}

        {items.length > 0 ? (
          <View style={styles.pagination}>
            <ActionButton
              label="Previous"
              disabled={offset === 0 || loading}
              onPress={() => changePage(Math.max(0, offset - PAGE_SIZE))}
              style={styles.pageButton}
            />
            <AppText variant="small" color="muted">
              {offset + 1}-{Math.min(offset + items.length, total)} of {total}
            </AppText>
            <ActionButton
              label="Next"
              disabled={loading || offset + PAGE_SIZE >= total}
              onPress={() => changePage(offset + PAGE_SIZE)}
              style={styles.pageButton}
            />
          </View>
        ) : null}
      </View>

      <RecipeDetailPanel
        recipeId={selectedId}
        saved={selectedId !== null && savedIds.includes(selectedId)}
        saving={selectedId !== null && savingId === selectedId}
        onClose={() => setSelectedId(null)}
        onToggleSaved={() => {
          if (selectedId) void toggleSaved(selectedId);
        }}
      />
    </ScreenFrame>
  );
}

type FilterRailProps = {
  label: string;
  values: string[];
  selected: string;
  includeAny?: boolean;
  onSelect: (value: string) => void;
};

function FilterRail({ label, values, selected, includeAny = false, onSelect }: FilterRailProps) {
  const options = includeAny ? ['Any', ...values] : values;
  return (
    <View style={styles.filterGroup}>
      <AppText variant="small" color="muted" style={styles.filterLabel}>{label}</AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {options.map((value) => {
          const active = selected === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onSelect(value)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <AppText variant="small" color={active ? 'white' : 'forest'}>{value}</AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radii.md,
    color: colors.ink,
    backgroundColor: colors.white,
    fontFamily: typography.regular,
    fontSize: 15,
  },
  searchButton: {
    minWidth: 88,
  },
  filterGroup: {
    gap: spacing.xs,
  },
  filterLabel: {
    fontFamily: typography.medium,
  },
  chips: {
    gap: spacing.sm,
    paddingRight: spacing.xl,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.sageEdge,
    backgroundColor: colors.white,
  },
  chipActive: {
    borderColor: colors.forest,
    backgroundColor: colors.forest,
  },
  errorCard: {
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.warmSurface,
    borderRadius: radii.md,
    backgroundColor: colors.white,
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
  pagination: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  pageButton: {
    minWidth: 90,
  },
});
