import { router } from 'expo-router';

import { supabase } from '@/src/lib/supabase';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL;
let sessionExpiry: Promise<void> | undefined;

function getApiUrl(): string {
  const apiUrl = configuredApiUrl?.trim();
  if (!apiUrl) {
    throw new ApiError('Set EXPO_PUBLIC_API_URL to the address of the Ingredia API.', 0);
  }

  try {
    new URL(apiUrl);
  } catch {
    throw new ApiError('EXPO_PUBLIC_API_URL must be a valid API URL.', 0);
  }

  return apiUrl.replace(/\/+$/, '');
}

function signOutAndRouteToLogin(): Promise<void> {
  if (!sessionExpiry) {
    sessionExpiry = Promise.resolve().then(async () => {
      let signOutFailed = false;
      try {
        const { error } = await supabase.auth.signOut({ scope: 'local' });
        signOutFailed = error !== null;
      } catch {
        signOutFailed = true;
      } finally {
        sessionExpiry = undefined;
        router.replace('/(auth)/login');
      }

      if (signOutFailed) {
        throw new ApiError('Your session expired. Please sign in again.', 401);
      }
    });
  }
  return sessionExpiry;
}

function responseDetail(body: string): string | null {
  if (!body) return null;

  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed !== 'object' || parsed === null || !('detail' in parsed)) {
      return null;
    }

    const { detail } = parsed;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      const messages = detail.flatMap((item: unknown) => {
        if (
          typeof item === 'object'
          && item !== null
          && 'msg' in item
          && typeof item.msg === 'string'
        ) {
          return [item.msg];
        }
        return [];
      });
      return messages.length ? messages.join(' ') : null;
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }

  return null;
}

function readableError(status: number, detail: string | null): string {
  if (status === 400 || status === 422) {
    return detail ?? 'Check the request details and try again.';
  }
  if (status === 403) return detail ?? 'You do not have permission to do that.';
  if (status === 404) return detail ?? 'The requested recipe could not be found.';
  if (status === 413) return detail ?? 'Choose a smaller photo and try again.';
  if (status === 429) return detail ?? 'Too many requests. Please wait a moment and try again.';
  if (status === 503 && detail) return detail;
  if (status >= 500) return 'Ingredia is temporarily unavailable. Please try again shortly.';
  return detail ?? 'The request could not be completed. Please try again.';
}

export async function apiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const { data, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    throw new ApiError('Your sign-in session could not be read. Please sign in again.', 0);
  }

  const accessToken = data.session?.access_token;
  if (!accessToken) {
    await signOutAndRouteToLogin();
    throw new ApiError('Please sign in to continue.', 401);
  }

  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const apiUrl = getApiUrl();

  let response: Response;
  try {
    response = await fetch(`${apiUrl}${path}`, {
      ...init,
      headers,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('The request took too long. Check your connection and try again.', 0);
    }
    throw new ApiError('Cannot reach the Ingredia API. Check its URL, server, and network connection.', 0);
  }

  if (response.status === 401) {
    await signOutAndRouteToLogin();
    throw new ApiError('Your session expired. Please sign in again.', 401);
  }

  const body = await response.text();
  if (!response.ok) {
    throw new ApiError(readableError(response.status, responseDetail(body)), response.status);
  }
  if (!body) {
    throw new ApiError('The Ingredia API returned an empty response.', response.status);
  }

  try {
    return JSON.parse(body) as T;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new ApiError('The Ingredia API returned an invalid response.', response.status);
  }
}
