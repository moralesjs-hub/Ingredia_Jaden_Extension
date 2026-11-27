import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ActionButton } from '@/src/components/ActionButton';
import { AppText } from '@/src/components/AppText';
import { AuthPage } from '@/src/auth/AuthPage';
import { useAuth } from '@/src/auth/AuthProvider';

export default function CheckEmailScreen() {
  const { email: emailParam } = useLocalSearchParams<{ email?: string }>();
  const email = Array.isArray(emailParam) ? emailParam[0] : emailParam ?? '';
  const { resendConfirmation } = useAuth();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const resend = async () => {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await resendConfirmation(email);
      setMessage('If this address has an account, a confirmation email is on its way.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to send the email. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthPage
      title="Check your email."
      description={`Open the confirmation link we sent to ${email || 'your email address'} to verify your account.`}
    >
      <AppText variant="small" color="muted">
        You’ll be able to sign in after confirming your email.
      </AppText>
      {message ? <AppText variant="small" color="forest">{message}</AppText> : null}
      {error ? <AppText variant="small" color="warm">{error}</AppText> : null}
      <ActionButton label="Resend confirmation" loading={busy} onPress={() => void resend()} />
    </AuthPage>
  );
}
