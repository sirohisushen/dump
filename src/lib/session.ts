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
 * Sign in with a phone number, no verification. Signs in if the number was
 * used before, otherwise creates the account on the spot — carrying the
 * entered name onto the profile (only overwriting the untouched default)
 * and stashing name + contact email in user metadata for the dashboard.
 * Throws with a readable message on failure.
 */
export async function signInWithPhone(
  phone: string,
  name: string,
  email?: string,
): Promise<void> {
  const { email: alias, password } = phoneAlias(phone);
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) throw new Error('Enter a real phone number');
  const cleanName = name.trim().slice(0, 40);
  if (!cleanName) throw new Error('Add your name so the squad knows you');
  const cleanEmail = email?.trim() || undefined;

  // existing number? straight in (never overwrite an existing profile name)
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: alias,
    password,
  });
  if (!signInError) {
    await backfillName(digits, cleanName);
    return;
  }

  // otherwise create it (requires Confirm Email = OFF in Supabase Auth)
  const { error: signUpError } = await supabase.auth.signUp({
    email: alias,
    password,
    options: { data: { name: cleanName, contact_email: cleanEmail } },
  });
  if (!signUpError) {
    await setProfileName(cleanName);
    return;
  }

  if (signUpError.message.toLowerCase().includes('already')) {
    // created between our two calls — retry once
    const { error: retry } = await supabase.auth.signInWithPassword({
      email: alias,
      password,
    });
    if (!retry) {
      await backfillName(digits, cleanName);
      return;
    }
  }
  if (signUpError.message.toLowerCase().includes('confirm')) {
    throw new Error('Phone sign-in is not enabled yet (Confirm Email must be off).');
  }
  throw new Error(signUpError.message);
}

/** Set the profile name right after signup. */
async function setProfileName(name: string): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from('profiles').update({ display_name: name }).eq('id', user.id);
}

/**
 * After sign-in: if the profile still carries the untouched digits default,
 * upgrade it to the name the person just typed. Never clobbers real names.
 */
async function backfillName(digits: string, name: string): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const { data } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', user.id)
    .single();
  if ((data?.display_name as string | undefined) === digits) {
    await supabase.from('profiles').update({ display_name: name }).eq('id', user.id);
  }
}
