import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  FadeInDown,
  LinearTransition,
  useReducedMotion,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import {
  ApiError,
  detectIngredients,
  matchRecipes,
  type IngredientDetection,
  type ImageUpload,
  type RecipeMatch,
  type RecipeMatchResponse,
} from '@/src/api/client';
import { ActionButton } from '@/src/components/ActionButton';
import { AppText } from '@/src/components/AppText';
import { IngrediaSymbol } from '@/src/components/IngrediaSymbol';
import { ScreenFrame } from '@/src/components/ScreenFrame';
import { useDataStore } from '@/src/data/store';
import { colors, radii, spacing, typography } from '@/src/theme';

type ScanState = 'empty' | 'scanning' | 'ready' | 'error';
type RecipeState = 'idle' | 'loading' | 'ready' | 'error';

function userFacingError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.name === 'AbortError') {
    return 'The scan took too long. Check your connection and try again.';
  }
  if (error instanceof TypeError) {
    return 'Could not reach Ingredia. Check the Wi-Fi connection and try again.';
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

function noteHapticsFailure(error: unknown): void {
  console.warn('Ingredia haptics are unavailable on this device.', error);
}

function IngredientChip({
  ingredient,
  confidence,
  onRemove,
  onEdit,
  reducedMotion,
}: {
  ingredient: string;
  confidence?: number;
  onRemove: () => void;
  onEdit: () => void;
  reducedMotion: boolean;
}) {
  return (
    <Animated.View
      entering={reducedMotion ? undefined : FadeInDown.springify().damping(18)}
      layout={reducedMotion ? undefined : LinearTransition.springify()}
    >
      <View style={styles.ingredientChip}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Correct ${ingredient}`}
          onPress={onEdit}
          style={styles.ingredientEdit}
        >
          <AppText variant="small" color="forest" style={styles.ingredientName}>
            {ingredient}
          </AppText>
          {confidence !== undefined ? (
            <AppText variant="mono" color="muted" style={styles.confidence}>
              {Math.round(confidence * 100)}%
            </AppText>
          ) : null}
          <AppText variant="small" color="muted" style={styles.editLabel}>
            Edit
          </AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${ingredient} from ingredients`}
          onPress={onRemove}
          style={styles.removeIngredientButton}
        >
          <IngrediaSymbol symbol="close" color={colors.muted} size={13} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

function MatchScore({ score }: { score: number }) {
  const size = 68;
  const strokeWidth = 2.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(1, score));

  return (
    <View
      accessible
      accessibilityLabel={`${Math.round(progress * 100)} percent ingredient match`}
      style={styles.scoreWrap}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.sageEdge}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.forest}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - progress)}
          strokeLinecap="round"
          fill="none"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <AppText variant="mono" color="forest" style={styles.scoreText}>
        {Math.round(progress * 100)}
      </AppText>
    </View>
  );
}

function RecipeResultCard({
  recipe,
  isAdding,
  isAdded,
  reducedMotion,
  onAddMissing,
}: {
  recipe: RecipeMatch;
  isAdding: boolean;
  isAdded: boolean;
  reducedMotion: boolean;
  onAddMissing: (recipe: RecipeMatch) => void;
}) {
  const calories = recipe.nutrition.per_serving.calories_kcal;
  const meta = [
    recipe.prep_time_minutes === null
      ? 'Prep time varies'
      : `${Math.round(recipe.prep_time_minutes)} min`,
    calories === null ? null : `${Math.round(calories)} kcal`,
  ].filter((item): item is string => item !== null);

  return (
    <Animated.View
      entering={reducedMotion ? undefined : FadeInDown.springify().damping(19)}
      layout={reducedMotion ? undefined : LinearTransition.springify()}
      style={styles.recipeCard}
    >
      <View style={styles.recipeTop}>
        <View style={styles.recipeInfo}>
          <AppText variant="sectionTitle" style={styles.recipeName}>
            {recipe.name}
          </AppText>
          <AppText variant="small" color="muted">
            {[recipe.category, ...meta].join('  ·  ')}
          </AppText>
        </View>
        <MatchScore score={recipe.match_score} />
      </View>

      <View style={styles.recipeRule} />
      <AppText variant="eyebrow" color="muted">
        IN YOUR KITCHEN
      </AppText>
      {recipe.matched_ingredients.length > 0 ? (
        <View style={styles.recipeChips}>
          {recipe.matched_ingredients.map((ingredient) => (
            <View key={ingredient} style={styles.matchedChip}>
              <AppText variant="small" color="forest">
                {ingredient}
              </AppText>
            </View>
          ))}
        </View>
      ) : (
        <AppText variant="small" color="muted">
          No ingredients matched yet.
        </AppText>
      )}

      {recipe.missing_ingredients.length > 0 ? (
        <>
          <View style={styles.missingHeading}>
            <AppText variant="eyebrow" color="warm">
              STILL NEEDED
            </AppText>
            <View style={styles.recipeChips}>
              {recipe.missing_ingredients.map((ingredient) => (
                <View key={ingredient} style={styles.missingChip}>
                  <AppText variant="small" color="muted">
                    {ingredient}
                  </AppText>
                </View>
              ))}
            </View>
          </View>
          <ActionButton
            label={isAdded ? 'Added to your list' : 'Add missing ingredients to list'}
            icon="list"
            loading={isAdding}
            disabled={isAdded}
            tone={isAdded ? 'quiet' : 'secondary'}
            onPress={() => onAddMissing(recipe)}
            style={styles.listButton}
          />
        </>
      ) : (
        <View style={styles.readyNote}>
          <IngrediaSymbol symbol="check" size={16} color={colors.forest} />
          <AppText variant="small" color="forest">
            Everything you need is here.
          </AppText>
        </View>
      )}
    </Animated.View>
  );
}

