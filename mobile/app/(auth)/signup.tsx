import { Link, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionButton } from '@/src/components/ActionButton';
import { AppText } from '@/src/components/AppText';
import { AuthField } from '@/src/auth/AuthField';
import { AuthPage } from '@/src/auth/AuthPage';
import { useAuth } from '@/src/auth/AuthProvider';
import { isValidEmail, isValidPassword } from '@/src/auth/password';

export default function SignupScreen() {
  const { signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!isValidPassword(password)) {
      setError('Use at least 8 characters and include at least one number.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await signUp(email, password);
      if (result === 'signed-in') {
        router.replace('/(tabs)');
      } else {
        router.replace({ pathname: '/(auth)/check-email', params: { email: email.trim() } });
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to create your account. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthPage title="Make it yours." description="Create an account to keep your scans, recipes, and list together.">
      <AuthField
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
      />
      <AuthField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
      />
      <AppText variant="small" color="muted">At least 8 characters, including one number.</AppText>
      {error ? <AppText variant="small" color="warm">{error}</AppText> : null}
      <ActionButton label="Create account" tone="primary" loading={busy} onPress={() => void submit()} />
      <View>
        <Link href="/(auth)/login" asChild>
          <AppText variant="small" color="forest">Already have an account? Sign in</AppText>
        </Link>
      </View>
    </AuthPage>
  );
}
