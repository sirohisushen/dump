import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Button } from '../components/Button';
import { supabase } from '../lib/supabase';

/**
 * Signed-in home. Phase 3 turns this into the groups list;
 * for now it handles display-name onboarding and session proof.
 */
export function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      setUser(data.user);
      if (data.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('display_name')
          .eq('id', data.user.id)
          .single();
        setDisplayName(profile?.display_name ?? '');
      }
      setLoading(false);
    });
  }, []);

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
      <header className="flex h-14 items-center justify-between">
        <span className="text-lg font-black tracking-tight">
          dump<span className="text-magenta">.</span>
        </span>
        <button
          onClick={signOut}
          className="no-select px-2 py-1 text-sm text-muted"
        >
          Sign out
        </button>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        <h1 className="text-2xl font-black tracking-tight">Hey {displayName}</h1>
        <p className="max-w-72 text-[0.95rem] text-muted">
          Groups are coming next. This screen becomes your hangouts list.
        </p>
      </main>
    </div>
  );
}
