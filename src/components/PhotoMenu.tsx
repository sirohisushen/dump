import { useEffect, useRef } from 'react';
import type { MediaItem } from '../lib/media';
import { downloadMedia } from '../lib/media';
import { REACTION_EMOJIS } from '../lib/reactions';

/**
 * iOS-style context menu shown on long-press: the picked-up cell keeps
 * rendering underneath (lifted by the grid), this dims everything else and
 * pops the sticker menu. Reactions first — that's the main action.
 */
export function PhotoMenu({
  item,
  rect,
  myReactions,
  onReact,
  onClose,
}: {
  item: MediaItem;
  rect: { top: number; left: number; width: number; height: number };
  myReactions: Set<string>;
  onReact: (emoji: string) => void;
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // keep the menu on-screen if the cell sits near an edge
  const menuWidth = 280;
  const left = Math.min(
    Math.max(rect.left + rect.width / 2 - menuWidth / 2, 12),
    window.innerWidth - menuWidth - 12,
  );
  const top = Math.min(rect.top + rect.height + 12, window.innerHeight - 260);

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
        style={{ animation: 'dump-menu-pop 0.15s ease-out reverse' }}
      />
      <div
        ref={menuRef}
        className="menu-pop no-select fixed z-[60] w-[280px] rounded-3xl border border-line bg-surface/95 p-3 shadow-[0_24px_64px_rgba(0,0,0,0.6)] backdrop-blur-xl"
        style={{ left, top }}
      >
        <p className="mb-2 text-center text-[0.65rem] font-black uppercase tracking-[0.2em] text-muted">
          React
        </p>
        <div className="grid grid-cols-5 gap-1.5">
          {REACTION_EMOJIS.map((emoji) => {
            const mine = myReactions.has(emoji);
            return (
              <button
                key={emoji}
                onClick={() => onReact(emoji)}
                className={`grid aspect-square place-items-center rounded-2xl text-[2.1rem] transition active:scale-90 ${
                  mine ? 'bg-magenta-tint ring-1 ring-magenta' : 'hover:bg-card'
                }`}
              >
                {emoji}
              </button>
            );
          })}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            onClick={onClose}
            className="rounded-2xl border border-line bg-card py-2.5 text-sm font-bold transition active:scale-95"
          >
            Done
          </button>
          <button
            onClick={() => {
              void downloadMedia(item);
              onClose();
            }}
            className="rounded-2xl bg-magenta py-2.5 text-sm font-bold text-on-accent transition active:scale-95"
          >
            Download
          </button>
        </div>
      </div>
    </>
  );
}
