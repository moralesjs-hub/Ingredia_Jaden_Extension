import AsyncStorage from '@react-native-async-storage/async-storage';

const SHOPPING_LIST_KEY = '@ingredia/shopping-list/v1';

async function readShoppingList(): Promise<string[]> {
  const stored = await AsyncStorage.getItem(SHOPPING_LIST_KEY);
  if (stored === null) return [];

  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('Your saved shopping list could not be read.');
    }
    throw error;
  }

  if (
    !Array.isArray(value)
    || !value.every((item: unknown) => typeof item === 'string')
  ) {
    throw new Error('Your saved shopping list has an invalid format.');
  }
  return value;
}

export async function addShoppingListItems(
  ingredients: string[],
): Promise<string[]> {
  const current = await readShoppingList();
  const seen = new Set(current.map((item) => item.toLocaleLowerCase()));
  const updated = [...current];

  for (const ingredient of ingredients) {
    const item = ingredient.trim();
    const key = item.toLocaleLowerCase();
    if (item && !seen.has(key)) {
      updated.push(item);
      seen.add(key);
    }
  }

  await AsyncStorage.setItem(SHOPPING_LIST_KEY, JSON.stringify(updated));
  return updated;
}
