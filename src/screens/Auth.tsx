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
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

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
      await signInWithPhone(phone, name, email);
      navigate(redirectTo === window.location.origin ? '/' : redirectTo, { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      setBusy(false);
    }
  }

  const phoneOk = phone.replace(/\D/g, '').length >= 7;
  const nameOk = name.trim().length >= 2;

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
          Drop your number to make it yours, every hangout you join is saved
          here.
        </p>
      </main>

      <footer className="space-y-3 pb-2">
        {error && (
          <p className="rounded-xl bg-card px-4 py-3 text-sm text-coral">{error}</p>
        )}

        <div className="space-y-2">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s-]/g, '').slice(0, 15))}
            onKeyDown={(e) => e.key === 'Enter' && phoneOk && nameOk && void phoneSignIn()}
            inputMode="tel"
            autoComplete="tel"
            placeholder="phone number"
            aria-label="Phone number"
            className="w-full rounded-2xl border border-line bg-card px-5 py-3.5 text-[0.95rem] outline-none placeholder:text-muted focus:border-magenta"
          />
          <input
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 40))}
            onKeyDown={(e) => e.key === 'Enter' && phoneOk && nameOk && void phoneSignIn()}
            autoComplete="name"
            placeholder="your name"
            aria-label="Name"
            className="w-full rounded-2xl border border-line bg-card px-5 py-3.5 text-[0.95rem] outline-none placeholder:text-muted focus:border-magenta"
          />
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value.trim())}
            onKeyDown={(e) => e.key === 'Enter' && phoneOk && nameOk && void phoneSignIn()}
            inputMode="email"
            autoComplete="email"
            placeholder="email (optional)"
            aria-label="Email, optional"
            className="w-full rounded-2xl border border-line bg-card px-5 py-3.5 text-[0.95rem] outline-none placeholder:text-muted focus:border-magenta"
          />
        </div>

        <button
          onClick={() => void phoneSignIn()}
          disabled={busy || !phoneOk || !nameOk}
          className="no-select w-full rounded-full bg-magenta py-3.5 text-base font-black text-on-accent transition active:scale-[0.98] disabled:opacity-40"
        >
          {busy ? 'getting you in…' : 'start dumping →'}
        </button>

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
          test mode, no verification yet, so use your real number and keep it
          kind.
          <br />
          By continuing you agree to keep it respectful. Be kind, dump freely.
        </p>
      </footer>
    </div>
  );
}
