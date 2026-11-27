import 'react-native-get-random-values';

import AsyncStorage from '@react-native-async-storage/async-storage';
import aesjs from 'aes-js';
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

type DatabaseTable<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      scans: DatabaseTable<
        {
          id: string;
          user_id: string;
          image_uri: string | null;
          ingredients: string[];
          source: 'gemini' | 'local' | 'manual';
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          image_uri?: string | null;
          ingredients?: string[];
          source: 'gemini' | 'local' | 'manual';
          created_at?: string;
        },
        {
          image_uri?: string | null;
          ingredients?: string[];
          source?: 'gemini' | 'local' | 'manual';
        }
      >;
      saved_recipes: DatabaseTable<
        { id: string; user_id: string; recipe_id: string; saved_at: string },
        { id?: string; user_id: string; recipe_id: string; saved_at?: string },
        { recipe_id?: string; saved_at?: string }
      >;
      shopping_items: DatabaseTable<
        {
          id: string;
          user_id: string;
          name: string;
          checked: boolean;
          created_at: string;
        },
        {
          id?: string;
          user_id: string;
          name: string;
          checked?: boolean;
          created_at?: string;
        },
        { name?: string; checked?: boolean }
      >;
      user_settings: DatabaseTable<
        {
          user_id: string;
          servings: number;
          units: 'metric' | 'imperial';
          dietary: string[];
          confidence_threshold: number;
          updated_at: string;
        },
        {
          user_id: string;
          servings?: number;
          units?: 'metric' | 'imperial';
          dietary?: string[];
          confidence_threshold?: number;
          updated_at?: string;
        },
        {
          servings?: number;
          units?: 'metric' | 'imperial';
          dietary?: string[];
          confidence_threshold?: number;
          updated_at?: string;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      clear_user_data: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      replace_shopping_items: {
        Args: { p_items: Array<{ name: string; checked: boolean }> };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_KEY;
const STORAGE_KEY = 'ingredia-session-encryption-key';

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY before starting the app.');
}

function randomBytes(length: number): Uint8Array {
  return globalThis.crypto.getRandomValues(new Uint8Array(length));
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(value: string): Uint8Array {
  if (value.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(value)) {
    throw new Error('Stored session data is invalid.');
  }
  return Uint8Array.from(
    value.match(/.{2}/g)?.map((byte) => Number.parseInt(byte, 16)) ?? [],
  );
}

async function getEncryptionKey(): Promise<Uint8Array> {
  let encoded = await SecureStore.getItemAsync(STORAGE_KEY);
  if (!encoded) {
    encoded = bytesToHex(randomBytes(32));
    await SecureStore.setItemAsync(STORAGE_KEY, encoded);
  }
  const key = hexToBytes(encoded);
  if (key.length !== 32) {
    throw new Error('Stored session encryption key is invalid.');
  }
  return key;
}

async function encrypt(value: string): Promise<string> {
  const nonceBytes = randomBytes(6);
  const nonce = nonceBytes.reduce((result, byte) => result * 256 + byte, 0);
  const cipher = new aesjs.ModeOfOperation.ctr(
    await getEncryptionKey(),
    new aesjs.Counter(nonce),
  );
  const encrypted = cipher.encrypt(aesjs.utils.utf8.toBytes(value));
  return `${bytesToHex(nonceBytes)}:${aesjs.utils.hex.fromBytes(encrypted)}`;
}

async function decrypt(value: string): Promise<string> {
  const [encodedNonce, encodedCiphertext, extra] = value.split(':');
  if (!encodedNonce || !encodedCiphertext || extra !== undefined) {
    throw new Error('Stored session data is invalid.');
  }
  const nonceBytes = hexToBytes(encodedNonce);
  if (nonceBytes.length !== 6) {
    throw new Error('Stored session data is invalid.');
  }
  const nonce = nonceBytes.reduce((result, byte) => result * 256 + byte, 0);
  const cipher = new aesjs.ModeOfOperation.ctr(
    await getEncryptionKey(),
    new aesjs.Counter(nonce),
  );
  const decrypted = cipher.decrypt(aesjs.utils.hex.toBytes(encodedCiphertext));
  return aesjs.utils.utf8.fromBytes(decrypted);
}

const encryptedSessionStorage = {
  async getItem(key: string): Promise<string | null> {
    if (typeof window === 'undefined') return null;
    const stored = await AsyncStorage.getItem(key);
    if (stored === null || Platform.OS === 'web') return stored;
    return decrypt(stored);
  },
  async setItem(key: string, value: string): Promise<void> {
    if (typeof window === 'undefined') return;
    const stored = Platform.OS === 'web' ? value : await encrypt(value);
    await AsyncStorage.setItem(key, stored);
  },
  async removeItem(key: string): Promise<void> {
    if (typeof window === 'undefined') return;
    await AsyncStorage.removeItem(key);
    if (Platform.OS !== 'web') {
      await SecureStore.deleteItemAsync(STORAGE_KEY);
    }
  },
};

export const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: true,
    detectSessionInUrl: false,
    persistSession: true,
    storage: encryptedSessionStorage,
  },
});
