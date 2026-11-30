import { useCallback, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';

import { ActionButton } from '@/src/components/ActionButton';
import { AppText } from '@/src/components/AppText';
import { ScreenFrame } from '@/src/components/ScreenFrame';
import { useDataStore, type ShoppingItem } from '@/src/data/store';
import { colors, radii, spacing, typography } from '@/src/theme';

export default function ListScreen() {
  const store = useDataStore();
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [newName, setNewName] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await store.listShopping());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your shopping list could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [store]);

  useFocusEffect(
    useCallback(() => {
      void loadItems();
    }, [loadItems]),
  );

  const saveItems = async (next: ShoppingItem[]): Promise<boolean> => {
    setSaving(true);
    setError(null);
    try {
      await store.setShopping(next);
      setItems(next);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your shopping list could not be updated.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const addItem = async () => {
    if (saving) return;
    const name = newName.trim();
    if (!name) return;
    const duplicate = items.some((item) => item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase());
    if (duplicate) {
      setError('That item is already on your list.');
      return;
    }
    if (await saveItems([...items, { name, checked: false }])) setNewName('');
  };

  const saveEdit = async (index: number) => {
    if (saving) return;
    const name = editName.trim();
    if (!name) {
      setError('An item name cannot be empty.');
      return;
    }
    const duplicate = items.some((item, itemIndex) => (
      itemIndex !== index && item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase()
    ));
    if (duplicate) {
      setError('That item is already on your list.');
      return;
    }
    const next = items.map((item, itemIndex) => itemIndex === index ? { ...item, name } : item);
    if (await saveItems(next)) {
      setEditingIndex(null);
      setEditName('');
    }
  };

  const toggleItem = (index: number) => {
    void saveItems(items.map((item, itemIndex) => (
      itemIndex === index ? { ...item, checked: !item.checked } : item
    )));
  };

  const deleteItem = (index: number) => {
    void saveItems(items.filter((_, itemIndex) => itemIndex !== index));
  };

  const clearChecked = () => {
    void saveItems(items.filter((item) => !item.checked));
  };

  const checkedCount = items.filter((item) => item.checked).length;

  return (
    <ScreenFrame>
      <View style={styles.content}>
        <AppText variant="eyebrow" color="muted">NEXT SHOP</AppText>
        <AppText variant="display" style={styles.title}>Only what you need.</AppText>
        <AppText variant="body" color="muted" style={styles.subtitle}>
          Your shopping list is saved to your account.
        </AppText>

        <View style={styles.addRow}>
          <TextInput
            accessibilityLabel="New shopping list item"
            onChangeText={setNewName}
            onSubmitEditing={() => void addItem()}
            placeholder="Add an item"
            placeholderTextColor={colors.muted}
            returnKeyType="done"
            style={styles.input}
            value={newName}
          />
          <ActionButton label="Add" tone="primary" onPress={() => void addItem()} disabled={saving} style={styles.addButton} />
        </View>

        <View style={styles.listHeading}>
          <AppText variant="sectionTitle">Shopping list</AppText>
          <AppText variant="small" color="muted">{checkedCount} checked</AppText>
        </View>

        {error ? (
          <View style={styles.errorCard} accessibilityRole="alert">
            <AppText variant="small" color="warm">{error}</AppText>
            <ActionButton label="Reload list" onPress={() => void loadItems()} disabled={saving} />
          </View>
        ) : null}
        {loading ? (
          <View style={styles.stateCard}>
            <AppText variant="body" color="muted">Loading your list...</AppText>
          </View>
        ) : null}
          {!loading && !error && items.length === 0 ? (
          <View style={styles.stateCard}>
            <AppText variant="sectionTitle">Your list is clear</AppText>
            <AppText variant="small" color="muted" style={styles.stateDescription}>
              Add an item here or add recipe ingredients from the catalog.
            </AppText>
          </View>
        ) : null}

        {items.map((item, index) => (
          <View key={`${item.name}-${index}`} style={styles.itemRow}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={`Mark ${item.name} ${item.checked ? 'not purchased' : 'purchased'}`}
              accessibilityState={{ checked: item.checked, disabled: saving }}
              disabled={saving}
              onPress={() => toggleItem(index)}
              style={[styles.checkbox, item.checked && styles.checkboxChecked]}
            >
              {item.checked ? <AppText variant="small" color="white">x</AppText> : null}
            </Pressable>

            {editingIndex === index ? (
              <>
                <TextInput
                  accessibilityLabel={`Edit ${item.name}`}
                  autoFocus
                  onChangeText={setEditName}
                  onSubmitEditing={() => void saveEdit(index)}
                  returnKeyType="done"
                  style={[styles.input, styles.editInput]}
                  value={editName}
                />
                <ActionButton label="Save" onPress={() => void saveEdit(index)} disabled={saving} style={styles.compactButton} />
                <ActionButton
                  label="Cancel"
                  onPress={() => {
                    setEditingIndex(null);
                    setEditName('');
                  }}
                  tone="quiet"
                  style={styles.compactButton}
                />
              </>
            ) : (
              <>
                <AppText
                  variant="body"
                  color={item.checked ? 'muted' : 'ink'}
                  style={[styles.itemName, item.checked && styles.checkedName]}
                >
                  {item.name}
                </AppText>
                <ActionButton
                  label="Edit"
                  onPress={() => {
                    setEditingIndex(index);
                    setEditName(item.name);
                    setError(null);
                  }}
                  disabled={saving}
                  style={styles.compactButton}
                />
                <ActionButton
                  label="Delete"
                  onPress={() => deleteItem(index)}
                  disabled={saving}
                  tone="quiet"
                  style={styles.compactButton}
                />
              </>
            )}
          </View>
        ))}

        {checkedCount > 0 ? (
          <ActionButton
            label={`Clear checked (${checkedCount})`}
            onPress={clearChecked}
            disabled={saving}
            tone="secondary"
          />
        ) : null}
      </View>
    </ScreenFrame>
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
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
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
  addButton: {
    minWidth: 76,
  },
  listHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  itemRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radii.md,
    backgroundColor: colors.white,
  },
  checkbox: {
    width: 28,
    height: 28,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.sageEdge,
    borderRadius: radii.sm,
  },
  checkboxChecked: {
    borderColor: colors.forest,
    backgroundColor: colors.forest,
  },
  itemName: {
    flex: 1,
    minWidth: 40,
  },
  checkedName: {
    textDecorationLine: 'line-through',
  },
  editInput: {
    minHeight: 42,
    paddingHorizontal: spacing.sm,
  },
  compactButton: {
    minWidth: 48,
    minHeight: 42,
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
});
