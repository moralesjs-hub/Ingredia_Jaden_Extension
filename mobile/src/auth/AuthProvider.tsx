import * as Linking from 'expo-linking';
import type { PropsWithChildren } from 'react';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';

import { supabase } from '@/src/lib/supabase';
import { isValidEmail, isValidPassword } from './password';

type AuthContextValue = {
  session: Session | null;
  isLoading: boolean;
  authError: string | null;
  signUp(email: string, password: string): Promise<'signed-in' | 'confirmation-required'>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  resendConfirmation(email: string): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  deleteAccount(): Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function callbackUrl(): string {
  return Linking.createURL('callback');
}

function handleEmailRequestError(
  error: { status?: number | null } | null,
  failureMessage: string,
): void {
  if (!error) return;
  if (error.status === 429) {
    throw new Error('Too many email requests. Please wait a moment and try again.');
  }
  throw new Error(failureMessage);
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setSession(nextSession);
      }
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setAuthError('Your saved session could not be restored. Please sign in again.');
      } else {
        setSession(data.session);
      }
      setIsLoading(false);
    }).catch(() => {
      if (active) {
        setAuthError('Your saved session could not be restored. Please sign in again.');
        setIsLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    session,
    isLoading,
    authError,

    async signUp(email, password) {
      if (!isValidEmail(email)) {
        throw new Error('Enter a valid email address.');
      }
      if (!isValidPassword(password)) {
        throw new Error('Use at least 8 characters and include at least one number.');
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: callbackUrl() },
      });
      if (error) {
        const message = error.message.toLowerCase();
        if (message.includes('confirmation email') || message.includes('email service')) {
          throw new Error('Account creation is blocked because the email confirmation service is unavailable. Contact the app owner or try again later.');
        }
        if (error.status === 429 || message.includes('too many')) {
          throw new Error('Too many sign-up attempts. Please wait before trying again.');
        }
        if (message.includes('already') || message.includes('registered')) {
          throw new Error('An account with this email may already exist. Try signing in or reset your password.');
        }
        throw new Error(error.message || 'Unable to create your account. Please check your details and try again.');
      }
      setAuthError(null);
      return data.session ? 'signed-in' : 'confirmation-required';
    },

    async signIn(email, password) {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        throw new Error('Email or password is incorrect, or your email has not been verified.');
      }
      setAuthError(null);
    },

    async signOut() {
      const { error } = await supabase.auth.signOut();
      if (error) throw new Error('Unable to sign out. Please try again.');
      setAuthError(null);
    },

    async resendConfirmation(email) {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: callbackUrl() },
      });
      handleEmailRequestError(
        error,
        'We could not contact the email service. Please try again.',
      );
    },

    async requestPasswordReset(email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: callbackUrl(),
      });
      handleEmailRequestError(
        error,
        'We could not contact the email service. Please try again.',
      );
    },

    async updatePassword(password) {
      if (!isValidPassword(password)) {
        throw new Error('Use at least 8 characters and include at least one number.');
      }
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error('Unable to update your password. Please try again.');
    },

    async deleteAccount() {
      const { error } = await supabase.functions.invoke('delete-account');
      if (error) throw new Error('Unable to delete your account right now. Please try again.');
      const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
      if (signOutError) throw new Error('Your account was deleted, but this device could not clear its session. Sign out and restart the app.');
    },
  }), [authError, isLoading, session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return value;
}
