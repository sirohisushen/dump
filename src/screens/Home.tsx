import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { Button } from '../components/Button';
import { supabase } from '../lib/supabase';
import { listMyGroups, type GroupSummary } from '../lib/groups';
import { avatarFor, getProfile, type Profile } from '../lib/profile';
import { thumbUrl, posterUrl, type MediaItem } from '../lib/media';
import { isGuest } from '../lib/session';
import { Play } from 'lucide-react';
import { HomeStoryBubble, type StorySlide } from '../components/Stories';
import { Logo } from '../components/Logo';
import { Onboarding } from '../components/Onboarding';
import { DemoTile } from './DemoGroup';
import { InstallBanner } from '../components/InstallBanner';

// ---------- die-cut stickers (baseuikit: white frame, tilt) ----------

type Sticker =
  | { kind: 'label'; text: string }
  | { kind: 'poster'; name: string; avatar: string; emoji: string }
  | { kind: 'emoji'; emoji: string; count: number }
  | { kind: 'none' };

const POSTER_EMOJIS = ['🤙', '💀', '🔥', '👀', '📸', '💅', '🗣️', '🐐'];
const TILTS = [-6, -4, -2, 2, 4, 6];
// die-cut stamps live on a top corner, safely inside the tile (baseuikit)
const SPOTS = [
  { top: '8px', left: '8px' },
  { top: '8px', right: '8px' },
];
// random die-cut colorways per load
const COLORWAYS = [
  'bg-paper text-ink',
  'bg-magenta text-on-accent',
  'bg-coral text-white',
  'bg-blush text-ink',
  'bg-white text-ink',
  'bg-ink text-paper',
];

function StickerBadge({ sticker, seed }: { sticker: Sticker; seed: number }) {
  if (sticker.kind === 'none') return null;
  const tilt = TILTS[seed % TILTS.length];
  const spot = SPOTS[(seed >> 1) % SPOTS.length];
  const colorway = COLORWAYS[(seed >> 2) % COLORWAYS.length] ?? 'bg-paper text-ink';
  return (
    <span
      className={`absolute z-10 flex max-w-[72%] items-center gap-1 rounded-full border-2 px-1.5 py-0.5 text-[0.52rem] font-black uppercase tracking-wide shadow-[0_3px_12px_rgba(0,0,0,0.45)] ${colorway} ${
        colorway.includes('bg-white') ? 'border-magenta' : 'border-white'
      }`}
      style={{ transform: `rotate(${tilt}deg)`, ...spot }}
    >
      {sticker.kind === 'label' && <span className="truncate">{sticker.text}</span>}
      {sticker.kind === 'emoji' && (
        <>
          {sticker.emoji}
          <span className="opacity-60">×{sticker.count}</span>
        </>
      )}
      {sticker.kind === 'poster' && (
        <>
          <img src={sticker.avatar} alt="" className="size-3.5 shrink-0 rounded-full object-cover" />
          <span className="truncate">{sticker.name.split(' ')[0]}</span>
          <span>{sticker.emoji}</span>
        </>
      )}
    </span>
  );
}

// ---------- data (cache-first live refresh) ----------

type Tile = { items: MediaItem[]; sticker: Sticker };
type HomeData = {
  profile: Profile | null;
  groups: GroupSummary[];
  tiles: Record<string, Tile>;
  slides: StorySlide[];
  roll: number; // random per fetch — drives tilt/spot/colorway
};

// in-memory cache: remounts paint instantly, then revalidate in the background
let cache: HomeData | null = null;

const EXTRA_LABELS = [
  'GOATED 🐐',
  'NO NOTES 🧏',
  'ART 🎨',
  'PEAK 🤌',
  'ARCHIVED 🗃️',
  'CINEMA 🍿',
  'MAYHEM 😈',
  'CORE MEMORY 🧠',
  'CANON EVENT 📸',
  '10/10 ⭐',
];

