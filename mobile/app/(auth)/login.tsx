import { Link, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionButton } from '@/src/components/ActionButton';
import { AppText } from '@/src/components/AppText';
import { AuthField } from '@/src/auth/AuthField';
import { AuthPage } from '@/src/auth/AuthPage';
import { useAuth } from '@/src/auth/AuthProvider';

export default function LoginScreen() {
  const { signIn, authError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(authError);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
      router.replace('/(tabs)');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthPage title="Welcome back." description="Sign in to pick up where your kitchen left off.">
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
        autoComplete="password"
      />
      {error ? <AppText variant="small" color="warm">{error}</AppText> : null}
      <ActionButton label="Sign in" tone="primary" loading={busy} onPress={() => void submit()} />
      <View>
        <Link href="/(auth)/forgot-password" asChild>
          <AppText variant="small" color="forest">Forgot your password?</AppText>
        </Link>
        <Link href="/(auth)/signup" asChild>
          <AppText variant="small" color="forest">New here? Create an account</AppText>
        </Link>
      </View>
    </AuthPage>
  );
}
