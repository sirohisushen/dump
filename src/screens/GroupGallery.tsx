import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { GroupRole } from '../lib/groups';
import { inviteUrl, listMembers, type GroupDetail, type MemberInfo } from '../lib/groups';
import { avatarFor, updateDisplayName } from '../lib/profile';
import { GroupSettings } from '../components/GroupSettings';
import {
  listMedia,
  mediaUrl,
  posterUrl,
  thumbUrl,
  uploadFiles,
  downloadMedia,
  setCaption,
  type MediaItem,
  type UploadProgress,
} from '../lib/media';
import {
  fetchDisplayNames,
  listReactions,
  toggleReaction,
  REACTION_EMOJIS,
  type ReactionRow,
} from '../lib/reactions';
import { listComments, addComment, timeAgo, type Comment } from '../lib/comments';
import { haptic } from '../lib/haptics';
import { supabase } from '../lib/supabase';
import {
  ArrowUp,
  ChevronUp,
  Crown,
  Download,
  LayoutGrid,
  MessageCircle,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Check,
  Copy,
  Settings as SettingsIcon,
  Share,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CelebrationToast, Confetti, randomCelebration } from '../components/Confetti';
import { PhotoMenu } from '../components/PhotoMenu';
import { Collage } from '../components/Collage';

type Peer = { name: string; avatar: string | null; leftAt: number | null };

const PRESENCE_LINGER_MS = 3 * 60 * 1000; // stay "here" for 3 min after leaving — feels more fun
const NEW_BADGE_LIMIT = 100;
const PULL_THRESHOLD = 64; // px of rubber-band before release triggers a refresh
const PULL_MAX = 110; // hard cap of the rubber-band travel

// placeholder aspect ratios for the loading masonry (varied, like real cells)
const SKELETON_RATIOS = ['4 / 5', '3 / 4', '1 / 1', '4 / 5', '3 / 4', '1 / 1', '4 / 5', '3 / 4'];