async function fetchHomeData(user: User): Promise<HomeData> {
  const [profile, groups] = await Promise.all([
    getProfile(user.id),
    listMyGroups().catch(() => []),
  ]);

  const tiles: Record<string, Tile> = {};
  // hoisted so the stories pass below can reuse the same fetch
  let mediaRows: // eslint-disable-next-line @typescript-eslint/no-explicit-any
    | any[]
    | null = null;
  if (groups.length > 0) {
    const ids = groups.map((g) => g.id);

    const [{ data: mr }, { data: reactionRows }] = await Promise.all([
      supabase
        .from('media')
        .select('id, group_id, owner_id, path, poster_path, kind, width, height, created_at')
        .in('group_id', ids)
        .order('created_at', { ascending: false })
        .limit(500),
      supabase
        .from('reactions')
        .select('emoji, media!inner(group_id)')
        .in('media.group_id', ids),
    ]);
    mediaRows = mr;

    type Agg = {
      items: MediaItem[];
      latest: string | null;
      owners: Set<string>;
      emojiCounts: Map<string, number>;
    };
    const agg: Record<string, Agg> = {};
    for (const row of mediaRows ?? []) {
      const a = (agg[row.group_id] ??= {
        items: [],
        latest: null,
        owners: new Set(),
        emojiCounts: new Map(),
      });
      if (a.items.length < 6) {
        a.items.push({
          id: row.id,
          groupId: row.group_id,
          ownerId: row.owner_id,
          path: row.path,
          posterPath: row.poster_path,
          mimeType: '',
          kind: row.kind,
          sizeBytes: null,
          width: row.width,
          height: row.height,
          caption: null,
          originalName: null,
          createdAt: row.created_at,
        });
      }
      if (!a.latest) a.latest = row.created_at;
      a.owners.add(row.owner_id);
    }
    for (const r of reactionRows ?? []) {
      const groupId = (r.media as unknown as { group_id: string } | null)?.group_id;
      const a = groupId ? agg[groupId] : undefined;
      if (a) a.emojiCounts.set(r.emoji, (a.emojiCounts.get(r.emoji) ?? 0) + 1);
    }

    const posterIds = Object.values(agg)
      .map((a) => a.items[0]?.ownerId)
      .filter((id): id is string => Boolean(id));
    const { data: profileRows } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_path')
      .in('id', posterIds.length > 0 ? posterIds : ['00000000-0000-0000-0000-000000000000']);
    const profilesById = new Map(
      (profileRows ?? []).map((p) => [
        p.id,
        { name: p.display_name as string, avatar: (p.avatar_path as string | null) ?? null },
      ]),
    );

    let seed = Math.floor(Math.random() * 97);
    for (const g of groups) {
      const a = agg[g.id];
      const items = a?.items ?? [];
      const latest = a?.latest ?? null;
      const fresh = latest ? Date.now() - new Date(latest).getTime() < 15 * 60 * 1000 : false;
      const certified =
        (a?.owners.size ?? 0) >= g.membersCount && g.mediaCount > 0 && g.membersCount > 1;
      const cooked = ((a?.emojiCounts.get('🖕') ?? 0) + (a?.emojiCounts.get('🤡') ?? 0)) >= 5;

      const seenKey = `dump:seen:${g.id}`;
      const seenAt = localStorage.getItem(seenKey);
      const unseen = seenAt
        ? items.filter((m) => new Date(m.createdAt).getTime() > new Date(seenAt).getTime()).length
        : 0;

      const options: Sticker[] = [];
      if (certified) options.push({ kind: 'label', text: 'CERTIFIED 🤙' });
      if (fresh) options.push({ kind: 'label', text: 'FRESH DROP' });
      if (cooked) options.push({ kind: 'label', text: 'COOKED 💀' });
      if (unseen > 0) options.push({ kind: 'label', text: `${unseen} UNSEEN 👀` });
      if (g.mediaCount > 0) {
        // every group can roll a silly label — keeps it random, not earned-only
        options.push({
          kind: 'label',
          text: EXTRA_LABELS[Math.floor(Math.random() * EXTRA_LABELS.length)] ?? '🤙',
        });
      }

      const topEmoji = [...(a?.emojiCounts.entries() ?? [])].sort((x, y) => y[1] - x[1])[0];
      if (topEmoji && topEmoji[1] >= 3) {
        options.push({ kind: 'emoji', emoji: topEmoji[0], count: topEmoji[1] });
      }

      const posterId = items[0]?.ownerId;
      const poster = posterId ? profilesById.get(posterId) : undefined;
      if (poster && !fresh) {
        options.push({
          kind: 'poster',
          name: poster.name,
          avatar: avatarFor(poster.avatar, posterId ?? 'shaka'),
          emoji: POSTER_EMOJIS[seed % POSTER_EMOJIS.length] ?? '🤙',
        });
      }

      seed = (seed * 31 + 17) % 997;
      const sticker: Sticker =
        options.length === 0 || Math.random() < 0.2
          ? { kind: 'none' }
          : (options[Math.floor(Math.random() * options.length)] ?? { kind: 'none' });

      tiles[g.id] = { items, sticker };
    }
  }

  // stories: what OTHERS dumped in your groups in the last 24h, newest first
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  const recentRows = (mediaRows ?? [])
    .filter(
      (r) =>
        r.owner_id !== user.id && new Date(r.created_at as string).getTime() >= cutoff,
    )
    .slice(0, 30);
  let slides: StorySlide[] = [];
  if (recentRows.length > 0) {
    const recentOwnerIds = [...new Set(recentRows.map((r) => r.owner_id as string))];
    const [{ data: recentProfiles }, { data: recentReactions }] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, display_name, avatar_path')
        .in('id', recentOwnerIds),
      supabase
        .from('reactions')
        .select('media_id, emoji')
        .in('media_id', recentRows.map((r) => r.id as string)),
    ]);
    const profById = new Map(
      (recentProfiles ?? []).map((p) => [
        p.id as string,
        { name: p.display_name as string, avatar: (p.avatar_path as string | null) ?? null },
      ]),
    );
    const countsByMedia = new Map<string, Map<string, number>>();
    for (const r of recentReactions ?? []) {
      const m = countsByMedia.get(r.media_id as string) ?? new Map<string, number>();
      m.set(r.emoji as string, (m.get(r.emoji as string) ?? 0) + 1);
      countsByMedia.set(r.media_id as string, m);
    }
    const groupNameById = new Map(groups.map((g) => [g.id, g.name]));
    slides = recentRows.map((row) => {
      const p = profById.get(row.owner_id as string);
      const rm = countsByMedia.get(row.id as string);
      return {
        item: {
          id: row.id,
          groupId: row.group_id,
          ownerId: row.owner_id,
          path: row.path,
          posterPath: row.poster_path,
          mimeType: '',
          kind: row.kind,
          sizeBytes: null,
          width: row.width,
          height: row.height,
          caption: null,
          originalName: null,
          createdAt: row.created_at,
        } as MediaItem,
        ownerName: p?.name ?? 'someone',
        ownerAvatar: p?.avatar ?? null,
        groupName: groupNameById.get(row.group_id) ?? null,
        reactions: rm
          ? [...rm.entries()].sort((a, b) => b[1] - a[1]).map(([emoji, count]) => ({ emoji, count }))
          : [],
      };
    });
  }

  return { profile, groups, tiles, slides, roll: Math.floor(Math.random() * 997) };
}

