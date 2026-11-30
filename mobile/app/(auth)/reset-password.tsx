import { router } from 'expo-router';
import { useState } from 'react';

import { ActionButton } from '@/src/components/ActionButton';
import { AppText } from '@/src/components/AppText';
import { AuthField } from '@/src/auth/AuthField';
import { AuthPage } from '@/src/auth/AuthPage';
import { useAuth } from '@/src/auth/AuthProvider';
import { isValidPassword } from '@/src/auth/password';

export default function ResetPasswordScreen() {
  const { updatePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!isValidPassword(password)) {
      setError('Use at least 8 characters and include at least one number.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updatePassword(password);
      router.replace('/');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update your password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthPage title="Choose a new password." description="Your new password needs at least 8 characters and one number.">
      <AuthField
        label="New password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
      />
      {error ? <AppText variant="small" color="warm">{error}</AppText> : null}
      <ActionButton label="Update password" tone="primary" loading={busy} onPress={() => void submit()} />
    </AuthPage>
  );
}
