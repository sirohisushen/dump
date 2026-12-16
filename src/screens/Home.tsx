import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { Button } from '../components/Button';
import { supabase } from '../lib/supabase';
import { listMyGroups, type GroupSummary } from '../lib/groups';
import { avatarUrl, getProfile, type Profile } from '../lib/profile';
import { thumbUrl, posterUrl, type MediaItem } from '../lib/media';
import { timeAgo } from '../lib/comments';
import { isGuest, signUpWithGoogle } from '../lib/session';

/** Signed-in home (includes guests): your hangouts on a shelf. */
export function Home() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [covers, setCovers] = useState<Record<string, { items: MediaItem[]; latest: string | null }>>({});
  const [nameDraft, setNameDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      setUser(data.user);
      if (data.user) {
        const [profile, groups] = await Promise.all([
          getProfile(data.user.id),
          listMyGroups().catch(() => []),
        ]);
        setProfile(profile);
        setGroups(groups);

        // cover strip: latest 3 items per group, one query
        if (groups.length > 0) {
          const { data: mediaRows } = await supabase
            .from('media')
            .select('id, group_id, path, poster_path, kind, width, height, created_at')
            .in(
              'group_id',
              groups.map((g) => g.id),
            )
            .order('created_at', { ascending: false })
            .limit(300);

          const byGroup: Record<string, { items: MediaItem[]; latest: string | null }> = {};
          for (const row of mediaRows ?? []) {
            const g = (byGroup[row.group_id] ??= { items: [], latest: null });
            if (g.items.length < 3) {
              g.items.push({
                id: row.id,
                groupId: row.group_id,
                ownerId: '',
                path: row.path,
                posterPath: row.poster_path,
                mimeType: '',
                kind: row.kind,
                sizeBytes: null,
                width: row.width,
                height: row.height,
                originalName: null,
                createdAt: row.created_at,
              });
            }
            if (!g.latest) g.latest = row.created_at;
          }
          setCovers(byGroup);
        }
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
    if (!error) setProfile((p) => (p ? { ...p, displayName: nameDraft.trim().slice(0, 30) } : p));
  }

  const guest = isGuest(user);

  if (loading) return <p className="grid min-h-dvh place-items-center text-muted">Loading…</p>;

  // First sign-in: pick a display name (profile row is auto-created by trigger)
  if (profile && profile.displayName === '') {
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
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between bg-ink/85 backdrop-blur-lg">
        <span className="text-lg font-black tracking-tight">
          dump<span className="text-magenta">.</span>
        </span>
        <button
          onClick={() => navigate('/profile')}
          aria-label="Your profile"
          className="no-select transition active:scale-95"
        >
          {avatarUrl(profile?.avatarPath ?? null) ? (
            <img
              src={avatarUrl(profile?.avatarPath ?? null) ?? ''}
              alt=""
              className="size-9 rounded-full border border-line object-cover"
            />
          ) : (
            <span className="grid size-9 place-items-center rounded-full bg-magenta text-sm font-black text-white">
              {(profile?.displayName || '?').charAt(0).toUpperCase()}
            </span>
          )}
        </button>
      </header>

      {guest && (
        <p className="mb-2 mt-3 rounded-card border border-line bg-card px-4 py-3 text-sm text-muted">
          You&apos;re a <span className="font-bold text-paper">guest</span>. Sign up
          with Google to keep your groups and create your own.
        </p>
      )}

      <main className="flex-1 pt-2">
        <h1 className="text-3xl font-black tracking-tight">
          hey {profile?.displayName ?? 'there'}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {groups.length === 0
            ? 'Your hangouts live here. Start the first one.'
            : `${groups.length} ${groups.length === 1 ? 'hangout' : 'hangouts'}`}
        </p>

        <ul className="mt-5 space-y-3 pb-4">
          {groups.map((g) => {
            const cover = covers[g.id];
            return (
              <li key={g.id}>
                <button
                  onClick={() => navigate(`/g/${g.id}`)}
                  className="w-full rounded-card border border-line bg-card p-3 text-left transition active:scale-[0.98]"
                >
                  {/* cover strip */}
                  <div className="flex h-20 gap-1.5">
                    {cover && cover.items.length > 0 ? (
                      cover.items.map((item) => {
                        const src = item.kind === 'video' ? posterUrl(item) : thumbUrl(item, 320);
                        return src ? (
                          <img
                            key={item.id}
                            src={src}
                            alt=""
                            loading="lazy"
                            className="h-full min-w-0 flex-1 rounded-xl object-cover"
                          />
                        ) : null;
                      })
                    ) : (
                      <div className="grid h-full w-full place-items-center rounded-xl border border-dashed border-line text-xs text-muted">
                        empty — be the first
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3 px-1">
                    <span className="truncate font-bold">{g.name}</span>
                    <span className="shrink-0 rounded-full bg-magenta-tint px-2.5 py-0.5 text-xs font-bold text-magenta">
                      {g.role === 'owner' ? 'owner' : g.role}
                    </span>
                  </div>
                  <p className="mt-0.5 px-1 text-xs text-muted">
                    {g.mediaCount} {g.mediaCount === 1 ? 'item' : 'items'} ·{' '}
                    {g.membersCount} {g.membersCount === 1 ? 'person' : 'people'}
                    {cover?.latest ? ` · last dump ${timeAgo(cover.latest)}` : ''}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      </main>

      <footer className="pb-2">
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
