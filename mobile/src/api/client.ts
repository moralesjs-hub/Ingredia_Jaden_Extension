import { File as LocalFile } from 'expo-file-system';
import { Platform } from 'react-native';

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

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const configuredBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;

function getBaseUrl(): string {
  const baseUrl = configuredBaseUrl?.trim();
  if (!baseUrl) {
    throw new ApiError(
      'Set EXPO_PUBLIC_API_BASE_URL to the address of the Ingredia API.',
      0,
    );
  }
  return baseUrl.replace(/\/+$/, '');
}

async function errorMessage(response: Response): Promise<string> {
  const body = await response.text();
  if (!body) return response.statusText || 'The API request failed.';

  try {
    const parsed: unknown = JSON.parse(body);
    if (
      typeof parsed === 'object'
      && parsed !== null
      && 'detail' in parsed
    ) {
      const { detail } = parsed;
      if (typeof detail === 'string') return detail;
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }

  return body;
}

async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${getBaseUrl()}${path}`, init);
  if (!response.ok) {
    throw new ApiError(await errorMessage(response), response.status);
  }
  return response.json() as Promise<T>;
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
  let name = image.fileName || image.file?.name;
  const form = new FormData();
  let uploadFile: Blob;
  if (Platform.OS === 'web') {
    if (image.file) {
      uploadFile = image.file;
    } else {
      const response = await fetch(image.uri);
      if (!response.ok) {
        throw new Error('The selected photo could not be read.');
      }
      uploadFile = await response.blob();
    }
  } else {
    const localFile = new LocalFile(image.uri);
    uploadFile = localFile;
    name = name || localFile.name;
  }
  form.append('file', uploadFile, name || 'fridge-photo.jpg');
  form.append('confidence_threshold', String(confidenceThreshold));
  return request<DetectionResponse>('/detect', { method: 'POST', body: form });
}

export function matchRecipes(
  payload: RecipeMatchRequest,
): Promise<RecipeMatchResponse> {
  return request<RecipeMatchResponse>('/recipes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function getRecipes(
  query: RecipeCatalogQuery = {},
): Promise<RecipeCatalogResponse> {
  return request<RecipeCatalogResponse>(`/recipes${toQueryString(query)}`);
}

export function getRecipe(recipeId: string): Promise<RecipeDetail> {
  return request<RecipeDetail>(`/recipes/${encodeURIComponent(recipeId)}`);
}
