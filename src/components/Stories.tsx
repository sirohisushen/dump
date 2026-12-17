import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { haptic } from '../lib/haptics';
import { avatarFor } from '../lib/profile';
import { mediaUrl, posterUrl, thumbUrl, type MediaItem } from '../lib/media';

type Owner = { name: string; avatar: string | null };

const WINDOW_MS = 24 * 60 * 60 * 1000;
const DURATION = 3800;

type Story = { ownerId: string; items: MediaItem[]; latest: string };

/**
 * IG-style stories row: one bubble per person who dumped in the last 24h,
 * tap-through fullscreen viewer with progress bars. Local-only "seen"
 * state (per group), zero backend.
 */
export function Stories({
  items,
  owners,
  groupId,
}: {
  items: MediaItem[];
  owners: Record<string, Owner>;
  groupId: string;
}) {
  const seenKey = `dump:stories-seen:${groupId}`;
  const [seen, setSeen] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem(seenKey) ?? '{}') as Record<string, string>;
    } catch {
      return {};
    }
  });
  const [open, setOpen] = useState<number | null>(null); // story index
  const [slide, setSlide] = useState(0); // item index within story
  const timer = useRef<number | null>(null);

  const stories = useMemo<Story[]>(() => {
    const cutoff = Date.now() - WINDOW_MS;
    const byOwner = new Map<string, MediaItem[]>();
    for (const item of items) {
      if (new Date(item.createdAt).getTime() < cutoff) continue;
      const list = byOwner.get(item.ownerId);
      if (list) list.push(item);
      else byOwner.set(item.ownerId, [item]);
    }
    return [...byOwner.entries()]
      .map(([ownerId, list]) => {
        list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
        return { ownerId, items: list, latest: list[0]?.createdAt ?? '' };
      })
      .sort((a, b) => (a.latest < b.latest ? 1 : -1));
  }, [items]);

  // persist seen marks (latest createdAt per owner)
  useEffect(() => {
    if (Object.keys(seen).length === 0) return;
    try {
      localStorage.setItem(seenKey, JSON.stringify(seen));
    } catch {
      /* private mode — seen just won't persist */
    }
  }, [seen, seenKey]);

  // mark opened story as seen
  useEffect(() => {
    if (open === null) return;
    const story = stories[open];
    if (!story) return;
    setSeen((prev) => ({ ...prev, [story.ownerId]: story.latest }));
  }, [open, stories]);

  const close = () => {
    if (timer.current) window.clearTimeout(timer.current);
    setOpen(null);
  };

  const advance = (dir: 1 | -1) => {
    if (open === null) return;
    const story = stories[open];
    if (!story) return close();
    const nextSlide = slide + dir;
    if (nextSlide >= 0 && nextSlide < story.items.length) {
      haptic.light();
      setSlide(nextSlide);
      return;
    }
    const nextStory = open + dir;
    if (nextStory >= 0 && nextStory < stories.length) {
      haptic.light();
      setOpen(nextStory);
      setSlide(dir === 1 ? 0 : Math.max(0, (stories[nextStory]?.items.length ?? 1) - 1));
      return;
    }
    haptic.light();
    close();
  };

  // auto-advance
  useEffect(() => {
    if (open === null) return;
    timer.current = window.setTimeout(() => advance(1), DURATION);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, slide]);

  if (stories.length === 0) return null;

  const story = open !== null ? stories[open] : null;
  const item = story?.items[slide];

  return (
    <>
      {/* bubble row */}
      <div className="no-scrollbar -mx-1 flex gap-3.5 overflow-x-auto px-5 pb-1 pt-3">
        {stories.map((s, i) => {
          const unseen = (seen[s.ownerId] ?? '') < s.latest;
          const first = s.items[0];
          return (
            <button
              key={s.ownerId}
              onClick={() => {
                haptic.light();
                setOpen(i);
                setSlide(0);
              }}
              className="no-select flex w-16 shrink-0 flex-col items-center gap-1.5"
            >
              <span
                className={`grid size-16 place-items-center rounded-full p-[2.5px] transition active:scale-95 ${
                  unseen ? 'story-ring' : 'ring-2 ring-line'
                }`}
              >
                {first && (
                  <img
                    src={first.kind === 'video' ? posterUrl(first) ?? thumbUrl(first, 160) : thumbUrl(first, 160)}
                    alt=""
                    loading="lazy"
                    className="size-full rounded-full border-2 border-ink object-cover"
                  />
                )}
              </span>
              <span className="w-full truncate text-center text-[0.65rem] font-bold text-paper/80">
                {owners[s.ownerId]?.name.split(' ')[0] ?? 'someone'}
              </span>
            </button>
          );
        })}
      </div>

      {/* fullscreen story viewer */}
      {story && item && (
        <div className="viewer-in fixed inset-0 z-[90] bg-black">
          {/* progress bars */}
          <div className="absolute inset-x-0 top-0 z-20 flex gap-1 px-3 pt-3">
            {story.items.map((it, i) => (
              <span key={it.id} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/25">
                <span
                  className={`block h-full bg-white ${i === slide ? 'story-bar' : ''}`}
                  style={{
                    width: i < slide ? '100%' : i === slide ? undefined : '0%',
                    animationDuration: `${DURATION}ms`,
                  }}
                />
              </span>
            ))}
          </div>

          {/* header */}
          <div className="absolute inset-x-0 top-0 z-20 flex items-center gap-2.5 px-4 pt-7">
            <img
              src={avatarFor(owners[story.ownerId]?.avatar ?? null, story.ownerId)}
              alt=""
              className="size-8 rounded-full border border-white/30 object-cover"
            />
            <span className="text-sm font-bold text-white drop-shadow">
              {owners[story.ownerId]?.name ?? 'someone'}
            </span>
            <span className="text-xs text-white/60">
              {Math.max(1, Math.round((Date.now() - new Date(item.createdAt).getTime()) / 60000))}m
            </span>
            <button
              onClick={() => {
                haptic.light();
                close();
              }}
              aria-label="Close stories"
              className="no-select ml-auto grid size-9 place-items-center text-white/90"
            >
              <X size={22} strokeWidth={2.5} />
            </button>
          </div>

          {/* media */}
          <div key={item.id} className="fade-in absolute inset-0 grid place-items-center">
            {item.kind === 'video' ? (
              <video
                src={mediaUrl(item)}
                poster={posterUrl(item) ?? undefined}
                autoPlay
                muted
                playsInline
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <img
                src={mediaUrl(item)}
                alt=""
                className="max-h-full max-w-full object-contain"
                draggable={false}
              />
            )}
          </div>

          {/* tap zones */}
          <button
            aria-label="Previous"
            onClick={() => advance(-1)}
            className="absolute bottom-0 left-0 top-16 w-1/3 cursor-default"
          />
          <button
            aria-label="Next"
            onClick={() => advance(1)}
            className="absolute bottom-0 right-0 top-16 w-2/3 cursor-default"
          />
        </div>
      )}
    </>
  );
}
