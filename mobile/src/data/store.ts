import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  NewScan,
  SavedRecipe,
  Scan,
  Settings,
  ShoppingItem,
} from './types';
import { DEFAULT_SETTINGS } from './types';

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
}

// ---- Temporary local implementation (Auth agent replaces with Supabase) ----

const KEYS = {
  scans: '@ingredia/scans/v1',
  saved: '@ingredia/saved/v1',
  shopping: '@ingredia/shopping-items/v2',
  legacyShopping: '@ingredia/shopping-list/v1',
  settings: '@ingredia/settings/v1',
} as const;

async function readJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error('Saved data could not be read.');
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

async function getSettings(): Promise<Settings> {
  const stored = await readJson<Partial<Settings>>(KEYS.settings, {});
  return { ...DEFAULT_SETTINGS, ...stored };
}

const localStore: DataStore = {
  async listScans() {
    return readJson<Scan[]>(KEYS.scans, []);
  },

  async addScan(scan) {
    const scans = await readJson<Scan[]>(KEYS.scans, []);
    const created: Scan = {
      ...scan,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    await writeJson(KEYS.scans, [created, ...scans]);
    return created;
  },

  async listSaved() {
    return readJson<SavedRecipe[]>(KEYS.saved, []);
  },

  async saveRecipe(recipeId) {
    const saved = await readJson<SavedRecipe[]>(KEYS.saved, []);
    if (saved.some((s) => s.recipeId === recipeId)) return;
    await writeJson(KEYS.saved, [
      { recipeId, savedAt: new Date().toISOString() },
      ...saved,
    ]);
  },

  async unsaveRecipe(recipeId) {
    const saved = await readJson<SavedRecipe[]>(KEYS.saved, []);
    await writeJson(
      KEYS.saved,
      saved.filter((s) => s.recipeId !== recipeId),
    );
  },

  async listShopping() {
    const current = await readJson<ShoppingItem[] | null>(KEYS.shopping, null);
    if (current !== null) return current;

    const legacy = await readJson<unknown>(KEYS.legacyShopping, []);
    if (Array.isArray(legacy) && legacy.every((i) => typeof i === 'string')) {
      const migrated = (legacy as string[]).map((name) => ({
        name,
        checked: false,
      }));
      await writeJson(KEYS.shopping, migrated);
      return migrated;
    }
    return [];
  },

  async setShopping(items) {
    await writeJson(KEYS.shopping, items);
  },

  getSettings,

  async updateSettings(patch) {
    const next = { ...(await getSettings()), ...patch };
    await writeJson(KEYS.settings, next);
    return next;
  },
};

// Hook consumed by screens. Auth agent swaps the returned implementation.
export function useDataStore(): DataStore {
  return localStore;
}