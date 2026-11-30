import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SETTINGS } from './types';
import type {
  NewScan,
  SavedRecipe,
  Scan,
  Settings,
  ShoppingItem,
} from './types';
import { supabase } from '@/src/lib/supabase';

export type { NewScan, SavedRecipe, Scan, Settings, ShoppingItem };

// FROZEN CONTRACT: do not change these signatures without the Auth agent.
export interface DataStore {
  listScans(): Promise<Scan[]>;
  addScan(scan: NewScan): Promise<Scan>;

  listSaved(): Promise<SavedRecipe[]>;
  saveRecipe(recipeId: string): Promise<void>;
  unsaveRecipe(recipeId: string): Promise<void>;

  listShopping(): Promise<ShoppingItem[]>;
  setShopping(items: ShoppingItem[]): Promise<void>;

  getSettings(): Promise<Settings>;
  updateSettings(patch: Partial<Settings>): Promise<Settings>;
  clearLocalData(): Promise<void>;
}

function raiseIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

function requireData<T>(data: T | null, error: { message: string } | null): T {
  raiseIfError(error);
  if (data === null) throw new Error('The saved data could not be loaded.');
  return data;
}

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  raiseIfError(error);
  const userId = data.session?.user.id;
  if (!userId) throw new Error('Sign in to access your saved data.');
  return userId;
}

function settingsFromRow(row: {
  servings: number;
  units: 'metric' | 'imperial';
  dietary: string[];
  confidence_threshold: number;
}): Settings {
  return {
    servings: row.servings,
    units: row.units,
    dietary: row.dietary,
    confidenceThreshold: row.confidence_threshold,
  };
}

function localKey(userId: string, collection: string): string {
  return `@ingredia/${userId}/${collection}/v1`;
}

async function readLocal<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error('Saved data could not be read.');
  }
}

