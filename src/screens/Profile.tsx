import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { Button } from '../components/Button';
import { supabase } from '../lib/supabase';
import { listMyGroups } from '../lib/groups';
import {
  avatarUrl,
  getProfile,
  updateDisplayName,
  uploadAvatar,
  type Profile,
} from '../lib/profile';

/** Your identity: avatar, name, stats, sign out. */
export function Profile() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stats, setStats] = useState<{ groups: number; dumps: number } | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      setUser(data.user);
      if (!data.user) return;
      const [profile, groups] = await Promise.all([
        getProfile(data.user.id),
        listMyGroups().catch(() => []),
      ]);
      setProfile(profile);
      setNameDraft(profile?.displayName ?? '');
      const { count } = await supabase
        .from('media')
        .select('id', { count: 'exact', head: true })
        .eq('owner_id', data.user.id);
      setStats({ groups: groups.length, dumps: count ?? 0 });
    });
  }, []);

  async function saveName() {
    if (!user || !nameDraft.trim()) return;
    setSavingName(true);
    try {
      await updateDisplayName(user.id, nameDraft.trim().slice(0, 30));
      setProfile((p) => (p ? { ...p, displayName: nameDraft.trim().slice(0, 30) } : p));
    } catch {
      setError('Could not save name.');
    } finally {
      setSavingName(false);
    }
  }

  async function changeAvatar(file: File | undefined) {
    if (!file || !user) return;
    setUploading(true);
    setError(null);
    try {
      const path = await uploadAvatar(file, user.id);
      setProfile((p) => (p ? { ...p, avatarPath: path } : p));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update photo.');
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    navigate('/');
  }

  const url = avatarUrl(profile?.avatarPath ?? null);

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

      <main className="flex flex-1 flex-col items-center pt-4">
        {/* avatar */}
        <button
          onClick={() => fileInput.current?.click()}
          disabled={uploading}
          className="no-select group relative"
          aria-label="Change profile photo"
        >
          {url ? (
            <img
              src={url}
              alt=""
              className={`size-28 rounded-full object-cover transition ${uploading ? 'opacity-50' : ''}`}
            />
          ) : (
            <span
              className={`grid size-28 place-items-center rounded-full bg-magenta text-3xl font-black text-white transition ${
                uploading ? 'opacity-50' : ''
              }`}
            >
              {(profile?.displayName || '?').charAt(0).toUpperCase()}
            </span>
          )}
          <span className="absolute -bottom-1 -right-1 grid size-9 place-items-center rounded-full border-2 border-ink bg-card text-base">
            {uploading ? '…' : '📷'}
          </span>
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => changeAvatar(e.target.files?.[0])}
        />

        {/* name */}
        <div className="mt-6 w-full max-w-72 space-y-2">
          <label htmlFor="display-name" className="text-sm font-bold text-muted">
            Your name
          </label>
          <div className="flex gap-2">
            <input
              id="display-name"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={30}
              className="min-w-0 flex-1 rounded-2xl border border-line bg-card px-4 py-3 text-[0.95rem] outline-none focus:border-magenta"
            />
            <button
              onClick={saveName}
              disabled={savingName || !nameDraft.trim()}
              className="no-select rounded-2xl bg-magenta px-4 text-sm font-bold text-white transition active:scale-95 disabled:opacity-40"
            >
              {savingName ? '…' : 'Save'}
            </button>
          </div>
        </div>

        {/* stats */}
        {stats && (
          <div className="mt-6 grid w-full max-w-72 grid-cols-2 gap-3">
            <div className="rounded-card border border-line bg-card p-4 text-center">
              <p className="text-2xl font-black">{stats.groups}</p>
              <p className="text-xs text-muted">{stats.groups === 1 ? 'group' : 'groups'}</p>
            </div>
            <div className="rounded-card border border-line bg-card p-4 text-center">
              <p className="text-2xl font-black">{stats.dumps}</p>
              <p className="text-xs text-muted">{stats.dumps === 1 ? 'dump' : 'dumps'}</p>
            </div>
          </div>
        )}

        {error && <p className="mt-4 text-sm text-coral">{error}</p>}
      </main>

      <footer className="space-y-3 pb-24">
        {user?.is_anonymous ? (
          <Button onClick={() => supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo: window.location.origin } }).catch(() => {})}>
            Sign up with Google
          </Button>
        ) : (
          <Button variant="ghost" onClick={signOut}>
            Sign out
          </Button>
        )}
        <p className="text-center text-[0.65rem] text-muted">
          <Link to="/review" className="underline">review</Link>
          {' · '}
          <Link to="/privacy" className="underline">privacy</Link>
          {' · '}
          <Link to="/terms" className="underline">terms</Link>
        </p>
      </footer>
    </div>
  );
}
