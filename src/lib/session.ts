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

// ---------------------------------------------------------------------------
// TEMPORARY unverified phone login (friends-test only — remove before any
// public launch). Anyone who types a number can be that person: there is no
// OTP. Implemented as a deterministic email alias so it needs no SMS provider
// and no email confirmation beyond the dashboard toggle.
// ---------------------------------------------------------------------------

function phoneAlias(phone: string): { email: string; password: string } {
  const digits = phone.replace(/\D/g, '');
  return { email: `${digits}@phone.dump.local`, password: `dump-shaka-${digits}` };
}

/**
 * Sign in with just a phone number, no verification. Signs in if the number
 * was used before, otherwise creates the account on the spot.
 * Throws with a readable message on failure.
 */
export async function signInWithPhone(phone: string): Promise<void> {
  const { email, password } = phoneAlias(phone);
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) throw new Error('Enter a real phone number');

  // existing number? straight in
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (!signInError) return;

  // otherwise create it (requires Confirm Email = OFF in Supabase Auth)
  const { error: signUpError } = await supabase.auth.signUp({ email, password });
  if (!signUpError) return;

  if (signUpError.message.toLowerCase().includes('already')) {
    // created between our two calls — retry once
    const { error: retry } = await supabase.auth.signInWithPassword({ email, password });
    if (!retry) return;
  }
  if (signUpError.message.toLowerCase().includes('confirm')) {
    throw new Error('Phone sign-in is not enabled yet (Confirm Email must be off).');
  }
  throw new Error(signUpError.message);
}
