import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import {
  getGroupWithMembership,
  joinGroup,
  type GroupDetail,
  type GroupRole,
} from '../lib/groups';
import { ensureSession, isGuest, signUpWithGoogle } from '../lib/session';

type EntryState =
  | { status: 'loading' }
  | { status: 'invalid' }
  | { status: 'pin'; group: GroupDetail }
  | { status: 'member'; group: GroupDetail; role: GroupRole; guest: boolean }
  | { status: 'error'; message: string; needsSignIn: boolean };

/**
 * /g/:id — opening the invite IS joining:
 * no session → silently become a guest (anonymous user) → PIN if the group
 * has one → member. Signed-up users join as themselves; guests can sign up
 * right on the page later without losing anything.
 */
export function GroupEntry() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState<EntryState>({ status: 'loading' });

  const load = useCallback(async () => {
    setState({ status: 'loading' });

    const user = await ensureSession();
    if (!user) {
      setState({
        status: 'error',
        message: 'Guest sessions are unavailable. Sign in with Google to open this invite.',
        needsSignIn: true,
      });
      return;
    }

    const result = await getGroupWithMembership(id).catch(() => null);
    if (!result) {
      setState({ status: 'invalid' });
      return;
    }

    if (result.role) {
      setState({
        status: 'member',
        group: result.group,
        role: result.role,
        guest: isGuest(user),
      });
      return;
    }

    // Groups that disallow guests need a real account before joining.
    if (!result.group.allowGuests && isGuest(user)) {
      setState({
        status: 'error',
        message: 'This group is for signed-up members only. Sign in with Google to join.',
        needsSignIn: true,
      });
      return;
    }

    if (result.group.hasPin) {
      setState({ status: 'pin', group: result.group });
      return;
    }

    // No PIN: opening the link joins the group.
    try {
      await joinGroup(id, null, 'member');
      setState({
        status: 'member',
        group: result.group,
        role: 'member',
        guest: isGuest(user),
      });
    } catch (e) {
      setState({
        status: 'error',
        message: e instanceof Error ? e.message : 'Could not join this group',
        needsSignIn: false,
      });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handlePinJoin(pin: string) {
    try {
      await joinGroup(id, pin, 'member');
      await load();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not join';
      throw new Error(message.includes('pin') ? 'Wrong PIN' : message);
    }
  }

  switch (state.status) {
    case 'loading':
      return <p className="grid min-h-dvh place-items-center text-muted">Opening…</p>;
    case 'invalid':
      return (
        <MessageScreen
          title="This link is dead"
          body="Either the group was deleted or the link is wrong. Ask for a fresh invite."
          action={{ label: 'Go home', onClick: () => (window.location.href = '/') }}
        />
      );
    case 'error':
      return (
        <MessageScreen
          title="Hmm"
          body={state.message}
          action={
            state.needsSignIn
              ? {
                  label: 'Sign in with Google',
                  // keep the invite destination for after sign-in
                  onClick: () => navigate('/auth', { state: { redirectTo: `/g/${id}` } }),
                }
              : { label: 'Go home', onClick: () => navigate('/') }
          }
        />
      );
    case 'pin':
      return <PinScreen group={state.group} onJoin={handlePinJoin} />;
    case 'member':
      return <Gallery group={state.group} guest={state.guest} />;
  }
}

function MessageScreen({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action: { label: string; onClick: () => void };
}) {
  return (
    <div className="safe-top safe-bottom flex min-h-dvh flex-col px-6">
      <main className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <h1 className="text-3xl font-black tracking-tight">{title}</h1>
        <p className="max-w-72 text-[0.95rem] text-muted">{body}</p>
      </main>
      <footer className="pb-2">
        <Button onClick={action.onClick}>{action.label}</Button>
      </footer>
    </div>
  );
}

function PinScreen({ group, onJoin }: { group: GroupDetail; onJoin: (pin: string) => Promise<void> }) {
  const navigate = useNavigate();
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (pin.length !== 4 || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onJoin(pin);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Wrong PIN');
      setBusy(false);
    }
  }

  return (
    <div className="safe-top safe-bottom flex min-h-dvh flex-col px-6">
      <header className="flex h-14 items-center">
        <button
          onClick={() => navigate('/')}
          className="no-select -ml-2 px-2 py-1 text-[0.95rem] text-muted"
        >
          Home
        </button>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
        <div className="grid size-20 place-items-center rounded-[1.5rem] bg-magenta text-3xl font-black text-white">
          {group.name.charAt(0).toUpperCase()}
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-black tracking-tight">{group.name}</h1>
          <p className="text-[0.95rem] text-muted">Enter the PIN to join</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="w-full max-w-60 space-y-3"
        >
          <input
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            autoComplete="off"
            placeholder="••••"
            aria-label="Group PIN"
            className="w-full rounded-2xl border border-line bg-card px-5 py-3.5 text-center text-2xl font-black tracking-[0.5em] outline-none placeholder:tracking-[0.5em] placeholder:text-muted focus:border-magenta"
          />
          {error && <p className="text-sm text-coral">{error}</p>}
          <Button type="submit" disabled={busy || pin.length !== 4}>
            {busy ? 'Joining…' : 'Join'}
          </Button>
        </form>
      </main>
    </div>
  );
}

function Gallery({ group, guest }: { group: GroupDetail; guest: boolean }) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [linked, setLinked] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  async function share() {
    const url = `${window.location.origin}/g/${group.id}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: group.name, url });
        return;
      } catch {
        /* user dismissed — fall through */
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function signUp() {
    try {
      await signUpWithGoogle();
      setLinked(true); // in case the redirect is blocked, show feedback
    } catch {
      setErrorBanner('Could not start Google sign-up. Try again.');
    }
  }

  return (
    <div className="safe-top safe-bottom flex min-h-dvh flex-col px-6">
      <header className="flex h-14 items-center justify-between">
        <button
          onClick={() => navigate('/')}
          className="no-select -ml-2 px-2 py-1 text-[0.95rem] text-muted"
        >
          Home
        </button>
        <button onClick={share} className="no-select px-2 py-1 text-sm font-bold text-magenta">
          {copied ? 'Link copied' : 'Invite'}
        </button>
      </header>

      {guest && !linked && (
        <div className="mb-2 flex items-center justify-between gap-3 rounded-card border border-line bg-card px-4 py-3">
          <p className="text-sm text-muted">
            You&apos;re a <span className="font-bold text-paper">guest</span> here.
          </p>
          <button
            onClick={signUp}
            className="no-select shrink-0 text-sm font-bold text-magenta"
          >
            Sign up
          </button>
        </div>
      )}
      {errorBanner && (
        <p className="mb-2 rounded-xl bg-card px-4 py-3 text-sm text-coral">{errorBanner}</p>
      )}

      <main className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <div className="grid size-20 place-items-center rounded-[1.5rem] bg-magenta text-3xl font-black text-white">
          {group.name.charAt(0).toUpperCase()}
        </div>
        <h1 className="text-2xl font-black tracking-tight">{group.name}</h1>
        <div className="max-w-64 rounded-card border border-dashed border-line px-6 py-8">
          <p className="font-bold">Nothing here yet</p>
          <p className="mt-1 text-sm text-muted">
            Photos and videos land here. Uploads are next.
          </p>
        </div>
      </main>
    </div>
  );
}