/** The group itself: media grid, uploads, viewer, reactions, presence. */
export function GroupGallery({
  group,
  role,
  guest,
  userId,
}: {
  group: GroupDetail;
  role: GroupRole;
  guest: boolean;
  userId: string;
}) {
  const navigate = useNavigate();
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [reactions, setReactions] = useState<ReactionRow[]>([]);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [menu, setMenu] = useState<
    { item: MediaItem; rect: { top: number; left: number; width: number; height: number } } | null
  >(null);
  const [peers, setPeers] = useState<Record<string, Peer>>({});
  const [whoOpen, setWhoOpen] = useState(false);
  const [myName, setMyName] = useState('');
  const [owners, setOwners] = useState<Record<string, { name: string; avatar: string | null }>>({});
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const [celebration, setCelebration] = useState<{ id: number; text: string } | null>(null);
  const [burst, setBurst] = useState(0);
  const [collageOpen, setCollageOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [members, setMembers] = useState<MemberInfo[] | null>(null);
  // guests must name themselves before their first upload; files wait here
  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameBusy, setNameBusy] = useState(false);
  const pendingFiles = useRef<File[] | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // invite link + PIN, visible to the whole squad; only the owner edits
  const [groupLocal, setGroupLocal] = useState<GroupDetail>(group);
  const [copied, setCopied] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const firstNewRef = useRef<HTMLDivElement>(null);
  // pull-to-refresh: rubber band + spinner, native-style (no dep)
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const refreshingRef = useRef(false);
  const overlayOpenRef = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const canUpload = role === 'owner' || role === 'member';
  const ownerIdsFetched = useRef<Set<string>>(new Set());

  // ---------- data ----------

  useEffect(() => {
    listMedia(group.id)
      .then(setItems)
      .catch(() => setItems([]));
    listReactions(group.id)
      .then(setReactions)
      .catch(() => {});
    fetchDisplayNames([userId]).then((names) => setMyName(names[userId] ?? ''));
  }, [group.id, userId]);

  // uploader attribution: names + avatars for every visible photo
  useEffect(() => {
    if (!items) return;
    const missing = [...new Set(items.map((m) => m.ownerId))].filter(
      (id) => !ownerIdsFetched.current.has(id),
    );
    if (missing.length === 0) return;
    missing.forEach((id) => ownerIdsFetched.current.add(id));
    supabase
      .from('profiles')
      .select('id, display_name, avatar_path')
      .in('id', missing)
      .then(({ data }) => {
        setOwners((prev) => {
          const next = { ...prev };
          for (const p of data ?? []) {
            next[p.id] = { name: p.display_name, avatar: (p.avatar_path as string | null) ?? null };
          }
          return next;
        });
      });
  }, [items]);

  // "new since last visit" — computed once from localStorage, then marked seen
  useEffect(() => {
    if (!items) return;
    const key = `dump:seen:${group.id}`;
    const lastSeen = localStorage.getItem(key);
    if (lastSeen) {
      const last = new Date(lastSeen).getTime();
      const fresh = items
        .filter((m) => new Date(m.createdAt).getTime() > last)
        .slice(0, NEW_BADGE_LIMIT)
        .map((m) => m.id);
      setNewIds(new Set(fresh));
    }
    localStorage.setItem(key, new Date().toISOString());
  }, [items, group.id]);

  // ---------- realtime ----------
  // refs keep this effect from re-subscribing the channel on every render
  const itemsRef = useRef<MediaItem[] | null>(null);
  itemsRef.current = items;
  const myNameRef = useRef('');
  myNameRef.current = myName;

  useEffect(() => {
    const myId = userId;
    const pendingRemote = { count: 0, ownerIds: new Set<string>(), timer: 0 as unknown as ReturnType<typeof setTimeout> };

    const channel = supabase
      .channel(`group:${group.id}`, { config: { presence: { key: myId } } })
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'media', filter: `group_id=eq.${group.id}` },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          setItems((prev) => {
            if (!prev || prev.some((m) => m.id === row.id)) return prev;
            return [rowToMediaItem(row), ...prev];
          });

          // own uploads: celebrate on completion instead (see handleFiles)
          if (row.owner_id === myId) return;
          pendingRemote.count += 1;
          pendingRemote.ownerIds.add(row.owner_id as string);
          clearTimeout(pendingRemote.timer);
          pendingRemote.timer = setTimeout(async () => {
            const names = await fetchDisplayNames([...pendingRemote.ownerIds]);
            const who = [...pendingRemote.ownerIds]
              .map((id) => names[id])
              .filter(Boolean)
              .slice(0, 2)
              .join(' & ');
            setCelebration({
              id: Date.now(),
              text: who ? `${who}: ${pendingRemote.count} ${randomCelebration()}` : randomCelebration(),
            });
            setBurst((b) => b + 1);
            pendingRemote.count = 0;
            pendingRemote.ownerIds.clear();
          }, 1500);
        },
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'media', filter: `group_id=eq.${group.id}` },
        (payload) => {
          const id = (payload.old as { id?: string }).id;
          if (!id) return;
          setItems((prev) => prev?.filter((m) => m.id !== id) ?? null);
        },
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'reactions' },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          // own reactions are already added optimistically — skipping the echo
          // prevents the double-count
          if (row.user_id === myId) return;
          if (!itemsRef.current?.some((m) => m.id === row.media_id)) return;
          setReactions((prev) =>
            prev.some((r) => r.id === row.id)
              ? prev
              : [...prev, rowToReaction(row, null)],
          );
          fetchDisplayNames([row.user_id as string]).then((names) =>
            setReactions((prev) =>
              prev.map((r) =>
                r.id === row.id ? { ...r, name: names[row.user_id as string] ?? null } : r,
              ),
            ),
          );
        },
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'reactions' },
        (payload) => {
          const id = (payload.old as { id?: string }).id;
          if (!id) return;
          setReactions((prev) => prev.filter((r) => r.id !== id));
        },
      )
      // presence pulse — with a lingering grace period after someone leaves
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<Record<string, string>>();
        setPeers((prev) => {
          const next: Record<string, Peer> = {};
          for (const [id, metas] of Object.entries(state)) {
            if (id === myId) continue;
            const name = metas[0]?.name ?? 'someone';
            const avatar = (metas[0]?.avatar as string | null) ?? prev[id]?.avatar ?? null;
            next[id] = { name, avatar, leftAt: null };
          }
          // keep departed peers visible for the linger window
          for (const [id, peer] of Object.entries(prev)) {
            if (!(id in next)) {
              next[id] = { ...peer, leftAt: peer.leftAt ?? Date.now() };
            }
          }
          return next;
        });
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          const name = myNameRef.current || 'someone';
          // broadcast my avatar so peers render real pfps, not initials
          const { data: me } = await supabase
            .from('profiles')
            .select('avatar_path')
            .eq('id', userId)
            .maybeSingle();
          await channel.track({ name, avatar: (me?.avatar_path as string | null) ?? null });
        }
      });

    return () => {
      clearTimeout(pendingRemote.timer);
      void supabase.removeChannel(channel);
    };
  }, [group.id, userId]);

  // prune lingered peers + toast
  useEffect(() => {
    const t = setInterval(() => {
      setPeers((prev) => {
        const next: typeof prev = {};
        let changed = false;
        for (const [id, peer] of Object.entries(prev)) {
          if (peer.leftAt && Date.now() - peer.leftAt > PRESENCE_LINGER_MS) {
            changed = true;
          } else {
            next[id] = peer;
          }
        }
        return changed ? next : prev;
      });
    }, 15_000);
    return () => clearInterval(t);
  }, []);

  // fill in peer avatars that presence metadata didn't carry (older sessions)
  const peerAvatarsFetched = useRef(new Set<string>());
  useEffect(() => {
    const missing = Object.entries(peers)
      .filter(([, p]) => !p.avatar)
      .map(([id]) => id)
      .filter((id) => !peerAvatarsFetched.current.has(id));
    if (missing.length === 0) return;
    missing.forEach((id) => peerAvatarsFetched.current.add(id));
    supabase
      .from('profiles')
      .select('id, avatar_path')
      .in('id', missing)
      .then(({ data }) => {
        setPeers((prev) => {
          const next = { ...prev };
          for (const p of data ?? []) {
            const cur = next[p.id as string];
            if (cur) next[p.id as string] = { ...cur, avatar: (p.avatar_path as string | null) ?? null };
          }
          return next;
        });
      });
  }, [peers]);

  useEffect(() => {
    if (!celebration) return;
    const t = setTimeout(() => setCelebration(null), 3000);
    return () => clearTimeout(t);
  }, [celebration]);

  // ---------- pull-to-refresh ----------
  // window-level scroll is gated to scrollY === 0; touchmove must be
  // non-passive so the page doesn't bounce while we stretch

  const doRefresh = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);
    haptic.success();
    // hold the spinner long enough to register as intentional
    const minDelay = new Promise((resolve) => setTimeout(resolve, 700));
    await Promise.all([
      minDelay,
      listMedia(group.id).then(setItems).catch(() => {}),
      listReactions(group.id).then(setReactions).catch(() => {}),
    ]);
    refreshingRef.current = false;
    setRefreshing(false);
  }, [group.id]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let startY = 0;
    let pulling = false;
    let distance = 0;

    const onStart = (e: TouchEvent) => {
      if (refreshingRef.current || overlayOpenRef.current || window.scrollY > 0) return;
      startY = e.touches[0]?.clientY ?? 0;
      pulling = true;
      distance = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (!pulling) return;
      if (window.scrollY > 0) {
        pulling = false;
        setPull(0);
        return;
      }
      const dy = (e.touches[0]?.clientY ?? 0) - startY;
      if (dy <= 0) {
        if (distance !== 0) setPull(0);
        distance = 0;
        return;
      }
      e.preventDefault();
      // resistive rubber band: quick at first, tighter the further you stretch
      distance = Math.min(dy * 0.45, PULL_MAX);
      setPull(distance);
    };
    const onEnd = () => {
      if (!pulling) return;
      pulling = false;
      const fired = distance >= PULL_THRESHOLD;
      distance = 0;
      setPull(0);
      if (fired) void doRefresh();
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [doRefresh]);

  // ---------- actions ----------

  const runUpload = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setUploadError(null);
      try {
        await uploadFiles(group.id, files, setProgress);
        setBurst((b) => b + 1);
        setCelebration({
          id: Date.now(),
          text: `you dumped ${files.length} ${randomCelebration()}`,
        });
      } catch (e) {
        setUploadError(e instanceof Error ? e.message : 'Upload failed');
      } finally {
        setProgress(null);
        if (fileInput.current) fileInput.current.value = '';
      }
    },
    [group.id],
  );

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files?.length) return;
      // guests must introduce themselves once — then uploads never ask again
      if (guest) {
        const name = myName || (await fetchDisplayNames([userId]))[userId] || '';
        if (!name || name === 'Guest') {
          pendingFiles.current = Array.from(files);
          setNameDraft('');
          setNameModalOpen(true);
          return;
        }
      }
      void runUpload(Array.from(files));
    },
    [guest, myName, userId, runUpload],
  );

  async function submitName() {
    const name = nameDraft.trim().slice(0, 30);
    if (!name || nameBusy) return;
    setNameBusy(true);
    try {
      await updateDisplayName(userId, name);
      setMyName(name);
      setNameModalOpen(false);
      const files = pendingFiles.current;
      pendingFiles.current = null;
      if (files) void runUpload(files); // resume the dump they started
    } catch {
      setUploadError('Could not save your name. Try again.');
    } finally {
      setNameBusy(false);
    }
  }

  const myReactionsFor = useCallback(
    (mediaId: string) =>
      new Set(
        reactions.filter((r) => r.mediaId === mediaId && r.userId === userId).map((r) => r.emoji),
      ),
    [reactions, userId],
  );

  const react = useCallback(
    async (mediaId: string, emoji: string) => {
      haptic.light();
      // optimistic toggle; realtime reconciles
      setReactions((prev) => {
        const existing = prev.find(
          (r) => r.mediaId === mediaId && r.userId === userId && r.emoji === emoji,
        );
        if (existing) return prev.filter((r) => r.id !== existing.id);
        return [
          ...prev,
          { id: `optimistic-${crypto.randomUUID()}`, mediaId, userId, emoji, name: myName || null },
        ];
      });
      try {
        await toggleReaction(mediaId, emoji, userId);
      } catch {
        // revert on failure via refresh
        listReactions(group.id).then(setReactions).catch(() => {});
      }
    },
    [userId, myName, group.id],
  );

  async function shareInvite() {
    const url = inviteUrl(group.id);
    if (navigator.share) {
      try {
        await navigator.share({ title: group.name, url });
        return;
      } catch {
        /* dismissed */
      }
    }
    await navigator.clipboard.writeText(url);
  }

  async function copyValue(text: string) {
    await navigator.clipboard.writeText(text);
    haptic.success();
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const reactionCounts = new Map<string, Map<string, number>>();
  for (const r of reactions) {
    let byEmoji = reactionCounts.get(r.mediaId);
    if (!byEmoji) {
      byEmoji = new Map();
      reactionCounts.set(r.mediaId, byEmoji);
    }
    byEmoji.set(r.emoji, (byEmoji.get(r.emoji) ?? 0) + 1);
  }

  const uploading = progress !== null;
  const peerList = Object.entries(peers);
  const hereNow = peerList.filter(([, p]) => p.leftAt === null).length;

  // pull-to-refresh stays off whenever any overlay owns the screen
  overlayOpenRef.current =
    viewerIndex !== null || menu !== null || membersOpen || settingsOpen || collageOpen || nameModalOpen;

  return (
    <div ref={rootRef} className="safe-top safe-bottom relative flex min-h-dvh flex-col">
      {(pull > 0 || refreshing) && (
        <div
          className="pull-spinner pointer-events-none absolute inset-x-0 top-16 z-[5] flex justify-center"
          style={{
            transform: `translateY(${Math.max(0, pull - PULL_THRESHOLD)}px)`,
            opacity: refreshing ? 1 : Math.min(1, pull / PULL_THRESHOLD),
          }}
        >
          <span className="grid size-8 place-items-center rounded-full border border-line bg-surface text-magenta shadow-lg">
            <RefreshCw
              size={15}
              strokeWidth={2.5}
              className={refreshing ? 'animate-spin' : undefined}
              style={
                refreshing ? undefined : { transform: `rotate(${(pull / PULL_THRESHOLD) * 180}deg)` }
              }
            />
          </span>
        </div>
      )}
      <header className="safe-top-sticky sticky top-0 z-10 flex min-h-14 items-center justify-between border-b border-line bg-ink/85 px-4 backdrop-blur-lg">
        <button
          onClick={() => navigate('/')}
          className="no-select -ml-2 px-2 py-1 text-[0.95rem] text-muted"
        >
          Home
        </button>
        <h1 className="max-w-40 truncate text-[0.95rem] font-black tracking-tight">
          {groupLocal.name}
        </h1>
        <div className="flex items-center gap-1">
          <button
            onClick={shareInvite}
            className="no-select flex items-center gap-1 px-1 py-1 text-sm font-bold text-magenta"
          >
            <UserPlus size={17} strokeWidth={2.5} />
            Invite
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            aria-label="Group settings"
            className="no-select grid size-9 place-items-center rounded-full text-muted transition active:scale-90"
          >
            <SettingsIcon size={19} strokeWidth={2.5} />
          </button>
        </div>
      </header>

      {/* presence row + collage entry */}
      <div className="relative flex min-h-11 items-center justify-between px-4 pt-3">
        {peerList.length > 0 && (
          <>
            <button
              onClick={() => {
                haptic.light();
                setWhoOpen((v) => !v);
              }}
              className="no-select flex items-center gap-2 transition active:scale-95"
            >
              <div className="flex -space-x-2">
                {peerList.slice(0, 4).map(([id, peer]) => (
                  <img
                    key={id}
                    src={avatarFor(peer.avatar, id)}
                    alt=""
                    title={peer.name}
                    className={`size-7 rounded-full border-2 object-cover ${
                      peer.leftAt ? 'border-line opacity-50 grayscale' : 'border-ink'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs text-muted">
                {hereNow > 0 ? `${hereNow} here` : 'just left'}
              </span>
            </button>
            {whoOpen && (
              <div className="absolute left-4 top-full z-30 mt-1 w-60 rounded-card border border-line bg-surface p-2 shadow-[0_16px_40px_rgba(0,0,0,0.55)]">
                <p className="px-2 pb-1 pt-1.5 text-[0.6rem] font-black uppercase tracking-[0.2em] text-muted">
                  right now
                </p>
                {peerList
                  .sort(([, a], [, b]) => (a.leftAt ?? 0) - (b.leftAt ?? 0))
                  .map(([id, peer]) => (
                    <div key={id} className="flex items-center gap-2.5 px-2 py-1.5">
                      <span className="relative">
                        <img
                          src={avatarFor(peer.avatar, id)}
                          alt=""
                          className={`size-8 rounded-full object-cover ring-1 ring-line ${
                            peer.leftAt ? 'opacity-50 grayscale' : ''
                          }`}
                        />
                        {!peer.leftAt && (
                          <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-magenta ring-2 ring-surface" />
                        )}
                      </span>
                      <span
                        className={`min-w-0 flex-1 truncate text-sm font-bold ${
                          peer.leftAt ? 'text-muted' : 'text-paper'
                        }`}
                      >
                        {peer.name}
                      </span>
                      <span className="text-[0.65rem] text-muted">
                        {peer.leftAt ? 'left' : 'here'}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </>
        )}
        {(items?.length ?? 0) >= 2 && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setMembersOpen(true);
                if (!members) listMembers(group.id).then(setMembers).catch(() => setMembers([]));
              }}
              className="no-select flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-xs font-bold text-paper/80 transition active:scale-95"
            >
              <Users size={14} strokeWidth={2.5} />
              {members?.length ?? ''}
            </button>
            <button
              onClick={() => setCollageOpen(true)}
              className="no-select flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-xs font-bold text-paper/80 transition active:scale-95"
            >
              <LayoutGrid size={14} strokeWidth={2.5} />
              collage
            </button>
          </div>
        )}
      </div>

      {newIds.size > 0 && (
        <button
          onClick={() => firstNewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
          className="mx-4 mt-3 flex w-fit items-center gap-0.5 rounded-full bg-magenta-tint px-3 py-1 text-xs font-black text-magenta"
        >
          <ChevronUp size={13} strokeWidth={3} />
          {newIds.size} new
        </button>
      )}

      {guest && (
        <p className="mx-4 mt-3 rounded-2xl border border-line bg-card px-4 py-2.5 text-center text-xs text-muted">
          You&apos;re a guest, sign up on Home to keep this group in your account.
        </p>
      )}

      {items === null ? (
        <main className="columns-2 flex-1 gap-2 px-2 pb-28 pt-7 sm:columns-3 [&>*]:mb-2 [&>*]:break-inside-avoid">
          {SKELETON_RATIOS.map((ratio, i) => (
            <div key={i} className="animate-pulse rounded-xl bg-surface" style={{ aspectRatio: ratio }} />
          ))}
        </main>
      ) : items.length === 0 ? (
        <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 pb-24 text-center">
          <div className="max-w-64 rounded-card border border-dashed border-line px-6 py-8">
            <p className="font-bold">Nothing here yet</p>
            <p className="mt-1 text-sm text-muted">
              {canUpload ? 'Drop the first photo or video in.' : 'The host will start dumping soon.'}
            </p>
          </div>
        </main>
      ) : (
        <main className="columns-2 flex-1 gap-2 px-2 pb-28 pt-7 sm:columns-3 [&>*]:mb-2 [&>*]:break-inside-avoid">
          {items.map((item, i) => (
            <div
              key={item.id}
              ref={i === 0 ? firstNewRef : undefined}
              className="row-in relative"
              // staggered rise; realtime-prepended cells mount fresh and slide in alone
              style={{ animationDelay: `${Math.min(i * 35, 350)}ms` }}
            >
              {newIds.has(item.id) && (
                <span className="absolute -top-1 left-2 z-[5] rounded-full bg-magenta px-1.5 py-0.5 text-[0.6rem] font-black tracking-wider text-on-accent">
                  NEW
                </span>
              )}
              <GridCell
                item={item}
                priority={i < 12}
                owner={owners[item.ownerId]}
                reactionCounts={reactionCounts.get(item.id)}
                lifted={menu?.item.id === item.id}
                onOpen={() => setViewerIndex(i)}
                onLongPress={(rect) => setMenu({ item, rect })}
                onReact={(emoji) => react(item.id, emoji)}
              />
            </div>
          ))}
        </main>
      )}

      {uploadError && (
        <p className="mb-2 rounded-xl bg-coral/15 px-4 py-2.5 text-center text-sm text-coral">
          {uploadError}
        </p>
      )}

      {uploading && (
        <div
          className="fixed inset-x-4 z-20 rounded-2xl border border-line bg-surface px-4 py-3"
          style={{ bottom: 'calc(6rem + env(safe-area-inset-bottom))' }}
        >
          <p className="truncate text-sm font-bold">
            Uploading {progress.done + 1}/{progress.total}
          </p>
          <p className="truncate text-xs text-muted">{progress.currentFile}</p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-magenta transition-all"
              style={{ width: `${((progress.done + 1) / progress.total) * 100}%` }}
            />
          </div>
        </div>
      )}

      {canUpload && (
        <>
          <button
            onClick={() => {
              haptic.light();
              fileInput.current?.click();
            }}
            disabled={uploading}
            aria-label="Add photos or videos"
            className="no-select fixed right-4 z-20 grid size-14 place-items-center rounded-full bg-magenta text-on-accent shadow-[0_12px_32px_rgba(255,30,86,0.4)] transition active:scale-95 disabled:opacity-50"
            style={{ bottom: 'calc(1.5rem + env(safe-area-inset-bottom))' }}
          >
            <Plus size={28} strokeWidth={2.5} />
          </button>
          <input
            ref={fileInput}
            type="file"
            multiple
            accept="image/*,video/*"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </>
      )}

      {celebration && <CelebrationToast message={celebration.text} />}
      <Confetti burstKey={burst} />

      {/* members sheet */}
      {membersOpen && (
        <>
          <button
            aria-label="Close members"
            onClick={() => setMembersOpen(false)}
            className="fade-in fixed inset-0 z-40 cursor-default bg-black/50"
          />
          <div className="sheet-in safe-bottom fixed inset-x-0 bottom-0 z-50 max-h-[76%] overflow-hidden rounded-t-3xl border-t border-line bg-surface/95 backdrop-blur-xl">
            <div className="flex items-center justify-center pb-1 pt-2.5">
              <span className="h-1 w-10 rounded-full bg-line" />
            </div>

            {(() => {
              const people = members?.filter((m) => m.role !== 'guest') ?? null;
              const guestCount = (members?.length ?? 0) - (people?.length ?? 0);
              const inRoom = hereNow + 1; // peers + you
              return (
                <>
                  <div className="flex items-end justify-between px-5 pb-3 pt-1">
                    <div>
                      <h2 className="text-lg font-black tracking-tight">the squad</h2>
                      <p className="text-xs text-muted">
                        {people === null
                          ? 'loading…'
                          : `${people.length} ${people.length === 1 ? 'person' : 'people'} · ${inRoom} in the room`}
                      </p>
                    </div>
                    <span className="flex items-center gap-1.5 rounded-full bg-magenta-tint px-3 py-1 text-[0.65rem] font-black text-magenta">
                      <span className="size-1.5 animate-pulse rounded-full bg-magenta" />
                      live
                    </span>
                  </div>

                  {/* invite link + PIN — the squad can always grab it */}
                  <div className="mx-4 mb-3 rounded-2xl border border-line bg-card p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[0.6rem] font-black uppercase tracking-[0.2em] text-muted">
                          invite link
                        </p>
                        <p className="truncate text-xs text-paper/80">{inviteUrl(group.id)}</p>
                      </div>
                      <button
                        onClick={() => void copyValue(inviteUrl(group.id))}
                        aria-label="Copy invite link"
                        className="no-select grid size-9 shrink-0 place-items-center rounded-full bg-magenta text-on-accent transition active:scale-90"
                      >
                        {copied ? <Check size={15} strokeWidth={3} /> : <Copy size={15} strokeWidth={2.5} />}
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
                      <div>
                        <p className="text-[0.6rem] font-black uppercase tracking-[0.2em] text-muted">
                          pin
                        </p>
                        <p className="text-sm font-black tracking-[0.35em] text-paper/90">
                          {groupLocal.pinCode ?? 'none'}
                        </p>
                      </div>
                      <span className="text-[0.65rem] text-muted">edit in settings</span>
                    </div>
                  </div>

                  <ul className="max-h-[52vh] overflow-y-auto pb-3">
                    {people === null
                      ? Array.from({ length: 4 }, (_, i) => (
                          <li key={i} className="flex items-center gap-3 px-5 py-2.5">
                            <span className="size-11 animate-pulse rounded-full bg-card" />
                            <span className="h-3.5 w-28 animate-pulse rounded bg-card" />
                          </li>
                        ))
                      : people.map((m, i) => {
                          const here = peers[m.userId]?.leftAt === null;
                          return (
                            <li
                              key={m.userId}
                              className="row-in flex items-center gap-3 px-5 py-2"
                              style={{ animationDelay: `${Math.min(i * 40, 400)}ms` }}
                            >
                              {m.role === 'owner' ? (
                                <img
                                  src={avatarFor(m.avatarPath, m.userId)}
                                  alt=""
                                  className={`size-11 shrink-0 rounded-full object-cover ring-2 ring-magenta`}
                                />
                              ) : (
                                <img
                                  src={avatarFor(m.avatarPath, m.userId)}
                                  alt=""
                                  className="size-11 shrink-0 rounded-full object-cover ring-2 ring-line"
                                />
                              )}
                              <p className="flex min-w-0 flex-1 items-center gap-1.5 text-sm font-black">
                                {m.role === 'owner' && (
                                  <Crown
                                    size={15}
                                    strokeWidth={2.5}
                                    className="shrink-0 text-magenta"
                                    fill="currentColor"
                                  />
                                )}
                                <span className="truncate">
                                  {m.name}
                                  {m.userId === userId && (
                                    <span className="font-normal text-muted"> · you</span>
                                  )}
                                </span>
                              </p>
                              {here ? (
                                <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-magenta-tint px-2.5 py-1 text-[0.65rem] font-black text-magenta">
                                  <span className="size-1.5 animate-pulse rounded-full bg-magenta" />
                                  in the room
                                </span>
                              ) : (
                                <span className="shrink-0 rounded-full border border-line px-2.5 py-1 text-[0.65rem] font-bold text-muted">
                                  away
                                </span>
                              )}
                            </li>
                          );
                        })}
                  </ul>

                  {guestCount > 0 && (
                    <p className="border-t border-line px-5 py-2.5 text-center text-xs text-muted">
                      + {guestCount} anonymous {guestCount === 1 ? 'guest' : 'guests'} browsing
                      quietly
                    </p>
                  )}
                </>
              );
            })()}
          </div>
        </>
      )}

      {/* guest name gate — asked once, then uploads flow forever */}
      {nameModalOpen && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/60 px-6 backdrop-blur-sm">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitName();
            }}
            className="w-full max-w-xs rounded-3xl border border-line bg-surface p-6 shadow-2xl"
          >
            <p className="text-2xl">🤙</p>
            <h2 className="mt-2 text-lg font-black tracking-tight">who&apos;s dumping?</h2>
            <p className="mt-1 text-sm text-muted">
              Drop a name so the squad knows it&apos;s you. One time only.
            </p>
            <input
              autoFocus
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={30}
              placeholder="your name"
              className="mt-4 w-full rounded-2xl border border-line bg-card px-4 py-3 text-sm outline-none placeholder:text-muted focus:border-magenta"
            />
            <button
              type="submit"
              disabled={!nameDraft.trim() || nameBusy}
              className="no-select mt-3 w-full rounded-full bg-magenta py-3 text-sm font-black text-on-accent transition active:scale-[0.98] disabled:opacity-40"
            >
              {nameBusy ? 'saving…' : `dump it${pendingFiles.current?.length ? ` (${pendingFiles.current.length})` : ''}`}
            </button>
          </form>
        </div>
      )}

      {settingsOpen && (
        <GroupSettings
          group={groupLocal}
          role={role}
          onClose={() => setSettingsOpen(false)}
          onOpenSquad={() => setMembersOpen(true)}
          onGroupUpdated={(patch) => setGroupLocal((prev) => ({ ...prev, ...patch }))}
          onGone={() => navigate('/')}
        />
      )}

      {menu && (
        <PhotoMenu
          item={menu.item}
          rect={menu.rect}
          myReactions={myReactionsFor(menu.item.id)}
          onReact={(emoji) => react(menu.item.id, emoji)}
          onClose={() => setMenu(null)}
        />
      )}

      {viewerIndex !== null && items && items.length > 0 && (
        <Viewer
          items={items}
          index={Math.min(viewerIndex, items.length - 1)}
          userId={userId}
          onClose={() => setViewerIndex(null)}
          onIndex={(i) => setViewerIndex(i)}
          canDelete={
            role === 'owner' ||
            items[Math.min(viewerIndex, items.length - 1)]?.ownerId === userId
          }
          onDeleted={(id) => setItems((prev) => prev?.filter((m) => m.id !== id) ?? prev)}
          reactions={reactions}
          onReact={(mediaId, emoji) => react(mediaId, emoji)}
          onSetCaption={(id, caption) =>
            setItems((prev) => prev?.map((m) => (m.id === id ? { ...m, caption } : m)) ?? prev)
          }
        />
      )}

      {collageOpen && items && (
        <Collage group={group} items={items} onClose={() => setCollageOpen(false)} />
      )}
    </div>
  );
}

function rowToMediaItem(row: Record<string, unknown>): MediaItem {
  return {
    id: row.id as string,
    groupId: row.group_id as string,
    ownerId: row.owner_id as string,
    path: row.path as string,
    posterPath: (row.poster_path as string | null) ?? null,
    mimeType: row.mime_type as string,
    kind: row.kind as MediaItem['kind'],
    sizeBytes: (row.size_bytes as number | null) ?? null,
    width: (row.width as number | null) ?? null,
    height: (row.height as number | null) ?? null,
    caption: (row.caption as string | null) ?? null,
    originalName: (row.original_name as string | null) ?? null,
    createdAt: row.created_at as string,
  };
}

function rowToReaction(row: Record<string, unknown>, name: string | null): ReactionRow {
  return {
    id: row.id as string,
    mediaId: row.media_id as string,
    userId: row.user_id as string,
    emoji: row.emoji as string,
    name,
  };
}

function GridCell({
  item,
  onOpen,
  onLongPress,
  onReact,
  priority,
  lifted,
  reactionCounts,
  owner,
}: {
  item: MediaItem;
  onOpen: () => void;
  onLongPress: (rect: { top: number; left: number; width: number; height: number }) => void;
  onReact: (emoji: string) => void;
  priority: boolean;
  lifted: boolean;
  reactionCounts: Map<string, number> | undefined;
  owner?: { name: string; avatar: string | null };
}) {
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cellRef = useRef<HTMLDivElement>(null);
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  // set when the long-press fires so the following click doesn't open the viewer
  const suppressClick = useRef(false);

  const cancelPress = () => {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };

  const src =
    item.kind === 'video'
      ? (posterUrl(item) ?? thumbUrl(item, priority ? 960 : 720, priority ? 85 : 80))
      : thumbUrl(item, priority ? 960 : 720, priority ? 85 : 80);
  const ratio = item.width && item.height ? `${item.width} / ${item.height}` : '4 / 5';

  const topReactions = [...(reactionCounts?.entries() ?? [])]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  return (
    <>
      <div
        ref={cellRef}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onOpen()}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          cancelPress();
          pressStart.current = { x: e.clientX, y: e.clientY };
          pressTimer.current = setTimeout(() => {
            suppressClick.current = true;
            navigator.vibrate?.(10);
            const rect = cellRef.current?.getBoundingClientRect();
            if (rect) onLongPress({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
          }, 380);
        }}
        onPointerMove={(e) => {
          // only cancel when the finger actually travels (scrolling), not micro-jitter
          const start = pressStart.current;
          if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) cancelPress();
        }}
        onPointerUp={cancelPress}
        onPointerCancel={cancelPress}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          onOpen();
        }}
        onContextMenu={(e) => e.preventDefault()}
        // lifted = "picked up": sticker pop with white die-cut ring (baseuikit)
        className={`relative block w-full cursor-pointer overflow-hidden bg-surface transition-transform duration-200 ${
          lifted
            ? 'z-50 scale-110 -rotate-2 rounded-2xl shadow-[0_32px_64px_rgba(0,0,0,0.7)] ring-[3px] ring-white/90'
            : 'rounded-xl'
        }`}
        style={{ aspectRatio: ratio, transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1.2)' }}
      >
        {src && (
          <FadeInImage
            src={src}
            alt={item.originalName ?? 'media'}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
          />
        )}
        {/* uploader attribution — just the face, the grid stays clean */}
        {owner && (
          <span className="pointer-events-none absolute left-1.5 top-1.5">
            <img
              src={avatarFor(owner.avatar, item.ownerId)}
              alt=""
              className="size-6 rounded-full object-cover ring-2 ring-black/50"
            />
          </span>
        )}
        {item.kind === 'video' && (
          <span className="pointer-events-none absolute inset-0 grid place-items-center bg-black/25">
            <span className="grid size-10 place-items-center rounded-full bg-white/85 text-black">
              <Play size={16} fill="currentColor" />
            </span>
          </span>
        )}
        {/* chunky tappable reaction chips */}
        {topReactions.length > 0 && (
          <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1">
            {topReactions.map(([emoji, count]) => (
              <button
                // keyed by count so a change remounts and re-plays the spring pop
                key={`${emoji}-${count}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onReact(emoji);
                }}
                onPointerDown={(e) => e.stopPropagation()}
                className="no-select reaction-pop flex items-center gap-0.5 rounded-full bg-black/65 px-2 py-1 text-base backdrop-blur-sm transition active:scale-125"
              >
                {emoji}
                {count > 1 && <span className="text-[0.65rem] font-bold text-white/80">{count}</span>}
              </button>
            ))}
          </span>
        )}
      </div>
    </>
  );
}

