import { File as LocalFile } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { apiRequest } from './request';

export { ApiError } from './request';

export interface BoundingBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface IngredientDetection {
  ingredient: string;
  confidence: number;
  source: string;
  category: string;
  box: BoundingBox | null;
}

export interface DetectionResponse {
  provider: 'cloud' | 'local';
  ingredients: string[];
  detections: IngredientDetection[];
}

export interface NutritionValues {
  calories_kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
}

export interface RecipeNutrition {
  per_serving: NutritionValues;
  total: NutritionValues;
}

export interface RecipeCatalogItem {
  id: string;
  name: string;
  category: string;
  ingredients: string[];
  prep_time_minutes: number | null;
  nutrition_per_serving: NutritionValues;
}

export interface RecipeDetail extends RecipeCatalogItem {
  instructions: string[];
}

export interface RecipeMatch extends RecipeDetail {
  match_score: number;
  matched_ingredients: string[];
  missing_ingredients: string[];
  substitutions_used: Array<{
    required: string;
    substitute: string;
  }>;
  servings: number;
  nutrition: RecipeNutrition;
}

export interface RecipeMatchRequest {
  ingredients: string[];
  servings?: number;
  assume_staples?: boolean;
  min_match?: number;
  limit?: number;
}

export interface RecipeMatchResponse {
  items: RecipeMatch[];
  total: number;
  ingredients: string[];
  servings: number;
}

export interface RecipeCatalogQuery {
  search?: string;
  category?: string;
  max_prep_time?: number;
  min_protein_g?: number;
  max_calories_per_serving?: number;
  limit?: number;
  offset?: number;
}

export interface RecipeCatalogResponse {
  items: RecipeCatalogItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface ImageUpload {
  uri: string;
  fileName?: string | null;
  file?: File | null;
}

function toQueryString(query: RecipeCatalogQuery): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}

export async function detectIngredients(
  image: ImageUpload,
  confidenceThreshold = 0.15,
): Promise<DetectionResponse> {
  const name = image.fileName || image.file?.name;
  const form = new FormData();
  let uploadFile: Blob;
  const rendered = await ImageManipulator.manipulate(image.uri, {
    maxWidth: 1280,
    maxHeight: 1280,
  }).renderAsync();
  const optimizedImage = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.76,
  });

  if (Platform.OS === 'web') {
    const response = await fetch(optimizedImage.uri);
    if (!response.ok) {
      throw new Error('The selected photo could not be prepared for scanning.');
    }
    uploadFile = await response.blob();
  } else {
    const localFile = new LocalFile(optimizedImage.uri);
    uploadFile = localFile;
  }
  const uploadName = name
    ? `${name.replace(/\.[^.]+$/, '')}.jpg`
    : 'fridge-photo.jpg';
  form.append('file', uploadFile, uploadName);
  form.append('confidence_threshold', String(confidenceThreshold));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    return await apiRequest<DetectionResponse>('/detect', {
      method: 'POST',
      body: form,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

export function matchRecipes(
  payload: RecipeMatchRequest,
): Promise<RecipeMatchResponse> {
  return apiRequest<RecipeMatchResponse>('/recipes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function getRecipes(
  query: RecipeCatalogQuery = {},
): Promise<RecipeCatalogResponse> {
  return apiRequest<RecipeCatalogResponse>(`/recipes${toQueryString(query)}`);
}

export function getRecipe(recipeId: string): Promise<RecipeDetail> {
  return apiRequest<RecipeDetail>(`/recipes/${encodeURIComponent(recipeId)}`);
}
