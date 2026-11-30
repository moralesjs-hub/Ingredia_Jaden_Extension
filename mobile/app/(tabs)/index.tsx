import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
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
import Svg, { Circle, Path } from 'react-native-svg';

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
import {
  getBroadIngredientSuggestions,
  isPlausibleFoodIngredient,
} from '@/src/data/ingredientSpecificity';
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
        {Math.round(progress * 100)}%
      </AppText>
    </View>
  );
}

function HeartIcon({ saved, size = 20 }: { saved: boolean; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
        fill={saved ? colors.forest : 'none'}
        stroke={saved ? colors.forest : colors.muted}
        strokeWidth={2}
      />
    </Svg>
  );
}

function RecipeResultCard({
  recipe,
  isAdding,
  isAdded,
  isSaved,
  reducedMotion,
  onPress,
  onToggleSave,
  onAddMissing,
}: {
  recipe: RecipeMatch;
  isAdding: boolean;
  isAdded: boolean;
  isSaved: boolean;
  reducedMotion: boolean;
  onPress: () => void;
  onToggleSave: () => void;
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
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Open ${recipe.name} details`}>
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
          <View style={styles.cardFooterRow}>
            <View style={styles.cardFooterLeft}>
              <ActionButton
                label={isAdded ? 'Added to your list' : 'Add missing ingredients to list'}
                icon="list"
                loading={isAdding}
                disabled={isAdded}
                tone={isAdded ? 'quiet' : 'secondary'}
                onPress={() => onAddMissing(recipe)}
                style={styles.listButton}
              />
            </View>
            <Pressable
              onPress={onToggleSave}
              accessibilityRole="button"
              accessibilityLabel={isSaved ? `Unsave ${recipe.name}` : `Save ${recipe.name}`}
              style={styles.heartButton}
            >
              <HeartIcon saved={isSaved} size={22} />
            </Pressable>
          </View>
        </>
      ) : (
        <View style={styles.cardFooterRow}>
          <View style={styles.cardFooterLeft}>
            <View style={styles.readyNote}>
              <IngrediaSymbol symbol="check" size={16} color={colors.forest} />
              <AppText variant="small" color="forest">
                Everything you need is here.
              </AppText>
            </View>
          </View>
          <Pressable
            onPress={onToggleSave}
            accessibilityRole="button"
            accessibilityLabel={isSaved ? `Unsave ${recipe.name}` : `Save ${recipe.name}`}
            style={styles.heartButton}
          >
            <HeartIcon saved={isSaved} size={22} />
          </Pressable>
        </View>
      )}
      </Pressable>
    </Animated.View>
  );
}

export default function FindScreen() {
  const dataStore = useDataStore();
  const reducedMotion = useReducedMotion();
  const [photo, setPhoto] = useState<ImageUpload | null>(null);
  const [scanState, setScanState] = useState<ScanState>('empty');
  const [detections, setDetections] = useState<IngredientDetection[]>([]);
  const [showDetectionsModal, setShowDetectionsModal] = useState(false);
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [ingredientDraft, setIngredientDraft] = useState('');
  const [broadSuggestions, setBroadSuggestions] = useState<{ term: string; options: string[] } | null>(null);
  const [editingIngredient, setEditingIngredient] = useState<string | null>(null);
  const [ingredientEditDraft, setIngredientEditDraft] = useState('');
  const [recipeState, setRecipeState] = useState<RecipeState>('idle');
  const [recipeSearch, setRecipeSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [recipePage, setRecipePage] = useState(1);
  const [selectedRecipe, setSelectedRecipe] = useState<RecipeMatch | null>(null);
  const [savedRecipeIds, setSavedRecipeIds] = useState<Set<string>>(new Set());

  useFocusEffect(
    useCallback(() => {
      let active = true;
      dataStore.listSaved().then((saved) => {
        if (active) {
          setSavedRecipeIds(new Set(saved.map((item) => item.recipeId)));
        }
      }).catch(() => {});
      return () => {
        active = false;
      };
    }, [dataStore]),
  );

  async function toggleSaveRecipe(recipe: RecipeMatch) {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const currentlySaved = savedRecipeIds.has(recipe.id);
    setSavedRecipeIds((prev) => {
      const next = new Set(prev);
      if (currentlySaved) next.delete(recipe.id);
      else next.add(recipe.id);
      return next;
    });
    try {
      if (currentlySaved) {
        await dataStore.unsaveRecipe(recipe.id);
      } else {
        await dataStore.saveRecipe(recipe.id);
      }
    } catch {
      // Revert on failure
      setSavedRecipeIds((prev) => {
        const next = new Set(prev);
        if (currentlySaved) next.add(recipe.id);
        else next.delete(recipe.id);
        return next;
      });
    }
  }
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
    for (const addition of additions) {
      if (!isPlausibleFoodIngredient(addition)) {
        setBroadSuggestions(null);
        setMessage(`"${addition}" doesn't look like a food ingredient.`);
        return;
      }
      const suggestions = getBroadIngredientSuggestions(addition);
      if (suggestions) {
        setBroadSuggestions({ term: addition, options: suggestions });
        setMessage(`"${addition}" is too broad. Pick a specific type below.`);
        return;
      }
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
    setBroadSuggestions(null);
    setMessage(null);
  }

  function saveIngredientCorrection() {
    if (editingIngredient === null) return;
    const corrected = ingredientEditDraft.trim();
    if (!corrected) {
      setMessage('Enter an ingredient name before saving the correction.');
      return;
    }
    if (!isPlausibleFoodIngredient(corrected)) {
      setBroadSuggestions(null);
      setMessage(`"${corrected}" doesn't look like a food ingredient.`);
      return;
    }
    const suggestions = getBroadIngredientSuggestions(corrected);
    if (suggestions) {
      setBroadSuggestions({ term: corrected, options: suggestions });
      setMessage(`"${corrected}" is too broad. Pick a specific type below.`);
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
        min_match: 0.0,
        limit: 50,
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
              <Pressable
                onPress={() => setShowDetectionsModal(true)}
                accessibilityRole="button"
                accessibilityLabel="View detected items on photo"
              >
                <Animated.Image
                  sharedTransitionTag="find-photo"
                  source={{ uri: photo.uri }}
                  resizeMode="cover"
                  style={styles.photoThumbnail}
                  accessibilityLabel="Scanned fridge photo"
                />
              </Pressable>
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
            <ScrollView
              nestedScrollEnabled
              style={styles.ingredientScroll}
              contentContainerStyle={styles.ingredientList}
            >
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
            </ScrollView>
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

          {broadSuggestions ? (
            <View style={styles.broadBox}>
              <AppText variant="small" color="forest">
                Too broad (“{broadSuggestions.term}”) — pick a specific type:
              </AppText>
              <View style={styles.recipeChips}>
                {broadSuggestions.options.map((option) => (
                  <Pressable
                    key={option}
                    onPress={() => {
                      const existing = new Set(ingredients.map((i) => i.toLocaleLowerCase()));
                      if (!existing.has(option.toLocaleLowerCase())) {
                        setIngredientsAndClearResults([...ingredients, option]);
                      }
                      setIngredientDraft('');
                      setBroadSuggestions(null);
                      setMessage(null);
                    }}
                    style={styles.haveChip}
                  >
                    <AppText variant="small" color="forest">+ {option}</AppText>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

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

            {recipeResults.items.length > 0 ? (() => {
              const priorityTabs = [
                'All',
                'Low Calorie',
                'High Protein',
                'Breakfast',
                'Dinner',
                'American',
                'Italian',
                'Asian',
              ];
              const extraCats = Array.from(
                new Set(recipeResults.items.map((r) => r.category).filter(Boolean)),
              )
                .filter(
                  (c) =>
                    !priorityTabs.some(
                      (p) => p.toLowerCase() === c.toLowerCase(),
                    ),
                )
                .sort();
              const categories = [...priorityTabs, ...extraCats];
              const query = recipeSearch.trim().toLowerCase();
              const filtered = recipeResults.items.filter((recipe) => {
                const cal = recipe.nutrition.per_serving.calories_kcal;
                const prot = recipe.nutrition.per_serving.protein_g;
                if (selectedCategory === 'Quick Meals') {
                  if (recipe.prep_time_minutes === null || recipe.prep_time_minutes > 20) {
                    return false;
                  }
                } else if (selectedCategory === 'High Protein') {
                  if (prot === null || prot < 25) return false;
                } else if (selectedCategory === 'Low Calorie') {
                  if (cal === null || cal > 400) return false;
                } else if (selectedCategory === 'High Calorie') {
                  if (cal === null || cal < 600) return false;
                } else if (selectedCategory !== 'All') {
                  if (recipe.category.toLowerCase() !== selectedCategory.toLowerCase()) {
                    return false;
                  }
                }
                if (query) {
                  const inName = recipe.name.toLowerCase().includes(query);
                  const inIng = recipe.ingredients.some((i) =>
                    i.toLowerCase().includes(query),
                  );
                  return inName || inIng;
                }
                return true;
              }).sort((a, b) => {
                const scoreDiff = b.match_score - a.match_score;
                if (Math.abs(scoreDiff) > 0.001) return scoreDiff;
                if (selectedCategory === 'Low Calorie') {
                  return (
                    (a.nutrition.per_serving.calories_kcal ?? 9999) -
                    (b.nutrition.per_serving.calories_kcal ?? 9999)
                  );
                }
                if (selectedCategory === 'High Protein') {
                  return (
                    (b.nutrition.per_serving.protein_g ?? 0) -
                    (a.nutrition.per_serving.protein_g ?? 0)
                  );
                }
                return 0;
              });

              const totalPages = Math.max(1, Math.ceil(filtered.length / 10));
              const safePage = Math.min(recipePage, totalPages);
              const paged = filtered.slice((safePage - 1) * 10, safePage * 10);

              return (
                <>
                  <TextInput
                    value={recipeSearch}
                    onChangeText={(text) => {
                      setRecipeSearch(text);
                      setRecipePage(1);
                    }}
                    placeholder="Search matched recipes or ingredients..."
                    placeholderTextColor={colors.muted}
                    style={styles.recipeSearchInput}
                    accessibilityLabel="Search matched recipes"
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.categoryRow}
                  >
                    {categories.map((cat) => {
                      const active = selectedCategory === cat;
                      return (
                        <Pressable
                          key={cat}
                          onPress={() => {
                            setSelectedCategory(cat);
                            setRecipePage(1);
                          }}
                          style={[
                            styles.categoryPill,
                            active && styles.categoryPillActive,
                          ]}
                        >
                          <AppText
                            variant="small"
                            color={active ? 'white' : 'forest'}
                          >
                            {cat}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  <View style={styles.recipeList}>
                    {paged.map((recipe) => (
                      <RecipeResultCard
                        key={recipe.id}
                        recipe={recipe}
                        isAdding={addingRecipeId === recipe.id}
                        isAdded={addedRecipeIds.has(recipe.id)}
                        isSaved={savedRecipeIds.has(recipe.id)}
                        reducedMotion={reducedMotion}
                        onPress={() => setSelectedRecipe(recipe)}
                        onToggleSave={() => void toggleSaveRecipe(recipe)}
                        onAddMissing={(item) => void addMissingIngredients(item)}
                      />
                    ))}
                  </View>
                  {totalPages > 1 ? (
                    <View style={styles.paginationRow}>
                      <Pressable
                        onPress={() => setRecipePage(Math.max(1, safePage - 1))}
                        disabled={safePage <= 1}
                        style={[
                          styles.pageButton,
                          safePage <= 1 && styles.pageButtonDisabled,
                        ]}
                      >
                        <AppText variant="small" color={safePage <= 1 ? 'muted' : 'forest'}>
                          Prev
                        </AppText>
                      </Pressable>
                      <View style={styles.pageNumbers}>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                          <Pressable
                            key={p}
                            onPress={() => setRecipePage(p)}
                            style={[
                              styles.pageNumberPill,
                              p === safePage && styles.pageNumberPillActive,
                            ]}
                          >
                            <AppText
                              variant="mono"
                              color={p === safePage ? 'white' : 'forest'}
                            >
                              {p}
                            </AppText>
                          </Pressable>
                        ))}
                      </View>
                      <Pressable
                        onPress={() => setRecipePage(Math.min(totalPages, safePage + 1))}
                        disabled={safePage >= totalPages}
                        style={[
                          styles.pageButton,
                          safePage >= totalPages && styles.pageButtonDisabled,
                        ]}
                      >
                        <AppText
                          variant="small"
                          color={safePage >= totalPages ? 'muted' : 'forest'}
                        >
                          Next
                        </AppText>
                      </Pressable>
                    </View>
                  ) : null}
                </>
              );
            })() : (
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

      <Modal
        visible={showDetectionsModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDetectionsModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <AppText variant="sectionTitle">Detected Items</AppText>
              <Pressable
                onPress={() => setShowDetectionsModal(false)}
                accessibilityRole="button"
                accessibilityLabel="Close detection preview"
                style={styles.modalCloseButton}
              >
                <IngrediaSymbol symbol="close" color={colors.forest} size={18} />
              </Pressable>
            </View>
            {photo ? (
              <View style={styles.modalImageWrap}>
                <Image
                  source={{ uri: photo.uri }}
                  resizeMode="stretch"
                  style={styles.modalImage}
                />
                {(() => {
                  const toPct = (v: number) => (v > 1 ? v / 10 : v * 100);
                  const placedLabels: Array<{ x: number; y: number; w: number; h: number }> = [];
                  const rawBoxes = detections
                    .filter((item) => item.box !== null)
                    .map((item) => {
                      const box = item.box!;
                      const top = toPct(box.ymin);
                      const left = toPct(box.xmin);
                      const height = Math.max(4, toPct(box.ymax) - top);
                      const width = Math.max(4, toPct(box.xmax) - left);
                      return { item, top, left, height, width };
                    });

                  const items = rawBoxes.map(({ item, top, left, height, width }) => {
                    const labelText = `${item.ingredient} ${Math.round(item.confidence * 100)}%`;
                    const estW = Math.min(30, labelText.length * 1.2 + 2.5);
                    const estH = 2.6;
                    const labelX = Math.max(0.5, Math.min(left, 99 - estW));
                    const belowY = top + height + 0.4;
                    const aboveY = top - estH - 0.4;
                    const rightX = left + width + 0.6;
                    const leftX = left - estW - 0.6;
                    const candidates: Array<{ x: number; y: number }> = [
                      { x: labelX, y: belowY },
                      { x: labelX, y: aboveY },
                      { x: rightX, y: top },
                      { x: leftX, y: top },
                      { x: rightX, y: top + height - estH },
                      { x: leftX, y: top + height - estH },
                    ];
                    for (let step = 1; step <= 2; step++) {
                      const delta = step * (estH + 0.4);
                      candidates.push({ x: labelX, y: belowY + delta });
                      candidates.push({ x: labelX, y: aboveY - delta });
                    }

                    const hits = (
                      cx: number,
                      cy: number,
                      rects: Array<{ x: number; y: number; w: number; h: number }>,
                    ) =>
                      rects.some(
                        (p) =>
                          cx < p.x + p.w &&
                          cx + estW > p.x &&
                          cy < p.y + p.h &&
                          cy + estH > p.y,
                      );

                    const boxRects = rawBoxes.map((b) => ({
                      x: b.left,
                      y: b.top,
                      w: b.width,
                      h: b.height,
                    }));

                    let finalX = labelX;
                    let labelY = Math.max(0.5, Math.min(95, belowY));
                    let found = false;
                    for (const cand of candidates) {
                      if (cand.y < 0.5 || cand.y > 95 || cand.x < 0.5 || cand.x + estW > 99) continue;
                      if (!hits(cand.x, cand.y, placedLabels) && !hits(cand.x, cand.y, boxRects)) {
                        finalX = cand.x;
                        labelY = cand.y;
                        found = true;
                        break;
                      }
                    }
                    if (!found) {
                      for (const cand of candidates) {
                        if (cand.y < 0.5 || cand.y > 95 || cand.x < 0.5 || cand.x + estW > 99) continue;
                        if (!hits(cand.x, cand.y, placedLabels)) {
                          finalX = cand.x;
                          labelY = cand.y;
                          break;
                        }
                      }
                    }
                    placedLabels.push({ x: finalX, y: labelY, w: estW, h: estH });
                    return { item, top, left, height, width, labelText, labelX: finalX, labelY };
                  });

                  return (
                    <>
                      {items.map(({ item, top, left, height, width }, idx) => {
                        const isLowConfidence = item.confidence < 0.9;
                        return (
                          <View
                            key={`box-${item.ingredient}-${idx}`}
                            style={[
                              styles.detectionBox,
                              isLowConfidence && styles.detectionBoxLow,
                              {
                                top: `${top}%`,
                                left: `${left}%`,
                                height: `${height}%`,
                                width: `${width}%`,
                              },
                            ]}
                          />
                        );
                      })}
                      {items.map(({ item, labelText, labelX, labelY }, idx) => (
                        <View
                          key={`lbl-${item.ingredient}-${idx}`}
                          pointerEvents="none"
                          style={[
                            styles.detectionLabel,
                            {
                              top: `${labelY}%`,
                              left: `${labelX}%`,
                            },
                          ]}
                        >
                          <View style={styles.detectionLabelPill}>
                            <AppText
                              variant="mono"
                              color="white"
                              numberOfLines={1}
                              style={styles.detectionLabelText}
                            >
                              {labelText}
                            </AppText>
                          </View>
                        </View>
                      ))}
                    </>
                  );
                })()}
              </View>
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal
        visible={selectedRecipe !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedRecipe(null)}
      >
        <View style={styles.sheetBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setSelectedRecipe(null)}
          />
          {selectedRecipe ? (
            <View style={styles.sheetContainer}>
              <View style={styles.sheetHandle} />
              <View style={styles.sheetHeader}>
                <View style={styles.sheetTitleWrap}>
                  <AppText variant="eyebrow" color="forest">
                    {selectedRecipe.category || 'RECIPE'} ·{' '}
                    {selectedRecipe.prep_time_minutes !== null
                      ? `${Math.round(selectedRecipe.prep_time_minutes)} MIN`
                      : 'PREP VARIES'}
                  </AppText>
                  <AppText variant="sectionTitle" style={styles.sheetTitle}>
                    {selectedRecipe.name}
                  </AppText>
                </View>
                <Pressable
                  onPress={() => void toggleSaveRecipe(selectedRecipe)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    savedRecipeIds.has(selectedRecipe.id)
                      ? `Unsave ${selectedRecipe.name}`
                      : `Save ${selectedRecipe.name}`
                  }
                  style={styles.modalCloseButton}
                >
                  <HeartIcon saved={savedRecipeIds.has(selectedRecipe.id)} size={22} />
                </Pressable>
                <Pressable
                  onPress={() => setSelectedRecipe(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Close recipe details"
                  style={styles.modalCloseButton}
                >
                  <IngrediaSymbol symbol="close" color={colors.forest} size={18} />
                </Pressable>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.sheetScroll}
              >
                {/* Sleek Macros Visual */}
                <View style={styles.macroCard}>
                  <View style={styles.macroHeader}>
                    <AppText variant="small" color="forest" style={styles.macroTitle}>
                      Nutrition per serving
                    </AppText>
                    <AppText variant="mono" color="forest">
                      {Math.round(selectedRecipe.match_score * 100)}% match
                    </AppText>
                  </View>
                  {(() => {
                    const p = selectedRecipe.nutrition.per_serving.protein_g ?? 0;
                    const c = selectedRecipe.nutrition.per_serving.carbs_g ?? 0;
                    const f = selectedRecipe.nutrition.per_serving.fat_g ?? 0;
                    const kcal = selectedRecipe.nutrition.per_serving.calories_kcal;
                    const totalMacros = Math.max(1, p + c + f);
                    return (
                      <>
                        <View style={styles.macroBarTrack}>
                          <View
                            style={[
                              styles.macroBarSegment,
                              { width: `${(p / totalMacros) * 100}%`, backgroundColor: '#16A34A' },
                            ]}
                          />
                          <View
                            style={[
                              styles.macroBarSegment,
                              { width: `${(c / totalMacros) * 100}%`, backgroundColor: '#EAB308' },
                            ]}
                          />
                          <View
                            style={[
                              styles.macroBarSegment,
                              { width: `${(f / totalMacros) * 100}%`, backgroundColor: '#F97316' },
                            ]}
                          />
                        </View>
                        <View style={styles.macroGrid}>
                          <View style={styles.macroStat}>
                            <AppText variant="mono" color="ink" style={styles.macroValue}>
                              {kcal !== null ? Math.round(kcal) : '—'}
                            </AppText>
                            <AppText variant="small" color="muted">kcal</AppText>
                          </View>
                          <View style={styles.macroStat}>
                            <AppText variant="mono" style={[styles.macroValue, { color: '#16A34A' }]}>
                              {Math.round(p)}g
                            </AppText>
                            <AppText variant="small" color="muted">Protein</AppText>
                          </View>
                          <View style={styles.macroStat}>
                            <AppText variant="mono" style={[styles.macroValue, { color: '#CA8A04' }]}>
                              {Math.round(c)}g
                            </AppText>
                            <AppText variant="small" color="muted">Carbs</AppText>
                          </View>
                          <View style={styles.macroStat}>
                            <AppText variant="mono" style={[styles.macroValue, { color: '#EA580C' }]}>
                              {Math.round(f)}g
                            </AppText>
                            <AppText variant="small" color="muted">Fat</AppText>
                          </View>
                        </View>
                      </>
                    );
                  })()}
                </View>

                {/* Ingredients I have vs What I need */}
                <View style={styles.sheetSection}>
                  <AppText variant="small" color="forest" style={styles.sheetSectionTitle}>
                    What you have ({selectedRecipe.matched_ingredients.length})
                  </AppText>
                  <View style={styles.recipeChips}>
                    {selectedRecipe.matched_ingredients.map((item) => (
                      <View key={`have-${item}`} style={styles.haveChip}>
                        <IngrediaSymbol symbol="check" size={12} color={colors.forest} />
                        <AppText variant="small" color="forest">{item}</AppText>
                      </View>
                    ))}
                  </View>
                </View>

                {selectedRecipe.missing_ingredients.length > 0 ? (
                  <View style={styles.sheetSection}>
                    <AppText variant="small" color="muted" style={styles.sheetSectionTitle}>
                      What you need ({selectedRecipe.missing_ingredients.length})
                    </AppText>
                    <View style={styles.recipeChips}>
                      {selectedRecipe.missing_ingredients.map((item) => (
                        <View key={`need-${item}`} style={styles.needChip}>
                          <AppText variant="small" color="ink">{item}</AppText>
                        </View>
                      ))}
                    </View>
                    <Pressable
                      onPress={() => void addMissingIngredients(selectedRecipe)}
                      disabled={addingRecipeId === selectedRecipe.id}
                      style={styles.addMissingButton}
                    >
                      <AppText variant="small" color="white">
                        {addedRecipeIds.has(selectedRecipe.id)
                          ? 'Added to shopping list'
                          : 'Add missing to shopping list'}
                      </AppText>
                    </Pressable>
                  </View>
                ) : null}

                {/* Instructions */}
                <View style={styles.sheetSection}>
                  <AppText variant="small" color="forest" style={styles.sheetSectionTitle}>
                    Instructions
                  </AppText>
                  <View style={styles.instructionsList}>
                    {selectedRecipe.instructions.map((step, idx) => (
                      <View key={`step-${idx}`} style={styles.instructionRow}>
                        <View style={styles.stepBadge}>
                          <AppText variant="mono" color="white" style={styles.stepBadgeText}>
                            {idx + 1}
                          </AppText>
                        </View>
                        <AppText variant="body" color="ink" style={styles.instructionText}>
                          {step}
                        </AppText>
                      </View>
                    ))}
                  </View>
                </View>
              </ScrollView>
            </View>
          ) : null}
        </View>
      </Modal>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardFooterLeft: {
    flex: 1,
  },
  heartButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    maxHeight: '88%',
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.hairline,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  sheetTitleWrap: {
    flex: 1,
    gap: 4,
  },
  sheetTitle: {
    fontSize: 22,
    lineHeight: 26,
  },
  sheetScroll: {
    gap: spacing.lg,
    paddingBottom: spacing.xl,
  },
  macroCard: {
    backgroundColor: colors.sage,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.sageEdge,
    padding: spacing.md,
    gap: spacing.sm,
  },
  macroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  macroTitle: {
    fontFamily: typography.medium,
  },
  macroBarTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.hairline,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  macroBarSegment: {
    height: '100%',
  },
  macroGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
  },
  macroStat: {
    alignItems: 'center',
    gap: 2,
  },
  macroValue: {
    fontSize: 16,
    fontFamily: typography.monoMedium,
  },
  sheetSection: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.sageLight,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  sheetSectionTitle: {
    fontFamily: typography.medium,
  },
  haveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.sage,
    borderWidth: 1,
    borderColor: colors.sageEdge,
  },
  needChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  addMissingButton: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.forest,
  },
  instructionsList: {
    gap: spacing.md,
  },
  instructionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepBadgeText: {
    fontSize: 11,
  },
  instructionText: {
    flex: 1,
    lineHeight: 22,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalCloseButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalImageWrap: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.sage,
  },
  modalImage: {
    width: '100%',
    height: '100%',
  },
  detectionBox: {
    position: 'absolute',
    borderWidth: 2.5,
    borderColor: '#22C55E',
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    borderRadius: 4,
  },
  detectionBoxLow: {
    borderColor: '#EAB308',
    backgroundColor: 'rgba(234, 179, 8, 0.14)',
  },
  detectionLabel: {
    position: 'absolute',
    width: 220,
  },
  detectionLabelPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(17, 24, 39, 0.92)',
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 3,
  },
  detectionLabelText: {
    fontSize: 8,
    fontWeight: '700',
    lineHeight: 10,
  },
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
  ingredientScroll: {
    maxHeight: 150,
  },
  ingredientList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  ingredientChip: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.sageEdge,
    backgroundColor: colors.sage,
  },
  ingredientEdit: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: 4,
  },
  ingredientName: {
    flexShrink: 1,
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
    marginTop: spacing.xl,
    marginBottom: spacing.xl,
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
  broadBox: {
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.sage,
    borderWidth: 1,
    borderColor: colors.sageEdge,
  },
  recipeList: {
    gap: spacing.md,
  },
  recipeSearchInput: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    color: colors.ink,
    fontFamily: typography.regular,
    fontSize: 14,
  },
  categoryRow: {
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  categoryPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.sageEdge,
    backgroundColor: colors.sage,
  },
  categoryPillActive: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  pageButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.sageEdge,
    backgroundColor: colors.sage,
  },
  pageButtonDisabled: {
    opacity: 0.45,
  },
  pageNumbers: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  pageNumberPill: {
    minWidth: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.sageEdge,
    backgroundColor: colors.white,
  },
  pageNumberPillActive: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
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
    fontSize: 15,
    lineHeight: 19,
    fontFamily: typography.monoMedium,
    letterSpacing: -0.4,
    textAlign: 'center',
    includeFontPadding: false,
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
