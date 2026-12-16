import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { GroupDetail, GroupRole } from '../lib/groups';
import {
  listMedia,
  mediaUrl,
  posterUrl,
  thumbUrl,
  uploadFiles,
  type MediaItem,
  type UploadProgress,
} from '../lib/media';
import { inviteUrl } from '../lib/groups';
import { supabase } from '../lib/supabase';

/** The group itself: media grid, uploads, viewer. */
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
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [viewerItem, setViewerItem] = useState<MediaItem | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const canUpload = role === 'owner' || role === 'member';

  useEffect(() => {
    listMedia(group.id)
      .then(setItems)
      .catch(() => setItems([]));
  }, [group.id]);

  // Realtime: new/removed media appears without refresh
  useEffect(() => {
    const channel = supabase
      .channel(`media:${group.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'media', filter: `group_id=eq.${group.id}` },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          setItems((prev) => {
            if (!prev || prev.some((m) => m.id === row.id)) return prev;
            const item: MediaItem = {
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
              originalName: (row.original_name as string | null) ?? null,
              createdAt: row.created_at as string,
            };
            return [item, ...prev];
          });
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
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [group.id]);

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files?.length) return;
      setUploadError(null);
      try {
        await uploadFiles(group.id, Array.from(files), setProgress);
      } catch (e) {
        setUploadError(e instanceof Error ? e.message : 'Upload failed');
      } finally {
        setProgress(null);
        if (fileInput.current) fileInput.current.value = '';
      }
    },
    [group.id],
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

  const uploading = progress !== null;

  return (
    <div className="safe-top safe-bottom relative flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-line bg-ink/85 px-4 backdrop-blur-lg">
        <button
          onClick={() => navigate('/')}
          className="no-select -ml-2 px-2 py-1 text-[0.95rem] text-muted"
        >
          Home
        </button>
        <h1 className="max-w-44 truncate text-[0.95rem] font-black tracking-tight">
          {group.name}
        </h1>
        <button onClick={shareInvite} className="no-select px-1 py-1 text-sm font-bold text-magenta">
          Invite
        </button>
      </header>

      {guest && (
        <p className="mb-3 rounded-2xl border border-line bg-card px-4 py-2.5 text-center text-xs text-muted">
          You&apos;re a guest — sign up on Home to keep this group in your account.
        </p>
      )}

      {items === null ? (
        <p className="grid flex-1 place-items-center text-muted">Loading…</p>
      ) : items.length === 0 ? (
        <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 pb-24 text-center">
          <div className="max-w-64 rounded-card border border-dashed border-line px-6 py-8">
            <p className="font-bold">Nothing here yet</p>
            <p className="mt-1 text-sm text-muted">
              {canUpload
                ? 'Drop the first photo or video in.'
                : 'The host will start dumping soon.'}
            </p>
          </div>
        </main>
      ) : (
        // Pinterest-style masonry: natural aspect ratios, edge-to-edge
        <main className="columns-2 flex-1 gap-2 px-2 pb-28 sm:columns-3 [&>*]:mb-2 [&>*]:break-inside-avoid">
          {items.map((item, i) => (
            <GridCell
              key={item.id}
              item={item}
              priority={i < 12}
              onOpen={() => setViewerItem(item)}
            />
          ))}
        </main>
      )}

      {uploadError && (
        <p className="mb-2 rounded-xl bg-coral/15 px-4 py-2.5 text-center text-sm text-coral">
          {uploadError}
        </p>
      )}

      {uploading && (
        <div className="fixed inset-x-4 bottom-24 rounded-2xl border border-line bg-surface px-4 py-3">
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
            onClick={() => fileInput.current?.click()}
            disabled={uploading}
            aria-label="Add photos or videos"
            className="no-select fixed bottom-24 right-4 grid size-14 place-items-center rounded-full bg-magenta text-3xl font-bold text-white shadow-[0_12px_32px_rgba(255,30,86,0.4)] transition active:scale-95 disabled:opacity-50"
          >
            +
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

      {viewerItem && (
        <Viewer
          item={viewerItem}
          onClose={() => setViewerItem(null)}
          canDelete={role === 'owner' || viewerItem.ownerId === userId}
          onDeleted={() => setViewerItem(null)}
        />
      )}
    </div>
  );
}

function GridCell({
  item,
  onOpen,
  priority,
}: {
  item: MediaItem;
  onOpen: () => void;
  /** First screenful: higher res, eager, so the top of the gallery is crisp. */
  priority: boolean;
}) {
  // Photos: CDN thumbnail of the original. Videos: captured poster frame
  // (grid cells are <img>, they can't play video files).
  const src =
    item.kind === 'video'
      ? posterUrl(item)
      : thumbUrl(item, priority ? 960 : 720, priority ? 85 : 80);
  // Real aspect ratio (stored at upload) = no layout shift as images load
  const ratio =
    item.width && item.height ? `${item.width} / ${item.height}` : '4 / 5';
  return (
    <button
      onClick={onOpen}
      className="relative block w-full overflow-hidden rounded-xl bg-surface transition duration-150 active:scale-[0.98] active:opacity-90"
      style={{ aspectRatio: ratio }}
    >
      {src && (
        <FadeInImage
          src={src}
          alt={item.originalName ?? 'media'}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
        />
      )}
      {item.kind === 'video' && (
        <span className="pointer-events-none absolute inset-0 grid place-items-center bg-black/25">
          <span className="grid size-10 place-items-center rounded-full bg-white/85 text-sm text-black">
            ▶
          </span>
        </span>
      )}
    </button>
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
  item,
  onClose,
  canDelete,
  onDeleted,
}: {
  item: MediaItem;
  onClose: () => void;
  canDelete: boolean;
  onDeleted: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!confirm('Delete this? This cannot be undone.')) return;
    setBusy(true);
    setError(null);
    try {
      // Row first (RLS-checked), then the underlying files.
      const { error } = await supabase.from('media').delete().eq('id', item.id);
      if (error) throw error;
      const paths = [item.path, ...(item.posterPath ? [item.posterPath] : [])];
      await supabase.storage.from('media').remove(paths);
      onDeleted();
    } catch {
      setError('Could not delete.');
      setBusy(false);
    }
  }

  async function download() {
    setBusy(true);
    setError(null);
    try {
      // fetch to blob so the browser saves the original instead of navigating
      const res = await fetch(mediaUrl(item));
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.originalName ?? 'dump';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Could not download — try opening it directly.');
    } finally {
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

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/95">
      <header className="safe-top flex items-center justify-between px-4 py-3">
        <button
          onClick={onClose}
          className="no-select px-2 py-1 text-[0.95rem] text-white/70"
        >
          Close
        </button>
        <div className="flex gap-2">
          {canDelete && (
            <button
              onClick={remove}
              disabled={busy}
              className="no-select px-2 py-1 text-sm font-bold text-coral disabled:opacity-50"
            >
              Delete
            </button>
          )}
          <button
            onClick={share}
            className="no-select px-2 py-1 text-sm font-bold text-white"
          >
            Share
          </button>
          <button
            onClick={download}
            disabled={busy}
            className="no-select rounded-full bg-magenta px-4 py-1.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {busy ? '…' : 'Download'}
          </button>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center overflow-hidden p-2">
        {item.kind === 'video' ? (
          <video
            src={mediaUrl(item)}
            poster={posterUrl(item) ?? undefined}
            controls
            playsInline
            className="max-h-full max-w-full"
          />
        ) : (
          <img
            src={mediaUrl(item)}
            alt={item.originalName ?? 'photo'}
            className="max-h-full max-w-full object-contain"
          />
        )}
      </main>
      {error && (
        <p className="px-4 pb-4 text-center text-sm text-coral">{error}</p>
      )}
    </div>
  );
}