// ---------- screen ----------

/** Signed-in home (includes guests): your hangouts as a sticker-covered tile grid. */
export function Home() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<HomeData | null>(cache);
  const [nameDraft, setNameDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!cache);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async (u: User) => {
    const fresh = await fetchHomeData(u).catch(() => null);
    if (fresh) {
      cache = fresh;
      setData(fresh);
    }
  }, []);

  // initial load: paint the cache instantly, revalidate quietly
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user: u } }) => {
      setUser(u);
      if (!u) {
        setLoading(false);
        return;
      }
      await refresh(u);
      setLoading(false);
    });
  }, [refresh]);

  // live refresh: new dumps / reactions anywhere in your groups update the shelf
  const groupIds = data?.groups.map((g) => g.id) ?? [];
  const groupKey = groupIds.join(',');
  useEffect(() => {
    if (!user || groupIds.length === 0) return;

    const scheduleRefresh = () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(() => refresh(user), 1000);
    };

    const channel = supabase.channel(`home:${user.id}`);
    for (const id of groupIds) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'media', filter: `group_id=eq.${id}` },
        scheduleRefresh,
      );
    }
    channel.on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'reactions' },
      scheduleRefresh,
    );
    channel.subscribe();

    return () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, groupKey, refresh]);

  const profile = data?.profile ?? null;
  const groups = data?.groups ?? [];
  const tiles = data?.tiles ?? {};

  /** tap the subtitle: instant client-side sticker shuffle, no fetch */
  function rerollStickers() {
    setData((d) => {
      if (!d) return d;
      const tiles: Record<string, Tile> = {};
      for (const [id, tile] of Object.entries(d.tiles)) {
        const pool: Sticker[] = [{ kind: 'none' }];
        for (const text of EXTRA_LABELS) pool.push({ kind: 'label', text });
        pool.push({
          kind: 'emoji',
          emoji: POSTER_EMOJIS[Math.floor(Math.random() * POSTER_EMOJIS.length)] ?? '🤙',
          count: 2 + Math.floor(Math.random() * 9),
        });
        tiles[id] = { ...tile, sticker: pool[Math.floor(Math.random() * pool.length)] ?? { kind: 'none' } };
      }
      return { ...d, tiles, roll: Math.floor(Math.random() * 997) };
    });
  }

  async function saveName() {
    if (!user || !nameDraft.trim()) return;
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: nameDraft.trim().slice(0, 30) })
      .eq('id', user.id);
    setSaving(false);
    if (!error && user) {
      cache = null; // next paint refetches
      await refresh(user);
    }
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
    <div className="safe-top safe-bottom flex min-h-dvh flex-col px-4">
      <header className="safe-top-sticky sticky top-0 z-10 flex min-h-14 items-center justify-between bg-ink/85 backdrop-blur-lg">
        <Logo size={20} />
        <button
          onClick={() => navigate('/profile')}
          aria-label="Your profile"
          className="no-select transition active:scale-95"
        >
          <img
            src={avatarFor(profile?.avatarPath, user?.id ?? 'shaka')}
            alt=""
            className="size-9 rounded-full border border-line object-cover"
          />
        </button>
      </header>

      {guest && (
        <p className="mb-2 mt-3 rounded-card border border-line bg-card px-4 py-3 text-sm text-muted">
          You&apos;re a <span className="font-bold text-paper">guest</span>. Sign up
          with Google to keep your groups and create your own.
        </p>
      )}

      <div className="mt-3">
        <InstallBanner />
      </div>

      <main className="flex-1 pt-2">
        {/* greeting row: hey {name} left, fresh-story bubble right — one block, grid begins below */}
        <div className="flex items-center justify-between gap-3 px-1 pb-1">
          <h1 className="min-w-0 text-2xl font-black tracking-tight">
            hey {profile?.displayName ?? 'there'}
          </h1>
          {data && <HomeStoryBubble slides={data.slides ?? []} />}
        </div>
        <button onClick={rerollStickers} className="mb-4 mt-1 block px-1 text-sm text-muted transition active:opacity-60">
          {groups.length === 0
            ? 'Your hangouts live here. Start the first one.'
            : `${groups.length} ${groups.length === 1 ? 'hangout' : 'hangouts'} 🎲`}
        </button>

        <div className="grid grid-cols-2 gap-3 pb-28">
          {groups.map((g, i) => {
            const items = tiles[g.id]?.items ?? [];
            const sticker = tiles[g.id]?.sticker ?? { kind: 'none' as const };
            return (
              <button
                key={g.id}
                onClick={() => navigate(`/g/${g.id}`)}
                className="relative aspect-square overflow-hidden rounded-card border border-line bg-card text-left transition active:scale-[0.97]"
              >
                <StickerBadge sticker={sticker} seed={i + 1 + (data?.roll ?? 0)} />
                {items.length > 0 ? (
                  items.length === 1 ? (
                    <CoverImage item={items[0]!} className="absolute inset-0 size-full" />
                  ) : (
                    /* two columns that always fill the square — no gaps, no voids */
                    <div className="flex size-full gap-0.5">
                      <div className="flex h-full w-1/2 flex-col gap-0.5">
                        {items
                          .filter((_, j) => j % 2 === 0)
                          .map((item) => (
                            <CoverImage key={item.id} item={item} />
                          ))}
                      </div>
                      <div className="flex h-full w-1/2 flex-col gap-0.5">
                        {items
                          .filter((_, j) => j % 2 === 1)
                          .map((item) => (
                            <CoverImage key={item.id} item={item} />
                          ))}
                      </div>
                    </div>
                  )
                ) : (
                  <div className="grid size-full place-items-center p-4 text-center">
                    <p className="text-xs text-muted">empty, be the first 🤙</p>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2.5 pb-2 pt-6">
                  <p className="truncate text-[0.8rem] font-black">{g.name}</p>
                  <p className="text-[0.62rem] text-white/60">
                    {g.mediaCount} {g.mediaCount === 1 ? 'dump' : 'dumps'} ·{' '}
                    {g.membersCount} {g.membersCount === 1 ? 'person' : 'people'}
                  </p>
                </div>
              </button>
            );
          })}
          <DemoTile />
        </div>
      </main>

      <Onboarding />
    </div>
  );
}

/** One image of the tile's collage — grows to fill its column, crop-to-fit. */
function CoverImage({ item, className = '' }: { item: MediaItem; className?: string }) {
  const src = item.kind === 'video' ? posterUrl(item) : thumbUrl(item, 320);
  return (
    <div className={`relative min-h-0 w-full flex-1 overflow-hidden ${className}`}>
      {src && (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {item.kind === 'video' && (
        <span className="pointer-events-none absolute inset-0 grid place-items-center bg-black/25">
          <span className="grid size-6 place-items-center rounded-full bg-white/85 text-black">
            <Play size={12} fill="currentColor" />
          </span>
        </span>
      )}
    </div>
  );
}
