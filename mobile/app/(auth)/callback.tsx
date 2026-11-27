import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { AppText } from '@/src/components/AppText';
import { AuthPage } from '@/src/auth/AuthPage';
import { supabase } from '@/src/lib/supabase';

function callbackParameters(url: string): URLSearchParams {
  const query = url.split('?')[1]?.split('#')[0] ?? '';
  const fragment = url.split('#')[1] ?? '';
  return new URLSearchParams(`${query}&${fragment}`);
}

export default function AuthCallbackScreen() {
  const url = Linking.useURL();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!url) return;
    let active = true;

    const processCallback = async () => {
      const params = callbackParameters(url);
      const code = params.get('code');
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');
      const tokenHash = params.get('token_hash');
      const type = params.get('type');
      let callbackError: Error | null = null;
      let hasCredentials = false;

      if (code) {
        const result = await supabase.auth.exchangeCodeForSession(code);
        callbackError = result.error;
        hasCredentials = true;
      } else if (tokenHash && (type === 'signup' || type === 'recovery')) {
        const result = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
        callbackError = result.error;
        hasCredentials = true;
      } else if (accessToken && refreshToken) {
        const result = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        callbackError = result.error;
        hasCredentials = true;
      }

      if (!hasCredentials || callbackError) {
        if (active) setError('This link is invalid or has expired. Request a new email and try again.');
        return;
      }
      if (!active) return;
      if (type === 'recovery') {
        router.replace('/(auth)/reset-password');
      } else {
        router.replace('/');
      }
    };

    void processCallback().catch(() => {
      if (active) setError('This link is invalid or has expired. Request a new email and try again.');
    });
    return () => {
      active = false;
    };
  }, [url]);

  return (
    <AuthPage title={error ? 'Link unavailable.' : 'Verifying your email.'} description={error ?? 'Please wait while we securely verify your link.'}>
      {error ? <AppText variant="small" color="warm">{error}</AppText> : null}
    </AuthPage>
  );
}
