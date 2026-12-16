import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { supabase } from '../lib/supabase';

/** Google sign-in. OAuth redirect flow — Supabase handles the callback. */
export function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // If the user hit an invite link first, send them back there after sign-in.
  const redirectTo =
    (location.state as { redirectTo?: string } | null)?.redirectTo ??
    window.location.origin;

  async function signInWithGoogle() {
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });
    // A successful call navigates away to Google. If we're still here, it failed.
    if (error) {
      setError(error.message);
      setBusy(false);
    }
  }

  return (
    <div className="safe-top safe-bottom flex min-h-dvh flex-col px-6">
      <header className="flex h-14 items-center">
        <button
          onClick={() => navigate(-1)}
          className="no-select -ml-2 px-2 py-1 text-[0.95rem] text-muted"
        >
          Back
        </button>
      </header>

      <main className="flex flex-1 flex-col justify-center gap-3">
        <h1 className="text-3xl font-black tracking-tight">You&apos;re in.</h1>
        <p className="text-[0.95rem] leading-relaxed text-muted">
          Sign in with Google — one tap and every hangout you join is saved
          here.
        </p>
      </main>

      <footer className="space-y-3 pb-2">
        {error && (
          <p className="rounded-xl bg-card px-4 py-3 text-sm text-coral">
            {error}
          </p>
        )}
        <Button onClick={signInWithGoogle} disabled={busy}>
          {busy ? 'Opening Google…' : 'Continue with Google'}
        </Button>
        <p className="text-center text-xs text-muted">
          By continuing you agree to keep it respectful. Be kind, dump freely.
        </p>
      </footer>
    </div>
  );
}
