import { Link } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionButton } from '@/src/components/ActionButton';
import { AppText } from '@/src/components/AppText';
import { AuthField } from '@/src/auth/AuthField';
import { AuthPage } from '@/src/auth/AuthPage';
import { useAuth } from '@/src/auth/AuthProvider';
import { isValidEmail } from '@/src/auth/password';

export default function ForgotPasswordScreen() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    setError(null);
    setSent(false);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to send the email. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthPage title="Reset your password." description="We’ll send a secure link if an account matches that email.">
      <AuthField
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
      />
      {error ? <AppText variant="small" color="warm">{error}</AppText> : null}
      {sent ? (
        <AppText variant="small" color="forest">
          If an account exists for this address, a password reset email is on its way.
        </AppText>
      ) : null}
      <ActionButton label="Send reset link" tone="primary" loading={busy} onPress={() => void submit()} />
      <View>
        <Link href="/(auth)/login" asChild>
          <AppText variant="small" color="forest">Back to sign in</AppText>
        </Link>
      </View>
    </AuthPage>
  );
}
