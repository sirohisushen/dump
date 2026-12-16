import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { Button } from '../components/Button';
import { supabase } from '../lib/supabase';
import { listMyGroups, type GroupSummary } from '../lib/groups';
import { isGuest, signUpWithGoogle } from '../lib/session';

/** Signed-in home (includes guests): your groups + create new. */
export function Home() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      setUser(data.user);
      if (data.user) {
        const [profileResult, groupsResult] = await Promise.all([
          supabase
            .from('profiles')
            .select('display_name')
            .eq('id', data.user.id)
            .single(),
          listMyGroups().catch(() => []),
        ]);
        setDisplayName(profileResult.data?.display_name ?? '');
        setGroups(groupsResult);
      }
      setLoading(false);
    });
  }, []);

  const guest = isGuest(user);

  async function saveName() {
    if (!user || !nameDraft.trim()) return;
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: nameDraft.trim().slice(0, 30) })
      .eq('id', user.id);
    setSaving(false);
    if (!error) setDisplayName(nameDraft.trim().slice(0, 30));
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  if (loading) return <p className="grid min-h-dvh place-items-center text-muted">Loading…</p>;

  // First sign-in: pick a display name (profile row is auto-created by trigger)
  if (displayName === '') {
    return (
      <div className="safe-top safe-bottom flex min-h-dvh flex-col px-6">
        <main className="flex flex-1 flex-col justify-center gap-3">
          <h1 className="text-3xl font-black tracking-tight">What should we call you?</h1>
          <p className="text-[0.95rem] text-muted">This is how friends see you in groups.</p>
          <input
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            maxLength={30}
            placeholder="e.g. Shane"
            className="mt-3 rounded-2xl border border-line bg-card px-5 py-3.5 text-[0.95rem] outline-none placeholder:text-muted focus:border-magenta"
          />
        </main>
        <footer className="pb-2">
          <Button onClick={saveName} disabled={saving || !nameDraft.trim()}>
            {saving ? 'Saving…' : 'Continue'}
          </Button>
        </footer>
      </div>
    );
  }

  return (
    <div className="safe-top safe-bottom flex min-h-dvh flex-col px-6">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-line bg-ink/85 px-1 backdrop-blur-lg">
        <span className="text-lg font-black tracking-tight">
          dump<span className="text-magenta">.</span>
        </span>
        {guest ? (
          <button
            onClick={() => signUpWithGoogle().catch(() => {})}
            className="no-select px-2 py-1 text-sm font-bold text-magenta"
          >
            Sign up
          </button>
        ) : (
          <button onClick={signOut} className="no-select px-2 py-1 text-sm text-muted">
            Sign out
          </button>
        )}
      </header>

      {guest && (
        <p className="mb-2 rounded-card border border-line bg-card px-4 py-3 text-sm text-muted">
          You&apos;re a <span className="font-bold text-paper">guest</span>. Sign up
          with Google to keep your groups and create your own.
        </p>
      )}

      <main className="flex-1 pt-2">
        <h1 className="text-3xl font-black tracking-tight">Hey {displayName}</h1>
        <p className="mt-1 text-sm text-muted">
          {groups.length === 0
            ? 'Your hangouts live here. Start the first one.'
            : `${groups.length} ${groups.length === 1 ? 'hangout' : 'hangouts'}`}
        </p>

        <ul className="mt-5 space-y-3">
          {groups.map((g) => (
            <li key={g.id}>
              <button
                onClick={() => navigate(`/g/${g.id}`)}
                className="w-full rounded-card border border-line bg-card p-4 text-left transition active:scale-[0.98]"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate font-bold">{g.name}</span>
                  <span className="shrink-0 rounded-full bg-magenta-tint px-2.5 py-0.5 text-xs font-bold text-magenta">
                    {g.role === 'owner' ? 'owner' : g.role}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {g.mediaCount} {g.mediaCount === 1 ? 'item' : 'items'}
                </p>
              </button>
            </li>
          ))}
        </ul>
      </main>

      <footer className="pb-2 pt-4">
        <Button
          onClick={() =>
            guest ? signUpWithGoogle().catch(() => {}) : navigate('/new')
          }
        >
          {guest ? 'Sign up to start a dump' : 'Start a new dump'}
        </Button>
      </footer>
    </div>
  );
}