export default function FindScreen() {
  const dataStore = useDataStore();
  const reducedMotion = useReducedMotion();
  const [photo, setPhoto] = useState<ImageUpload | null>(null);
  const [scanState, setScanState] = useState<ScanState>('empty');
  const [detections, setDetections] = useState<IngredientDetection[]>([]);
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [ingredientDraft, setIngredientDraft] = useState('');
  const [editingIngredient, setEditingIngredient] = useState<string | null>(null);
  const [ingredientEditDraft, setIngredientEditDraft] = useState('');
  const [recipeState, setRecipeState] = useState<RecipeState>('idle');
  const [recipeResults, setRecipeResults] = useState<RecipeMatchResponse | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pickerBusy, setPickerBusy] = useState(false);
  const [addingRecipeId, setAddingRecipeId] = useState<string | null>(null);
  const [addedRecipeIds, setAddedRecipeIds] = useState<Set<string>>(() => new Set());

  const isBusy = pickerBusy || scanState === 'scanning' || recipeState === 'loading';

  function setIngredientsAndClearResults(nextIngredients: string[]) {
    setIngredients(nextIngredients);
    setRecipeResults(null);
    setRecipeState('idle');
  }

  async function scanPhoto(nextPhoto: ImageUpload) {
    setPhoto(nextPhoto);
    setScanState('scanning');
    setDetections([]);
    setIngredientsAndClearResults([]);
    setMessage(null);

    try {
      const settings = await dataStore.getSettings();
      const result = await detectIngredients(nextPhoto, settings.confidenceThreshold);
      setDetections(result.detections);
      setIngredients(result.ingredients);
      setScanState('ready');
      try {
        await dataStore.addScan({
          imageUri: nextPhoto.uri,
          ingredients: result.ingredients,
          source: result.provider === 'cloud' ? 'gemini' : 'local',
        });
      } catch (error) {
        setMessage(userFacingError(
          error,
          'The scan worked, but it could not be saved to your scan history.',
        ));
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        .catch(noteHapticsFailure);
    } catch (error) {
      setScanState('error');
      setMessage(userFacingError(
        error,
        'The photo could not be scanned. Try another image or add ingredients by hand.',
      ));
    }
  }

  async function choosePhoto() {
    setPickerBusy(true);
    setMessage(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setMessage('Photo access is off. Allow it in Settings or add ingredients by hand.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.85,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      await scanPhoto({
        uri: asset.uri,
        fileName: asset.fileName,
        file: asset.file,
      });
    } catch (error) {
      setMessage(userFacingError(error, 'The photo library could not be opened.'));
    } finally {
      setPickerBusy(false);
    }
  }

  async function takePhoto() {
    setPickerBusy(true);
    setMessage(null);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setMessage('Camera access is off. Allow it in Settings or choose a photo instead.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.85,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      await scanPhoto({
        uri: asset.uri,
        fileName: asset.fileName,
        file: asset.file,
      });
    } catch (error) {
      setMessage(userFacingError(error, 'The camera could not be opened.'));
    } finally {
      setPickerBusy(false);
    }
  }

  function addManualIngredients() {
    const additions = ingredientDraft
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (additions.length === 0) {
      setMessage('Type an ingredient first.');
      return;
    }
    const existing = new Set(ingredients.map((item) => item.toLocaleLowerCase()));
    const next = [...ingredients];
    for (const addition of additions) {
      const key = addition.toLocaleLowerCase();
      if (!existing.has(key)) {
        next.push(addition);
        existing.add(key);
      }
    }
    setIngredientsAndClearResults(next);
    setIngredientDraft('');
    setMessage(null);
  }

  function saveIngredientCorrection() {
    if (editingIngredient === null) return;
    const corrected = ingredientEditDraft.trim();
    if (!corrected) {
      setMessage('Enter an ingredient name before saving the correction.');
      return;
    }
    if (ingredients.some(
      (item) => item !== editingIngredient
        && item.toLocaleLowerCase() === corrected.toLocaleLowerCase(),
    )) {
      setMessage(`${corrected} is already in the ingredient list.`);
      return;
    }

    setIngredientsAndClearResults(
      ingredients.map((item) => item === editingIngredient ? corrected : item),
    );
    setEditingIngredient(null);
    setIngredientEditDraft('');
    setMessage(null);
  }

  async function findRecipes() {
    if (ingredients.length === 0) return;
    setRecipeState('loading');
    setMessage(null);
    try {
      const settings = await dataStore.getSettings();
      const result = await matchRecipes({
        ingredients,
        servings: settings.servings,
        assume_staples: true,
        min_match: 0.25,
        limit: 8,
      });
      setRecipeResults(result);
      setRecipeState('ready');
    } catch (error) {
      setRecipeState('error');
      setMessage(userFacingError(
        error,
        'Recipes could not be loaded. Check your connection and try again.',
      ));
    }
  }

  async function addMissingIngredients(recipe: RecipeMatch) {
    setAddingRecipeId(recipe.id);
    setMessage(null);
    try {
      const current = await dataStore.listShopping();
      const existing = new Set(
        current.map((item) => item.name.trim().toLocaleLowerCase()),
      );
      const additions = recipe.missing_ingredients.flatMap((rawName) => {
        const name = rawName.trim();
        const key = name.toLocaleLowerCase();
        if (!key || existing.has(key)) return [];
        existing.add(key);
        return [{ name, checked: false }];
      });
      await dataStore.setShopping([...current, ...additions]);
      setAddedRecipeIds((current) => new Set(current).add(recipe.id));
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        .catch(noteHapticsFailure);
    } catch (error) {
      setMessage(userFacingError(error, 'The shopping list could not be updated.'));
    } finally {
      setAddingRecipeId(null);
    }
  }

  async function openSettings() {
    try {
      await Linking.openSettings();
    } catch (error) {
      setMessage(userFacingError(error, 'Open your device settings to change photo permissions.'));
    }
  }

  const detectionConfidence = new Map(
    detections.map((detection) => [detection.ingredient, detection.confidence]),
  );

  return (
    <ScreenFrame scrollable={false} style={styles.screen}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.screenContent}
      >
        <View style={styles.intro}>
          <AppText variant="display" style={styles.title}>
            Dinner, from{'\n'}what’s here.
          </AppText>
          <AppText variant="body" color="muted" style={styles.description}>
            Show us the fridge. We’ll start there.
          </AppText>
        </View>

        <View style={styles.photoSection}>
          <View style={styles.sectionHeading}>
            <AppText variant="sectionTitle">Take a look inside</AppText>
            {scanState === 'ready' && photo ? (
              <Animated.Image
                sharedTransitionTag="find-photo"
                source={{ uri: photo.uri }}
                resizeMode="cover"
                style={styles.photoThumbnail}
                accessibilityLabel="Scanned fridge photo"
              />
            ) : null}
          </View>

          {photo && scanState !== 'ready' ? (
            <Animated.View
              layout={reducedMotion ? undefined : LinearTransition.springify()}
              style={styles.photoFrame}
            >
              <Animated.Image
                sharedTransitionTag="find-photo"
                source={{ uri: photo.uri }}
                resizeMode="cover"
                style={StyleSheet.absoluteFill}
                accessibilityLabel="Selected fridge photo"
              />
              {scanState === 'scanning' ? (
                <View style={styles.scanOverlay}>
                  <ActivityIndicator color={colors.white} />
                  <AppText variant="small" color="white">
                    Looking through the shelves…
                  </AppText>
                </View>
              ) : null}
            </Animated.View>
          ) : scanState === 'empty' ? (
            <View style={styles.photoEmpty}>
              <View style={styles.scanIcon}>
                <IngrediaSymbol symbol="scan" color={colors.forest} size={24} />
              </View>
              <AppText variant="small" color="muted" style={styles.photoPrompt}>
                One quick photo is plenty.
              </AppText>
            </View>
          ) : null}

          <View style={styles.photoActions}>
            <ActionButton
              label="Take a photo"
              icon="scan"
              tone="primary"
              disabled={isBusy}
              onPress={() => void takePhoto()}
              style={styles.photoAction}
            />
            <ActionButton
              label="Choose photo"
              icon="library"
              disabled={isBusy}
              onPress={() => void choosePhoto()}
              style={styles.photoAction}
            />
          </View>
        </View>

        {message ? (
          <View accessibilityRole="alert" style={styles.messageBox}>
            <AppText variant="small" color="warm" style={styles.messageText}>
              {message}
            </AppText>
            {message.includes('Settings') || message.includes('Allow it') ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void openSettings()}
                style={styles.settingsLink}
              >
                <AppText variant="small" color="forest">
                  Open settings
                </AppText>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {scanState === 'error' ? (
          <ActionButton
            label="Try that photo again"
            icon="scan"
            onPress={() => photo && void scanPhoto(photo)}
            style={styles.retryButton}
          />
        ) : null}

        <View style={styles.ingredientsSection}>
          <View style={styles.sectionHeading}>
            <AppText variant="sectionTitle">What did you spot?</AppText>
            {ingredients.length > 0 ? (
              <AppText variant="mono" color="muted">
                {String(ingredients.length).padStart(2, '0')}
              </AppText>
            ) : null}
          </View>
          <AppText variant="small" color="muted" style={styles.sectionDescription}>
            Keep the useful bits. Add what the photo missed.
          </AppText>

          {ingredients.length > 0 ? (
            <View style={styles.ingredientList}>
              {ingredients.map((ingredient) => editingIngredient === ingredient ? (
                <Animated.View
                  key={ingredient.toLocaleLowerCase()}
                  layout={reducedMotion ? undefined : LinearTransition.springify()}
                  style={styles.ingredientEditForm}
                >
                  <TextInput
                    accessibilityLabel={`Correct ${ingredient}`}
                    autoFocus
                    value={ingredientEditDraft}
                    onChangeText={setIngredientEditDraft}
                    onSubmitEditing={saveIngredientCorrection}
                    returnKeyType="done"
                    selectTextOnFocus
                    style={styles.ingredientInput}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Save ingredient correction"
                    onPress={saveIngredientCorrection}
                    style={styles.editAction}
                  >
                    <AppText variant="small" color="forest">Save</AppText>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Cancel ingredient correction"
                    onPress={() => {
                      setEditingIngredient(null);
                      setIngredientEditDraft('');
                    }}
                    style={styles.editAction}
                  >
                    <AppText variant="small" color="muted">Cancel</AppText>
                  </Pressable>
                </Animated.View>
              ) : (
                <IngredientChip
                  key={ingredient.toLocaleLowerCase()}
                  ingredient={ingredient}
                  confidence={detectionConfidence.get(ingredient)}
                  reducedMotion={reducedMotion}
                  onEdit={() => {
                    setEditingIngredient(ingredient);
                    setIngredientEditDraft(ingredient);
                    setMessage(null);
                  }}
                  onRemove={() => {
                    setIngredientsAndClearResults(
                      ingredients.filter((item) => item !== ingredient),
                    );
                  }}
                />
              ))}
            </View>
          ) : (
            <View style={styles.emptyIngredients}>
              <AppText variant="small" color="muted">
                {scanState === 'ready'
                  ? 'Nothing clearly readable. Add a few items by hand.'
                  : 'Your ingredients will land here after a scan.'}
              </AppText>
            </View>
          )}

          <View style={styles.manualEntry}>
            <TextInput
              accessibilityLabel="Add ingredients by hand"
              value={ingredientDraft}
              onChangeText={setIngredientDraft}
              onSubmitEditing={addManualIngredients}
              returnKeyType="done"
              placeholder="Add an ingredient"
              placeholderTextColor={colors.muted}
              selectionColor={colors.forest}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.ingredientInput}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add typed ingredients"
              onPress={addManualIngredients}
              style={styles.addIngredientButton}
            >
              <IngrediaSymbol symbol="add" color={colors.forest} size={19} />
            </Pressable>
          </View>

          <ActionButton
            label="Find recipes"
            icon="catalog"
            tone="primary"
            loading={recipeState === 'loading'}
            disabled={ingredients.length === 0 || scanState === 'scanning'}
            onPress={() => void findRecipes()}
            style={styles.findButton}
          />
        </View>

        {recipeState === 'loading' ? (
          <View style={styles.loadingRecipes}>
            <ActivityIndicator color={colors.forest} />
            <AppText variant="small" color="muted">
              Finding a way to make it work…
            </AppText>
          </View>
        ) : null}

        {recipeState === 'ready' && recipeResults ? (
          <View style={styles.resultsSection}>
            <View style={styles.resultsHeading}>
              <View>
                <AppText variant="sectionTitle">A few good options</AppText>
                <AppText variant="small" color="muted">
                  Ranked by what you have.
                </AppText>
              </View>
              <AppText variant="mono" color="forest">
                {String(recipeResults.total).padStart(2, '0')}
              </AppText>
            </View>

            {recipeResults.items.length > 0 ? (
              <View style={styles.recipeList}>
                {recipeResults.items.map((recipe) => (
                  <RecipeResultCard
                    key={recipe.id}
                    recipe={recipe}
                    isAdding={addingRecipeId === recipe.id}
                    isAdded={addedRecipeIds.has(recipe.id)}
                    reducedMotion={reducedMotion}
                    onAddMissing={(item) => void addMissingIngredients(item)}
                  />
                ))}
              </View>
            ) : (
              <View style={styles.noRecipes}>
                <AppText variant="sectionTitle">Not quite yet.</AppText>
                <AppText variant="small" color="muted">
                  Add another ingredient or try a different photo.
                </AppText>
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  screenContent: {
    paddingBottom: spacing.xxxl,
  },
  intro: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
  },
  title: {
    fontSize: 36,
    lineHeight: 40,
    maxWidth: 340,
  },
  description: {
    marginTop: spacing.sm,
  },
  photoSection: {
    gap: spacing.md,
  },
  sectionHeading: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  photoThumbnail: {
    width: 48,
    height: 48,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  photoFrame: {
    width: '100%',
    aspectRatio: 1.48,
    overflow: 'hidden',
    borderRadius: radii.lg,
    backgroundColor: colors.linen,
  },
  scanOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(23, 47, 33, 0.68)',
  },
  photoEmpty: {
    minHeight: 144,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.sageEdge,
    borderRadius: radii.lg,
    backgroundColor: colors.sageLight,
  },
  scanIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.white,
  },
  photoPrompt: {
    flex: 1,
  },
  photoActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  photoAction: {
    flex: 1,
  },
  messageBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.warmSurface,
  },
  messageText: {
    lineHeight: 20,
  },
  settingsLink: {
    minHeight: 44,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  retryButton: {
    marginTop: spacing.md,
  },
  ingredientsSection: {
    marginTop: spacing.xxl,
  },
  sectionDescription: {
    marginTop: -spacing.xs,
    marginBottom: spacing.md,
  },
  ingredientList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  ingredientChip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.sageEdge,
    backgroundColor: colors.sage,
  },
  ingredientEdit: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing.sm,
  },
  ingredientName: {
    flex: 1,
    fontFamily: typography.medium,
  },
  confidence: {
    fontSize: 10,
  },
  editLabel: {
    fontSize: 11,
  },
  removeIngredientButton: {
    width: 30,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ingredientEditForm: {
    width: '100%',
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.sageEdge,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
  },
  editAction: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  emptyIngredients: {
    minHeight: 62,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.hairline,
  },
  manualEntry: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radii.md,
    backgroundColor: colors.white,
  },
  ingredientInput: {
    flex: 1,
    minHeight: 48,
    paddingVertical: spacing.sm,
    color: colors.ink,
    fontFamily: typography.regular,
    fontSize: 15,
  },
  addIngredientButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    backgroundColor: colors.sageLight,
  },
  findButton: {
    marginTop: spacing.md,
  },
  loadingRecipes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  resultsSection: {
    marginTop: spacing.xxl,
  },
  resultsHeading: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  recipeList: {
    gap: spacing.md,
  },
  recipeCard: {
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radii.lg,
    backgroundColor: colors.white,
  },
  recipeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  recipeInfo: {
    flex: 1,
    gap: spacing.xs,
  },
  recipeName: {
    lineHeight: 24,
  },
  scoreWrap: {
    width: 68,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreText: {
    position: 'absolute',
    fontSize: 19,
    fontFamily: typography.monoMedium,
    letterSpacing: -0.8,
  },
  recipeRule: {
    height: 1,
    marginVertical: spacing.md,
    backgroundColor: colors.hairline,
  },
  recipeChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  matchedChip: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.sageLight,
  },
  missingHeading: {
    marginTop: spacing.lg,
  },
  missingChip: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radii.sm,
    backgroundColor: colors.bone,
  },
  listButton: {
    marginTop: spacing.md,
  },
  readyNote: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  noRecipes: {
    minHeight: 120,
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radii.lg,
  },
});
