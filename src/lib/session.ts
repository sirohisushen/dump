import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

/** Anonymous (guest) users can view and upload; they haven't signed up yet. */
export function isGuest(user: User | null): boolean {
  return user?.is_anonymous === true;
}

/**
 * Guarantees a session before touching group pages: signed-in users keep
 * their session, everyone else silently becomes a guest (anonymous user).
 * Returns null when guest sessions are unavailable (then use Google sign-in).
 */
export async function ensureSession(): Promise<User | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) return user;

  const { error } = await supabase.auth.signInAnonymously();
  if (error) return null;

  const {
    data: { user: guest },
  } = await supabase.auth.getUser();
  return guest;
}

/** Upgrade the current guest to a real account, keeping all their data. */
export async function signUpWithGoogle(): Promise<void> {
  await supabase.auth.linkIdentity({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
}