/** Images pop in softly instead of popping harshly mid-scroll. */
function FadeInImage({
  src,
  alt,
  loading,
  fetchPriority,
}: {
  src: string;
  alt: string;
  loading: 'eager' | 'lazy';
  fetchPriority: 'high' | 'auto' | 'low';
}) {
  const [loaded, setLoaded] = useState(false);
  return (
    <img
      ref={(node) => {
        // cached images can be complete before onLoad ever fires — show them
        if (node?.complete && node.naturalWidth > 0) setLoaded(true);
      }}
      src={src}
      alt={alt}
      loading={loading}
      fetchPriority={fetchPriority}
      decoding="async"
      onLoad={() => setLoaded(true)}
      className={`size-full object-cover transition-opacity duration-300 ${
        loaded ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
}

function Viewer({
  items,
  index,
  userId,
  onClose,
  onIndex,
  canDelete,
  onDeleted,
  reactions,
  onReact,
  onSetCaption,
}: {
  items: MediaItem[];
  index: number;
  userId: string;
  onClose: () => void;
  onIndex: (i: number) => void;
  canDelete: boolean;
  onDeleted: (id: string) => void;
  reactions: ReactionRow[];
  onReact: (mediaId: string, emoji: string) => void;
  onSetCaption: (mediaId: string, caption: string) => void;
}) {
  // the parent clamps index to a valid range and unmounts us when items empty
  const safeIndex = Math.min(index, items.length - 1);
  const item = items[safeIndex] as MediaItem;

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  // --- swipe pager + zoom state ---
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const touch = useRef<{ x: number; y: number; axis: 'x' | 'y' | null } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  // Instagram-style double-tap ❤️: each burst remounts the overlay via key
  const [heartBurst, setHeartBurst] = useState(0);
  const pinch = useRef<{ dist: number; scale: number } | null>(null);
  const panStart = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const lastTap = useRef(0);
  // zoom resets when you slide to another photo
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [index]);
  const [editingCaption, setEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState('');
  const [captionBusy, setCaptionBusy] = useState(false);
  const canCaption = item.ownerId === userId;
  const prev = index > 0 ? items[index - 1] : null;
  const next = index < items.length - 1 ? items[index + 1] : null;

  // if the open photo got deleted (by us or realtime), clamp or close
  useEffect(() => {
    if (items.length === 0) onClose();
    else if (index > items.length - 1) onIndex(items.length - 1);
  }, [items.length, index, onClose, onIndex]);

  // comments for the current photo, realtime-synced (own inserts are optimistic)
  useEffect(() => {
    let cancelled = false;
    setComments(null);
    listComments(item.id)
      .then((c) => !cancelled && setComments(c))
      .catch(() => !cancelled && setComments([]));

    const channel = supabase
      .channel(`comments:${item.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'comments', filter: `media_id=eq.${item.id}` },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          if (row.user_id === userId) return; // already shown optimistically
          setComments((p) =>
            p
              ? [...p, { id: row.id as string, mediaId: item.id, userId: row.user_id as string, body: row.body as string, createdAt: row.created_at as string, name: null, avatarPath: null }]
              : p,
          );
          fetchDisplayNames([row.user_id as string]).then((names) =>
            setComments((p) =>
              p?.map((c) =>
                c.id === row.id ? { ...c, name: names[row.user_id as string] ?? null } : c,
              ) ?? p,
            ),
          );
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [item.id, userId]);

  // keep the newest comment visible
  useEffect(() => {
    if (sheetOpen && comments) {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [comments?.length, sheetOpen, comments]);

  function onTouchStart(e: React.TouchEvent) {
    if (e.touches.length === 2) {
      const a = e.touches[0]!;
      const b = e.touches[1]!;
      pinch.current = { dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), scale: zoom };
      setDragging(false);
      return;
    }
    const t = e.touches[0]!;
    if (zoom > 1) {
      panStart.current = { x: t.clientX, y: t.clientY, px: pan.x, py: pan.y };
      touch.current = null;
      return;
    }
    touch.current = { x: t.clientX, y: t.clientY, axis: null };
    setDragging(true);
  }
  function onTouchMove(e: React.TouchEvent) {
    if (e.touches.length === 2 && pinch.current) {
      const a = e.touches[0]!;
      const b = e.touches[1]!;
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch.current.dist > 1) {
        const next = pinch.current.scale * (d / pinch.current.dist);
        setZoom(Math.min(4, Math.max(1, next)));
      }
      return;
    }
    if (panStart.current) {
      const s = panStart.current;
      const t = e.touches[0]!;
      setPan({ x: s.px + (t.clientX - s.x), y: s.py + (t.clientY - s.y) });
      return;
    }
    const start = touch.current;
    if (!start) return;
    const t = e.touches[0]!;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (!start.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      start.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (start.axis === 'x') {
      // rubber-band at the ends
      if ((!prev && dx > 0) || (!next && dx < 0)) setDragX(dx * 0.25);
      else setDragX(dx);
    }
  }
  function onTouchEnd(e: React.TouchEvent) {
    const wasPinch = pinch.current !== null;
    if (e.touches.length === 0) pinch.current = null;
    panStart.current = null;
    const start = touch.current;
    touch.current = null;

    // pinch that ended small snaps back to 1x
    if (zoom <= 1.05) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }


    if (!wasPinch && start?.axis === 'x' && zoom === 1 && Math.abs(dragX) > 56) {
      if (dragX < 0 && next) onIndex(index + 1);
      else if (dragX > 0 && prev) onIndex(index - 1);
    } else if (!wasPinch && !start?.axis && zoom === 1) {
      // double-tap = big ❤️ (Instagram-style). Pinch stays the zoom gesture.
      const now = Date.now();
      if (now - lastTap.current < 300) {
        setHeartBurst((b) => b + 1);
        onReact(item.id, '❤️');
        lastTap.current = 0;
      } else {
        lastTap.current = now;
      }
    }
    setDragging(false);
    setDragX(0);
  }

  async function send() {
    const body = draft.trim();
    if (!body) return;
    haptic.light();
    setDraft('');
    setComments((p) => [
      ...(p ?? []),
      { id: `optimistic-${crypto.randomUUID()}`, mediaId: item.id, userId, body, createdAt: new Date().toISOString(), name: 'you', avatarPath: null },
    ]);
    try {
      await addComment(item.id, body);
    } catch {
      // revert to server truth
      listComments(item.id)
        .then(setComments)
        .catch(() => {});
    }
  }

  async function remove() {
    haptic.warn();
    if (!confirm('Delete this? This cannot be undone.')) return;
    setBusy(true);
    setError(null);
    try {
      const { error } = await supabase.from('media').delete().eq('id', item.id);
      if (error) throw error;
      const paths = [item.path, ...(item.posterPath ? [item.posterPath] : [])];
      await supabase.storage.from('media').remove(paths);
      onDeleted(item.id);
    } catch {
      setError('Could not delete.');
      setBusy(false);
    }
  }

  async function share() {
    const url = mediaUrl(item);
    if (navigator.share) {
      try {
        await navigator.share({ title: item.originalName ?? 'dump', url });
      } catch {
        /* dismissed */
      }
    } else {
      await navigator.clipboard.writeText(url);
    }
  }

  // reactions for the current photo, grouped by emoji -> names
  const myReactions = new Set(
    reactions.filter((r) => r.mediaId === item.id && r.userId === userId).map((r) => r.emoji),
  );
  const reactionRows = reactions.filter((r) => r.mediaId === item.id);
  const byEmoji = new Map<string, string[]>();
  for (const r of reactionRows) {
    const list = byEmoji.get(r.emoji) ?? [];
    list.push(r.name ?? 'someone');
    byEmoji.set(r.emoji, list);
  }
  const commentCount = comments?.length ?? 0;

  const slide = (m: MediaItem | null, active: boolean) => {
    if (!m) return <div className="size-full" />;
    return m.kind === 'video' && active ? (
      <video
        src={mediaUrl(m)}
        poster={posterUrl(m) ?? undefined}
        controls
        playsInline
        autoPlay
        className="max-h-full max-w-full object-contain"
      />
    ) : (
      <img
        src={mediaUrl(m)}
        alt={m.originalName ?? 'photo'}
        loading={active ? 'eager' : 'lazy'}
        draggable={false}
        className="max-h-full max-w-full select-none object-contain"
      />
    );
  };

  return (
    <div className="viewer-in fixed inset-0 z-50 flex flex-col overflow-hidden bg-black/95">
      {/* ambient glow: tiny blurred thumb stretched behind, ~free on GPU */}
      <div aria-hidden className="absolute inset-0">
        <img
          src={thumbUrl(item, 128)}
          alt=""
          className="size-full scale-125 object-cover opacity-40 blur-2xl"
        />
        <div className="absolute inset-0 bg-black/40" />
      </div>

      <header className="safe-top relative z-10 flex items-center justify-between px-4 py-3">
        <button
          onClick={onClose}
          aria-label="Close"
          className="no-select grid size-9 place-items-center rounded-full text-white/70 transition active:scale-90"
        >
          <X size={22} strokeWidth={2.5} />
        </button>
        <span className="text-xs font-bold tabular-nums text-white/40">
          {index + 1} / {items.length}
        </span>
        <div className="flex items-center gap-1">
          {canDelete && (
            <button
              onClick={remove}
              disabled={busy}
              className="no-select flex items-center gap-1 px-2 py-1 text-sm font-bold text-coral disabled:opacity-50"
            >
              <Trash2 size={16} strokeWidth={2.5} />
              Delete
            </button>
          )}
          <button
            onClick={share}
            className="no-select flex items-center gap-1 px-2 py-1 text-sm font-bold text-white"
          >
            <Share size={16} strokeWidth={2.5} />
            Share
          </button>
          <button
            onClick={() => downloadMedia(item).catch(() => setError('Could not download.'))}
            disabled={busy}
            className="no-select flex items-center gap-1 rounded-full bg-magenta px-3.5 py-1.5 text-sm font-bold text-on-accent disabled:opacity-50"
          >
            <Download size={16} strokeWidth={2.5} />
            Save
          </button>
        </div>
      </header>

      {/* swipeable + pinch-zoomable pager: full-res originals, neighbors preloaded */}
      <main
        className="relative z-10 flex-1 touch-pan-y overflow-hidden"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <div
          className={`flex h-full ${dragging ? '' : 'transition-transform duration-200'}`}
          style={{
            transform: `translateX(calc(-${index * 100}% + ${dragX}px))`,
            transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
          }}
        >
          {items.map((m, i) => (
            <div
              key={m.id}
              className="grid h-full w-full shrink-0 place-items-center overflow-hidden p-2"
              aria-hidden={i !== index}
            >
              <div
                className="flex h-full w-full items-center justify-center"
                style={
                  i === index
                    ? {
                        transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                        transition: pinch.current ? 'none' : 'transform 0.2s cubic-bezier(0.2, 0.9, 0.3, 1)',
                      }
                    : undefined
                }
              >
                {slide(m, i === index)}
              </div>
            </div>
          ))}

          {/* double-tap ❤️ burst */}
          {heartBurst > 0 && (
            <div
              key={heartBurst}
              className="pointer-events-none absolute inset-0 z-20 grid place-items-center"
            >
              <span className="heart-pop text-[6rem] drop-shadow-[0_8px_24px_rgba(0,0,0,0.6)]">❤️</span>
            </div>
          )}
        </div>
      </main>

      <footer className="safe-bottom relative z-10 px-4 pb-3">
        {/* caption — optional, added after upload by the owner */}
        {editingCaption ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void (async () => {
                const caption = captionDraft.trim().slice(0, 140);
                setCaptionBusy(true);
                try {
                  await setCaption(item.id, caption);
                  onSetCaption(item.id, caption);
                  setEditingCaption(false);
                } catch {
                  setError('Could not save the caption.');
                } finally {
                  setCaptionBusy(false);
                }
              })();
            }}
            className="mx-auto mb-2 flex w-full max-w-sm items-center gap-2"
          >
            <input
              autoFocus
              value={captionDraft}
              onChange={(e) => setCaptionDraft(e.target.value)}
              maxLength={140}
              placeholder="say something about this…"
              className="min-w-0 flex-1 rounded-full border border-line bg-surface/80 px-4 py-2 text-sm outline-none backdrop-blur-lg placeholder:text-muted focus:border-magenta"
            />
            <button
              type="submit"
              disabled={captionBusy}
              className="no-select grid size-9 shrink-0 place-items-center rounded-full bg-magenta text-on-accent transition active:scale-90 disabled:opacity-40"
              aria-label="Save caption"
            >
              <ArrowUp size={16} strokeWidth={2.5} />
            </button>
          </form>
        ) : item.caption ? (
          <button
            onClick={() => {
              setCaptionDraft(item.caption ?? '');
              setEditingCaption(true);
            }}
            className="mx-auto mb-2 flex max-w-full items-center gap-1.5 rounded-full bg-black/40 px-4 py-1.5 text-sm backdrop-blur-sm transition active:scale-95"
          >
            <span className="truncate text-white/90">{item.caption}</span>
            {canCaption && <Pencil size={12} className="shrink-0 text-muted" />}
          </button>
        ) : canCaption ? (
          <button
            onClick={() => {
              setCaptionDraft('');
              setEditingCaption(true);
            }}
            className="mx-auto mb-2 flex items-center gap-1.5 rounded-full bg-black/40 px-4 py-1.5 text-xs text-muted backdrop-blur-sm transition active:scale-95"
          >
            <Pencil size={12} />
            add a caption
          </button>
        ) : null}

        {/* scroll hint: opens the reactions + comments sheet */}
        <button
          onClick={() => setSheetOpen(true)}
          className="mx-auto mb-2 flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-4 py-1.5 text-xs font-bold text-paper/80 backdrop-blur-lg transition active:scale-95"
        >
          <MessageCircle size={14} strokeWidth={2.5} />
          <span>{commentCount > 0 ? commentCount : ''}</span>
          <span className="text-muted">reactions & comments</span>
          <ChevronUp size={13} strokeWidth={2.5} />
        </button>

        {/* w-max + mx-auto: centered when it fits, scrollable from the left when it doesn't */}
        <div className="overflow-x-auto rounded-full border border-line bg-surface/80 backdrop-blur-lg">
          <div className="mx-auto flex w-max items-center gap-1 px-2 py-2.5">
          {REACTION_EMOJIS.map((emoji) => {
            const mine = myReactions.has(emoji);
            const count = reactionRows.filter((r) => r.emoji === emoji).length;
            return (
              <button
                // keyed by mine+count so a change remounts and re-plays the spring pop
                key={`${emoji}-${mine ? 'on' : 'off'}-${count}`}
                onClick={() => onReact(item.id, emoji)}
                className={`reaction-pop flex shrink-0 items-center gap-0.5 rounded-full px-2.5 py-2 text-[1.8rem] leading-none transition active:scale-90 ${
                  mine ? 'bg-magenta-tint ring-1 ring-magenta' : ''
                }`}
              >
                {emoji}
                {count > 1 && <span className="ml-0.5 text-[0.7rem] font-bold text-white/70">{count}</span>}
              </button>
            );
          })}
          </div>
        </div>
        {error && <p className="pt-2 text-center text-sm text-coral">{error}</p>}
      </footer>

      {/* the sheet */}
      <div
        className={`absolute inset-x-0 bottom-0 z-20 max-h-[72%] rounded-t-3xl border-t border-line bg-surface/95 backdrop-blur-xl transition-transform duration-300 ${
          sheetOpen ? 'translate-y-0' : 'translate-y-full'
        }`}
        style={{ transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.3, 1)' }}
      >
        <div className="flex items-center justify-center pb-1 pt-2.5">
          <button
            onClick={() => setSheetOpen(false)}
            aria-label="Close panel"
            className="no-select grid size-8 place-items-center rounded-full text-muted transition active:scale-90"
          >
            <ChevronUp size={18} strokeWidth={2.5} className="rotate-180" />
          </button>
        </div>

        <div ref={listRef} className="max-h-[52vh] overflow-y-auto px-5 pb-2">
          {byEmoji.size > 0 && (
            <section className="mb-4">
              <p className="mb-2 text-[0.65rem] font-black uppercase tracking-[0.2em] text-muted">Reactions</p>
              <ul className="space-y-1.5">
                {[...byEmoji.entries()].map(([emoji, names]) => (
                  <li key={emoji} className="flex items-baseline gap-2 text-sm">
                    <span className="text-base">{emoji}</span>
                    <span className="font-bold">{names.length}</span>
                    <span className="truncate text-muted">{names.join(', ')}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <p className="mb-2 text-[0.65rem] font-black uppercase tracking-[0.2em] text-muted">Comments</p>
            {comments === null ? (
              <p className="py-4 text-sm text-muted">Loading…</p>
            ) : comments.length === 0 ? (
              <p className="py-4 text-sm text-muted">No comments yet. Say something.</p>
            ) : (
              <ul className="space-y-3 pb-2">
                {comments.map((c) => (
                  <li key={c.id} className="flex gap-2.5">
                    <img
                      src={avatarFor(c.avatarPath, c.userId)}
                      alt=""
                      loading="lazy"
                      className="mt-0.5 size-7 shrink-0 rounded-full object-cover ring-1 ring-white/10"
                    />
                    <div className="min-w-0">
                      <p className="text-xs text-muted">
                        <span className="font-bold text-paper">{c.name ?? 'someone'}</span> · {timeAgo(c.createdAt)}
                      </p>
                      <p className="break-words text-sm">{c.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="flex items-center gap-2 border-t border-line px-4 py-3"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add a comment…"
            maxLength={300}
            className="min-w-0 flex-1 rounded-full border border-line bg-card px-4 py-2.5 text-sm outline-none placeholder:text-muted focus:border-magenta"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="no-select grid size-10 shrink-0 place-items-center rounded-full bg-magenta text-on-accent transition active:scale-90 disabled:opacity-40"
            aria-label="Send comment"
          >
            <ArrowUp size={18} strokeWidth={2.5} />
          </button>
        </form>
      </div>
    </div>
  );
}
