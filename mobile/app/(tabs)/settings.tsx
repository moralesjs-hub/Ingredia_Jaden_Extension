import { useCallback, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';

import { ActionButton } from '@/src/components/ActionButton';
import { AppText } from '@/src/components/AppText';
import { ScreenFrame } from '@/src/components/ScreenFrame';
import { useAuth } from '@/src/auth/AuthProvider';
import { useDataStore } from '@/src/data/store';
import { DEFAULT_SETTINGS, type Settings } from '@/src/data/types';
import { colors, radii, spacing } from '@/src/theme';

const dietaryOptions = [
  'Vegetarian',
  'Vegan',
  'Pescatarian',
  'Gluten-free',
  'Dairy-free',
  'Nut-free',
];

export default function SettingsScreen() {
  const store = useDataStore();
  const { signOut, deleteAccount } = useAuth();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSettings(await store.getSettings());
      setSettingsLoaded(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Settings could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [store]);

  useFocusEffect(
    useCallback(() => {
      void loadSettings();
    }, [loadSettings]),
  );

  const update = async (patch: Partial<Settings>) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      setSettings(await store.updateSettings(patch));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your settings could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const toggleDiet = (diet: string) => {
    const dietary = settings.dietary.includes(diet)
      ? settings.dietary.filter((item) => item !== diet)
      : [...settings.dietary, diet];
    void update({ dietary });
  };

  const clearLocalData = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    setConfirmClear(false);
    try {
      await store.clearLocalData();
      setSettings(await store.updateSettings(DEFAULT_SETTINGS));
      setNotice('Your account data was cleared.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Some local data could not be cleared.');
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setAccountBusy(true);
    setAccountError(null);
    try {
      await signOut();
      setConfirmSignOut(false);
      router.replace('/(auth)/login');
    } catch (cause) {
      setAccountError(cause instanceof Error ? cause.message : 'Unable to sign out. Please try again.');
    } finally {
      setAccountBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setAccountBusy(true);
    setAccountError(null);
    try {
      await deleteAccount();
      setConfirmDelete(false);
      router.replace('/(auth)/login');
    } catch (cause) {
      setAccountError(cause instanceof Error ? cause.message : 'Unable to delete your account. Please try again.');
    } finally {
      setAccountBusy(false);
    }
  };

  const changeThreshold = (delta: number) => {
    const value = Math.max(0.05, Math.min(1, Number((settings.confidenceThreshold + delta).toFixed(2))));
    void update({ confidenceThreshold: value });
  };

  return (
    <ScreenFrame>
      <View style={styles.content}>
        <AppText variant="eyebrow" color="muted">YOUR KITCHEN</AppText>
        <AppText variant="display" style={styles.title}>Set your pace.</AppText>
        <AppText variant="body" color="muted" style={styles.subtitle}>
          Your preferences are saved to your account.
        </AppText>

        {error ? (
          <View style={styles.messageCard} accessibilityRole="alert">
            <AppText variant="small" color="warm">{error}</AppText>
            <ActionButton label="Reload settings" onPress={() => void loadSettings()} disabled={saving} />
          </View>
        ) : null}
        {notice ? (
          <View style={styles.messageCard}>
            <AppText variant="small" color="forest">{notice}</AppText>
          </View>
        ) : null}
        {loading ? (
          <View style={styles.stateCard}>
            <AppText variant="body" color="muted">Loading preferences...</AppText>
          </View>
        ) : !settingsLoaded ? (
          <View style={styles.stateCard}>
            <AppText variant="body" color="muted">Preferences are unavailable until they can be loaded.</AppText>
          </View>
        ) : (
          <>
            <View style={styles.section}>
              <AppText variant="sectionTitle">Default servings</AppText>
              <AppText variant="small" color="muted">Choose a starting portion for recipes.</AppText>
              <View style={styles.stepper}>
                <ActionButton
                  label="Fewer"
                  accessibilityLabel="Decrease servings"
                  disabled={saving || settings.servings <= 1}
                  onPress={() => void update({ servings: Math.max(1, settings.servings - 1) })}
                  style={styles.stepButton}
                />
                <AppText variant="sectionTitle">{settings.servings}</AppText>
                <ActionButton
                  label="More"
                  accessibilityLabel="Increase servings"
                  disabled={saving || settings.servings >= 12}
                  onPress={() => void update({ servings: Math.min(12, settings.servings + 1) })}
                  style={styles.stepButton}
                />
              </View>
            </View>

            <View style={styles.section}>
              <AppText variant="sectionTitle">Measurement units</AppText>
              <View style={styles.optionRow}>
                {(['imperial', 'metric'] as const).map((units) => (
                  <OptionButton
                    key={units}
                    label={units === 'imperial' ? 'Imperial' : 'Metric'}
                    selected={settings.units === units}
                    disabled={saving}
                    onPress={() => void update({ units })}
                  />
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <AppText variant="sectionTitle">Dietary preferences</AppText>
              <AppText variant="small" color="muted">Choose any that should guide recipe ideas.</AppText>
              <View style={styles.optionRow}>
                {dietaryOptions.map((diet) => (
                  <OptionButton
                    key={diet}
                    label={diet}
                    selected={settings.dietary.includes(diet)}
                    disabled={saving}
                    onPress={() => toggleDiet(diet)}
                  />
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <AppText variant="sectionTitle">Ingredient confidence</AppText>
              <AppText variant="small" color="muted">
                Higher values only include clearer matches in photo scans.
              </AppText>
              <View style={styles.stepper}>
                <ActionButton
                  label="Lower"
                  disabled={saving || settings.confidenceThreshold <= 0.05}
                  onPress={() => changeThreshold(-0.05)}
                  style={styles.stepButton}
                />
                <AppText variant="sectionTitle">{Math.round(settings.confidenceThreshold * 100)}%</AppText>
                <ActionButton
                  label="Higher"
                  disabled={saving || settings.confidenceThreshold >= 1}
                  onPress={() => changeThreshold(0.05)}
                  style={styles.stepButton}
                />
              </View>
            </View>

            <View style={styles.section}>
              <AppText variant="sectionTitle">Account</AppText>
              <AppText variant="small" color="muted">
                Manage your signed-in account.
              </AppText>
              <View style={styles.optionRow}>
                <ActionButton
                  label="Sign out"
                  disabled={accountBusy || saving}
                  onPress={() => {
                    setAccountError(null);
                    setConfirmSignOut(true);
                  }}
                  style={styles.accountButton}
                />
                <ActionButton
                  label="Delete account"
                  disabled={accountBusy || saving}
                  onPress={() => {
                    setAccountError(null);
                    setConfirmDelete(true);
                  }}
                  tone="quiet"
                  style={styles.accountButton}
                />
              </View>
              {accountError ? (
                <AppText variant="small" color="warm" accessibilityRole="alert">
                  {accountError}
                </AppText>
              ) : null}
            </View>

            <View style={styles.section}>
              <AppText variant="sectionTitle">Local data</AppText>
              <AppText variant="small" color="muted">
                Clear saved recipes, shopping items, scan history, and preferences from your account.
              </AppText>
              <ActionButton
                label="Clear account data"
                tone="secondary"
                disabled={saving}
                onPress={() => setConfirmClear(true)}
              />
            </View>
          </>
        )}
      </View>

      <Modal
        animationType="fade"
        onRequestClose={() => setConfirmClear(false)}
        transparent
        visible={confirmClear}
      >
        <SafeAreaView style={styles.modalBackdrop}>
          <View style={styles.confirmCard}>
            <AppText variant="sectionTitle">Clear account data?</AppText>
            <AppText variant="small" color="muted">
              This permanently removes your saved recipes, shopping items, scan history, and preferences.
            </AppText>
            <View style={styles.optionRow}>
              <ActionButton label="Cancel" onPress={() => setConfirmClear(false)} style={styles.action} />
              <ActionButton label="Clear data" tone="primary" loading={saving} onPress={() => void clearLocalData()} style={styles.action} />
            </View>
          </View>
        </SafeAreaView>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => {
          if (!accountBusy) setConfirmSignOut(false);
        }}
        transparent
        visible={confirmSignOut}
      >
        <SafeAreaView style={styles.modalBackdrop}>
          <View style={styles.confirmCard}>
            <AppText variant="sectionTitle">Sign out?</AppText>
            <AppText variant="small" color="muted">
              Your saved data remains with your account.
            </AppText>
            {accountError ? (
              <AppText variant="small" color="warm" accessibilityRole="alert">
                {accountError}
              </AppText>
            ) : null}
            <View style={styles.optionRow}>
              <ActionButton
                label="Cancel"
                disabled={accountBusy}
                onPress={() => setConfirmSignOut(false)}
                style={styles.action}
              />
              <ActionButton
                label="Sign out"
                tone="primary"
                loading={accountBusy}
                onPress={() => void handleSignOut()}
                style={styles.action}
              />
            </View>
          </View>
        </SafeAreaView>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => {
          if (!accountBusy) setConfirmDelete(false);
        }}
        transparent
        visible={confirmDelete}
      >
        <SafeAreaView style={styles.modalBackdrop}>
          <View style={styles.confirmCard}>
            <AppText variant="sectionTitle">Delete account permanently?</AppText>
            <AppText variant="small" color="warm">
              This cannot be undone. Your account, saved recipes, shopping list, preferences, and scans will be permanently removed.
            </AppText>
            {accountError ? (
              <AppText variant="small" color="warm" accessibilityRole="alert">
                {accountError}
              </AppText>
            ) : null}
            <View style={styles.optionRow}>
              <ActionButton
                label="Cancel"
                disabled={accountBusy}
                onPress={() => setConfirmDelete(false)}
                style={styles.action}
              />
              <ActionButton
                label="Delete permanently"
                tone="primary"
                loading={accountBusy}
                onPress={() => void handleDeleteAccount()}
                style={[styles.action, styles.destructiveButton]}
              />
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </ScreenFrame>
  );
}

function OptionButton({
  label,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.option, selected && styles.optionSelected, disabled && styles.disabled]}
    >
      <AppText variant="small" color={selected ? 'white' : 'forest'}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
  },
  subtitle: {
    marginTop: -spacing.md,
  },
  section: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radii.lg,
    backgroundColor: colors.white,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  stepButton: {
    minWidth: 82,
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  option: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.sageEdge,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
  },
  optionSelected: {
    borderColor: colors.forest,
    backgroundColor: colors.forest,
  },
  disabled: {
    opacity: 0.48,
  },
  accountButton: {
    flexGrow: 1,
  },
  messageCard: {
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radii.md,
    backgroundColor: colors.white,
  },
  stateCard: {
    alignItems: 'center',
    padding: spacing.xl,
    borderRadius: radii.md,
    backgroundColor: colors.white,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: 'rgba(23, 47, 33, 0.34)',
  },
  confirmCard: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radii.lg,
    backgroundColor: colors.bone,
  },
  action: {
    flex: 1,
  },
  destructiveButton: {
    backgroundColor: colors.warm,
  },
});
