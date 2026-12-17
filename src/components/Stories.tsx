import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { haptic } from '../lib/haptics';
import { avatarFor } from '../lib/profile';
import { timeAgo } from '../lib/comments';
import { mediaUrl, posterUrl, thumbUrl, type MediaItem } from '../lib/media';

export type StorySlide = {
  item: MediaItem;
  ownerName: string;
  ownerAvatar: string | null;
  groupName: string | null;
  reactions: { emoji: string; count: number }[];
};

const DURATION = 3800;

/**
 * Fullscreen story viewer: progress bars, tap zones, auto-advance.
 * Each slide shows the photo/video, who posted it, which group, and
 * the reactions it pulled.
 */
export function StoryViewer({ slides, onClose }: { slides: StorySlide[]; onClose: () => void }) {
  const [idx, setIdx] = useState(0);
  const timer = useRef<number | null>(null);

  const close = () => {
    if (timer.current) window.clearTimeout(timer.current);
    onClose();
  };

  const advance = (dir: 1 | -1) => {
    const next = idx + dir;
    haptic.light();
    if (next >= 0 && next < slides.length) setIdx(next);
    else close();
  };

  useEffect(() => {
    timer.current = window.setTimeout(() => advance(1), DURATION);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  const slide = slides[idx];
  if (!slide) return null;
  const { item } = slide;

  return (
    <div className="viewer-in fixed inset-0 z-[90] bg-black">
      {/* progress bars */}
      <div className="absolute inset-x-0 top-0 z-20 flex gap-1 px-3 pt-3">
        {slides.map((s, i) => (
          <span key={s.item.id} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/25">
            <span
              className={`block h-full bg-white ${i === idx ? 'story-bar' : ''}`}
              style={{
                width: i < idx ? '100%' : i === idx ? undefined : '0%',
                animationDuration: `${DURATION}ms`,
              }}
            />
          </span>
        ))}
      </div>

      {/* header */}
      <div className="absolute inset-x-0 top-0 z-20 flex items-center gap-2.5 px-4 pt-7">
        <img
          src={avatarFor(slide.ownerAvatar, item.ownerId)}
          alt=""
          className="size-8 rounded-full border border-white/30 object-cover"
        />
        <span className="text-sm font-bold text-white drop-shadow">{slide.ownerName}</span>
        <span className="text-xs text-white/60">{timeAgo(item.createdAt)}</span>
        {slide.groupName && (
          <span className="max-w-28 truncate rounded-full bg-white/15 px-2 py-0.5 text-[0.65rem] font-bold text-white/90 backdrop-blur-sm">
            {slide.groupName}
          </span>
        )}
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

      {/* media — clipped to the viewport, always contained */}
      <div key={item.id} className="fade-in absolute inset-0 overflow-hidden">
        {item.kind === 'video' ? (
          <video
            src={mediaUrl(item)}
            poster={posterUrl(item) ?? undefined}
            autoPlay
            muted
            playsInline
            className="size-full object-contain"
          />
        ) : (
          <img
            src={mediaUrl(item)}
            alt=""
            className="size-full object-contain"
            draggable={false}
          />
        )}
      </div>

      {/* reactions it got */}
      {slide.reactions.length > 0 && (
        <div className="absolute inset-x-0 bottom-6 z-20 flex justify-center gap-2 px-4">
          {slide.reactions.slice(0, 4).map((r) => (
            <span
              key={r.emoji}
              className="flex items-center gap-1 rounded-full bg-black/55 px-3 py-1.5 text-sm font-bold text-white backdrop-blur-sm"
            >
              {r.emoji}
              {r.count > 1 && <span className="text-xs text-white/70">×{r.count}</span>}
            </span>
          ))}
        </div>
      )}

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
  );
}

/**
 * The Home "fresh" bubble: ONE gradient highlight that opens every photo
 * posted in your groups in the last 24 hours, story-style. Once watched,
 * the ring goes gray (IG-style) until something new lands.
 */
const SEEN_KEY = 'dump:stories-seen-at';

export function HomeStoryBubble({ slides }: { slides: StorySlide[] }) {
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(() => localStorage.getItem(SEEN_KEY) ?? '');
  if (slides.length === 0) return null;

  const unseen = slides.filter((s) => s.item.createdAt > seenAt).length;
  const latest = slides[0]!;

  const close = () => {
    // mark everything on screen right now as seen
    try {
      localStorage.setItem(SEEN_KEY, latest.item.createdAt);
    } catch {
      /* private mode — fine, it just re-freshes next visit */
    }
    setSeenAt(latest.item.createdAt);
    setOpen(false);
  };

  return (
    <>
      <button
        onClick={() => {
          haptic.tap();
          setOpen(true);
        }}
        className="no-select flex flex-col items-center gap-1.5"
      >
        <span
          className={`block size-16 shrink-0 overflow-hidden rounded-full p-[2.5px] transition active:scale-95 ${
            unseen > 0 ? 'story-ring' : 'ring-2 ring-line'
          }`}
        >
          <span className="block size-full overflow-hidden rounded-full border-2 border-ink">
            <img
              src={
                latest.item.kind === 'video'
                  ? posterUrl(latest.item) ?? thumbUrl(latest.item, 160)
                  : thumbUrl(latest.item, 160)
              }
              alt=""
              loading="lazy"
              className="block size-full object-cover"
            />
          </span>
        </span>
        <span className="text-[0.65rem] font-bold text-paper/80">
          {unseen > 0 ? `fresh · ${unseen} new` : 'last 24h'}
        </span>
      </button>
      {open && <StoryViewer slides={slides} onClose={close} />}
    </>
  );
}
