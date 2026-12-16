import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { supabase } from '../lib/supabase';
import { signInWithPhone } from '../lib/session';

/** Sign-in screen: phone (no verification, test mode) or Google. */
export function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phone, setPhone] = useState('');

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

  async function phoneSignIn() {
    setBusy(true);
    setError(null);
    try {
      await signInWithPhone(phone);
      navigate(redirectTo === window.location.origin ? '/' : redirectTo, { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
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
          Drop your number to make it yours — every hangout you join is saved
          here.
        </p>
      </main>

      <footer className="space-y-3 pb-2">
        {error && (
          <p className="rounded-xl bg-card px-4 py-3 text-sm text-coral">{error}</p>
        )}

        <div className="flex items-center gap-2">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, '').slice(0, 15))}
            onKeyDown={(e) => e.key === 'Enter' && phone.trim() && void phoneSignIn()}
            inputMode="tel"
            autoComplete="tel"
            placeholder="your phone number"
            aria-label="Phone number"
            className="min-w-0 flex-1 rounded-full border border-line bg-card px-5 py-3.5 text-[0.95rem] outline-none placeholder:text-muted focus:border-magenta"
          />
          <button
            onClick={() => void phoneSignIn()}
            disabled={busy || phone.replace(/\D/g, '').length < 7}
            aria-label="Continue with phone"
            className="no-select grid size-12 shrink-0 place-items-center rounded-full bg-magenta text-white transition active:scale-90 disabled:opacity-40"
          >
            →
          </button>
        </div>

        <div className="flex items-center gap-3 py-1">
          <span className="h-px flex-1 bg-line" />
          <span className="text-[0.65rem] font-bold uppercase tracking-widest text-muted">
            or
          </span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <Button variant="ghost" onClick={signInWithGoogle} disabled={busy}>
          {busy ? 'Opening Google…' : 'Continue with Google'}
        </Button>

        <p className="text-center text-[0.65rem] leading-relaxed text-muted">
          test mode — no verification yet, so use your real number and keep it
          kind.
          <br />
          By continuing you agree to keep it respectful. Be kind, dump freely.
        </p>
      </footer>
    </div>
  );
}
