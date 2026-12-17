import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { Button } from '../components/Button';
import { supabase } from '../lib/supabase';
import { listMyGroups } from '../lib/groups';
import { purgeImageCache, isInstalled, onInstallStateChange, promptInstall } from '../lib/pwa';
import { InstallGuideSheet } from '../components/InstallGuideSheet';
import { applyTheme, getThemeId, THEMES } from '../lib/theme';
import { haptic } from '../lib/haptics';
import {
  avatarUrl,
  dicebearUrl,
  encodeDiceSpec,
  getProfile,
  parseDiceSpec,
  setAvatarSpec,
  updateDisplayName,
  uploadAvatar,
  type DiceSpec,
  type Profile,
} from '../lib/profile';
import { AvatarMaker } from '../components/AvatarMaker';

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
  const [spec, setSpec] = useState<DiceSpec | null>(null); // live avatar-maker pick
  const [savedSpec, setSavedSpec] = useState<DiceSpec | null>(null); // last saved pick
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [themeId, setThemeId] = useState(getThemeId);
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
      const defaultSpec: DiceSpec = { style: 'adventurer', seed: data.user.id };
      const current = parseDiceSpec(profile?.avatarPath);
      setSpec(current ?? defaultSpec);
      setSavedSpec(current ?? defaultSpec);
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

  async function saveAvatarSpec() {
    if (!user || !spec) return;
    setSavingAvatar(true);
    try {
      const path = await setAvatarSpec(user.id, spec);
      setProfile((p) => (p ? { ...p, avatarPath: path } : p));
      setSavedSpec(spec);
    } catch {
      setError('Could not save avatar.');
    } finally {
      setSavingAvatar(false);
    }
  }

  async function signOut() {
    // privacy: drop cached album photos before the session ends
    await purgeImageCache();
    await supabase.auth.signOut();
    navigate('/');
  }

  // ---- install app (fallback for users who dismissed the banner) ----
  const [showInstall, setShowInstall] = useState(() => !isInstalled());
  const [installSheet, setInstallSheet] = useState(false);
  useEffect(
    () =>
      onInstallStateChange(() => {
        // hide the item the moment the app is installed
        setShowInstall(!isInstalled());
      }),
    [],
  );
  async function installApp() {
    const outcome = await promptInstall();
    if (outcome === 'unavailable') setInstallSheet(true); // iOS or no prompt event
  }

  const uploadedUrl = avatarUrl(profile?.avatarPath ?? null);
  const shownAvatar = uploadedUrl ?? (spec ? dicebearUrl(spec.style, spec.seed, spec) : null);
  const avatarDirty =
    !!spec && !!savedSpec && encodeDiceSpec(spec) !== encodeDiceSpec(savedSpec);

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
          {shownAvatar ? (
            <img
              src={shownAvatar}
              alt=""
              className={`size-28 rounded-full object-cover transition ${uploading ? 'opacity-50' : ''}`}
            />
          ) : (
            <span
              className={`grid size-28 place-items-center rounded-full bg-magenta text-3xl font-black text-on-accent transition ${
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
        {uploadedUrl && (
          <button
            onClick={saveAvatarSpec}
            className="no-select mt-2 text-xs font-bold text-muted underline transition active:scale-95"
          >
            use my dicebear instead
          </button>
        )}

        {/* avatar maker */}
        {spec && (
          <div className="mt-5 flex w-full max-w-80 flex-col items-center">
            <AvatarMaker spec={spec} onChange={setSpec} />
            {avatarDirty && (
              <button
                onClick={saveAvatarSpec}
                disabled={savingAvatar}
                className="no-select mt-3 w-full max-w-80 rounded-2xl bg-magenta py-2.5 text-sm font-bold text-on-accent transition active:scale-95 disabled:opacity-40"
              >
                {savingAvatar ? 'Saving…' : 'Save avatar'}
              </button>
            )}
          </div>
        )}

        {/* theme */}
        <div className="mt-4 w-full max-w-72 rounded-card border border-line bg-card p-4">
          <p className="mb-3 text-[0.65rem] font-black uppercase tracking-[0.2em] text-muted">
            Theme
          </p>
          <div className="flex flex-wrap gap-2">
            {THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  haptic.light();
                  setThemeId(t.id);
                  applyTheme(t.id);
                }}
                className={`no-select flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                  themeId === t.id ? 'bg-magenta/15 text-paper ring-2 ring-magenta' : 'bg-ink text-muted ring-1 ring-line'
                }`}
              >
                <span
                  className="size-3.5 rounded-full ring-1 ring-line"
                  style={{ background: t.swatch[2] }}
                />
                {t.name}
              </button>
            ))}
          </div>
        </div>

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
              className="no-select rounded-2xl bg-magenta px-4 text-sm font-bold text-on-accent transition active:scale-95 disabled:opacity-40"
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
        {/* fallback entry point for users who dismissed the banner */}
        {showInstall && (
          <Button variant="ghost" onClick={installApp}>
            Install app
          </Button>
        )}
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
      {installSheet && <InstallGuideSheet onClose={() => setInstallSheet(false)} />}
    </div>
  );
}