async function writeLocal(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

function localKeyForUser(userId: string) {
  return {
    scans: localKey(userId, 'scans'),
    saved: localKey(userId, 'saved'),
    shopping: localKey(userId, 'shopping'),
    settings: localKey(userId, 'settings'),
  };
}

const localStore: DataStore = {
  async listScans() {
    const keys = localKeyForUser(await requireUserId());
    return readLocal<Scan[]>(keys.scans, []);
  },

  async addScan(scan) {
    const keys = localKeyForUser(await requireUserId());
    const scans = await readLocal<Scan[]>(keys.scans, []);
    const created: Scan = {
      ...scan,
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
      createdAt: new Date().toISOString(),
    };
    await writeLocal(keys.scans, [created, ...scans]);
    return created;
  },

  async listSaved() {
    const keys = localKeyForUser(await requireUserId());
    return readLocal<SavedRecipe[]>(keys.saved, []);
  },

  async saveRecipe(recipeId) {
    const keys = localKeyForUser(await requireUserId());
    const saved = await readLocal<SavedRecipe[]>(keys.saved, []);
    if (saved.some((item) => item.recipeId === recipeId)) return;
    await writeLocal(keys.saved, [
      { recipeId, savedAt: new Date().toISOString() },
      ...saved,
    ]);
  },

  async unsaveRecipe(recipeId) {
    const keys = localKeyForUser(await requireUserId());
    const saved = await readLocal<SavedRecipe[]>(keys.saved, []);
    await writeLocal(
      keys.saved,
      saved.filter((item) => item.recipeId !== recipeId),
    );
  },

  async listShopping() {
    const keys = localKeyForUser(await requireUserId());
    return readLocal<ShoppingItem[]>(keys.shopping, []);
  },

  async setShopping(items) {
    const keys = localKeyForUser(await requireUserId());
    await writeLocal(keys.shopping, items);
  },

  async getSettings() {
    const keys = localKeyForUser(await requireUserId());
    const stored = await readLocal<Partial<Settings>>(keys.settings, {});
    return { ...DEFAULT_SETTINGS, ...stored };
  },

  async updateSettings(patch) {
    const keys = localKeyForUser(await requireUserId());
    const stored = await readLocal<Partial<Settings>>(keys.settings, {});
    const next = { ...DEFAULT_SETTINGS, ...stored, ...patch };
    await writeLocal(keys.settings, next);
    return next;
  },

  async clearLocalData() {
    const keys = localKeyForUser(await requireUserId());
    await Promise.all([
      AsyncStorage.removeItem(keys.scans),
      AsyncStorage.removeItem(keys.saved),
      AsyncStorage.removeItem(keys.shopping),
      writeLocal(keys.settings, DEFAULT_SETTINGS),
    ]);
  },
};

async function loadSettings(userId: string): Promise<Settings> {
  const { data, error } = await supabase
    .from('user_settings')
    .select('servings, units, dietary, confidence_threshold')
    .eq('user_id', userId)
    .maybeSingle();
  raiseIfError(error);
  return data ? settingsFromRow(data) : DEFAULT_SETTINGS;
}

const supabaseStore: DataStore = {
  async listScans() {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from('scans')
      .select('id, image_uri, ingredients, source, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    const scans = requireData(data, error);
    return scans.map((row) => ({
      id: row.id,
      imageUri: row.image_uri ?? undefined,
      ingredients: row.ingredients,
      source: row.source,
      createdAt: row.created_at,
    }));
  },

  async addScan(scan) {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from('scans')
      .insert({
        user_id: userId,
        image_uri: scan.imageUri ?? null,
        ingredients: scan.ingredients,
        source: scan.source,
      })
      .select('id, image_uri, ingredients, source, created_at')
      .single();
    const created = requireData(data, error);
    return {
      id: created.id,
      imageUri: created.image_uri ?? undefined,
      ingredients: created.ingredients,
      source: created.source,
      createdAt: created.created_at,
    };
  },

  async listSaved() {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from('saved_recipes')
      .select('recipe_id, saved_at')
      .eq('user_id', userId)
      .order('saved_at', { ascending: false });
    const saved = requireData(data, error);
    return saved.map((row) => ({
      recipeId: row.recipe_id,
      savedAt: row.saved_at,
    }));
  },

  async saveRecipe(recipeId) {
    const userId = await requireUserId();
    const { error } = await supabase.from('saved_recipes').upsert(
      { user_id: userId, recipe_id: recipeId },
      { onConflict: 'user_id,recipe_id', ignoreDuplicates: true },
    );
    raiseIfError(error);
  },

  async unsaveRecipe(recipeId) {
    const userId = await requireUserId();
    const { error } = await supabase
      .from('saved_recipes')
      .delete()
      .eq('user_id', userId)
      .eq('recipe_id', recipeId);
    raiseIfError(error);
  },

  async listShopping() {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from('shopping_items')
      .select('name, checked')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });
    const items = requireData(data, error);
    return items.map((row) => ({ name: row.name, checked: row.checked }));
  },

  async setShopping(items) {
    await requireUserId();
    const { error } = await supabase.rpc('replace_shopping_items', {
      p_items: items.map((item) => ({ name: item.name, checked: item.checked })),
    });
    raiseIfError(error);
  },

  async getSettings() {
    const userId = await requireUserId();
    return loadSettings(userId);
  },

  async updateSettings(patch) {
    const userId = await requireUserId();
    const current = await loadSettings(userId);
    const next = { ...current, ...patch };
    const { error } = await supabase.from('user_settings').upsert({
      user_id: userId,
      servings: next.servings,
      units: next.units,
      dietary: next.dietary,
      confidence_threshold: next.confidenceThreshold,
      updated_at: new Date().toISOString(),
    });
    raiseIfError(error);
    return next;
  },

  async clearLocalData() {
    await requireUserId();
    const { error } = await supabase.rpc('clear_user_data');
    raiseIfError(error);
  },
};

export function useDataStore(): DataStore {
  return supabaseStore;
}
