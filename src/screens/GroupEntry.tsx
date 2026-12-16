import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import {
  getGroupWithMembership,
  joinGroup,
  type GroupDetail,
  type GroupRole,
} from '../lib/groups';

/**
 * Entry point for /g/:id. Decides between the gallery (already a member)
 * and the join flow (has the link but not a member yet).
 */
export function GroupEntry() {
  const { id = '' } = useParams();
  const [state, setState] = useState<
    | { status: 'loading' }
    | { status: 'invalid' }
    | { status: 'member'; group: GroupDetail; role: GroupRole }
    | { status: 'join'; group: GroupDetail }
  >({ status: 'loading' });

  async function refresh() {
    const result = await getGroupWithMembership(id).catch(() => null);
    if (!result) {
      setState({ status: 'invalid' });
    } else if (result.role) {
      setState({ status: 'member', group: result.group, role: result.role });
    } else {
      setState({ status: 'join', group: result.group });
    }
  }

  useEffect(() => {
    setState({ status: 'loading' });
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (state.status === 'loading') {
    return <p className="grid min-h-dvh place-items-center text-muted">Loading…</p>;
  }

  if (state.status === 'invalid') {
    return (
      <div className="safe-top safe-bottom flex min-h-dvh flex-col px-6">
        <main className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <h1 className="text-3xl font-black tracking-tight">This link is dead</h1>
          <p className="max-w-72 text-[0.95rem] text-muted">
            Either the group was deleted or the link is wrong. Ask for a fresh
            invite.
          </p>
        </main>
        <footer className="pb-2">
          <Button onClick={() => (window.location.href = '/')}>Go home</Button>
        </footer>
      </div>
    );
  }

  if (state.status === 'member') {
    return <Gallery group={state.group} />;
  }

  return <JoinFlow group={state.group} onJoined={refresh} />;
}

/** Invite screen: shows the group, asks for the PIN if there is one, then join. */
function JoinFlow({ group, onJoined }: { group: GroupDetail; onJoined: () => void }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const asGuest = searchParams.get('mode') === 'guest';

  async function handleJoin() {
    setBusy(true);
    setError(null);
    try {
      await joinGroup(group.id, group.hasPin ? pin : null, asGuest ? 'guest' : 'member');
      onJoined();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not join';
      setError(message.includes('pin') ? 'Wrong PIN' : message);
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
          <p className="text-[0.95rem] text-muted">
            {asGuest
              ? 'You can view and download, but not add.'
              : 'You were invited to dump your photos and videos here.'}
          </p>
        </div>

        {group.hasPin && (
          <div className="w-full max-w-60 space-y-2">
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
            <p className="text-xs text-muted">Ask the host for the 4-digit PIN</p>
          </div>
        )}

        {error && (
          <p className="rounded-xl bg-card px-4 py-3 text-sm text-coral">{error}</p>
        )}
      </main>

      <footer className="space-y-3 pb-2">
        <Button
          onClick={handleJoin}
          disabled={busy || (group.hasPin && pin.length !== 4)}
        >
          {busy ? 'Joining…' : asGuest ? 'View group' : 'Join & start dumping'}
        </Button>
        {!asGuest && (
          <Button variant="ghost" onClick={() => navigate(`?mode=guest`)}>
            Join as guest
          </Button>
        )}
      </footer>
    </div>
  );
}

/** The group itself. Media grid + uploads arrive in the next phase. */
function Gallery({ group }: { group: GroupDetail }) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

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
