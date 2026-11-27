export type NewScan = {
  imageUri?: string;
  ingredients: string[];
  source: 'gemini' | 'local' | 'manual';
};

export type Scan = NewScan & {
  id: string;
  createdAt: string; // ISO timestamp
};

export type SavedRecipe = {
  recipeId: string;
  savedAt: string; // ISO timestamp
};

export type ShoppingItem = {
  name: string;
  checked: boolean;
};

export type Settings = {
  servings: number;
  units: 'metric' | 'imperial';
  dietary: string[];
  confidenceThreshold: number;
};

export const DEFAULT_SETTINGS: Settings = {
  servings: 2,
  units: 'imperial',
  dietary: [],
  confidenceThreshold: 0.15,
};