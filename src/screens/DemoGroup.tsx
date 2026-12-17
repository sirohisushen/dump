import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, X } from 'lucide-react';
import { ScribbleArrow, ScribbleUnderline } from '../components/Scribbles';

/**
 * The sample dump — a fully hardcoded, static group that ships with the
 * app. No database, no auth, no cost: just local files under /demo/.
 * Everyone sees the same thing; removal is a local localStorage flag.
 *
 * Photos: drop 1.jpg, 2.jpeg … 10.jpg into public/demo/ (see README).
 * PFPs: deterministic generated avatars (DiceBear) so it feels like a
 * real, lived-in friend group without any real people's photos.
 */

const REMOVED_KEY = 'dump:demo-removed';
const REACTIONS = ['🤙', '💀', '🔥', '😭', '🫶', '👀', '🤡'];

type DemoMember = { name: string; seed: string };
const MEMBERS: DemoMember[] = [
  { name: 'aarav', seed: 'aarav-shaka' },
  { name: 'zoya', seed: 'zoya-wander' },
  { name: 'kabir', seed: 'kabir-cooked' },
  { name: 'meher', seed: 'meher-glow' },
  { name: 'dev', seed: 'dev-scooter' },
];

const avatar = (seed: string) =>
  `https://api.dicebear.com/9.x/adventurer/svg?seed=${seed}&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc`;

/** Member lookup — indices are hardcoded data, always valid. */
const member = (i: number) => MEMBERS[i]!;

type DemoPhoto = {
  file: string;
  member: number;
  caption?: string;
  reactions: [string, number][];
  comments?: { member: number; text: string }[];
};

const PHOTOS: DemoPhoto[] = [
  {
    file: '1.jpg',
    member: 0,
    caption: 'day one, beach at 3pm 🌊',
    reactions: [['🔥', 6], ['🤙', 4], ['💀', 2]],
    comments: [
      { member: 1, text: 'ok this is unreal' },
      { member: 2, text: 'send this to me in full res' },
    ],
  },
  {
    file: '2.jpeg',
    member: 1,
    reactions: [['🤙', 5], ['😭', 2]],
    comments: [{ member: 3, text: 'MOOD' }],
  },
  {
    file: '3.jpeg',
    member: 2,
    caption: 'the shack had ONE job',
    reactions: [['😭', 7], ['🤡', 3]],
    comments: [{ member: 0, text: 'bro the waiter was so done 😭' }],
  },
  { file: '4.jpeg', member: 3, reactions: [['🔥', 4], ['👀', 2]], comments: [{ member: 4, text: 'frames ??' }] },
  {
    file: '5.jpeg',
    member: 4,
    caption: 'scooter gang 🛵',
    reactions: [['🤙', 6], ['🔥', 3]],
    comments: [{ member: 1, text: 'legendary' }],
  },
  { file: '6.jpeg', member: 0, reactions: [['💀', 5]], comments: [{ member: 2, text: 'we look so cooked' }] },
  {
    file: '7.jpeg',
    member: 1,
    caption: 'sunrise hits different when you never slept',
    reactions: [['🤙', 8], ['🔥', 5], ['😭', 3]],
    comments: [
      { member: 3, text: 'print this one fr' },
      { member: 4, text: 'wallpaper. immediately.' },
    ],
  },
  { file: '8.jpeg', member: 2, reactions: [['🔥', 3], ['🤙', 2]] },
  {
    file: '9.jpeg',
    member: 3,
    caption: 'last night 🫠',
    reactions: [['😭', 6], ['🫶', 4]],
    comments: [{ member: 0, text: 'we HAVE to do this again' }],
  },
  { file: '10.jpg', member: 4, reactions: [['🤙', 7], ['💀', 2], ['🔥', 2]] },
];

export function demoRemoved(): boolean {
  try {
    return localStorage.getItem(REMOVED_KEY) === '1';
  } catch {
    return false;
  }
}

export function removeDemo(): void {
  try {
    localStorage.setItem(REMOVED_KEY, '1');
  } catch {
    /* private mode — demo just stays */
  }
}

/** The sample-dump screen at /demo — static, interactive-lite, removable. */
export function DemoGroup() {
  const navigate = useNavigate();
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const [hintOpen, setHintOpen] = useState(true);
  // local-only reaction toggles, in memory — nothing here is persisted
  const [myReactions, setMyReactions] = useState<Record<string, Set<string>>>({});

  const photos = useMemo(
    () => PHOTOS.filter((p) => p.file !== null),
    [],
  );

  function toggleReaction(idx: number, emoji: string) {
    const key = PHOTOS[idx]!.file;
    setMyReactions((prev) => {
      const mine = new Set(prev[key] ?? []);
      if (mine.has(emoji)) mine.delete(emoji);
      else mine.add(emoji);
      return { ...prev, [key]: mine };
    });
  }

  const open = openIdx !== null ? PHOTOS[openIdx] : null;

  return (
    <div className="safe-top safe-bottom min-h-dvh bg-ink">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-line bg-ink/85 px-4 backdrop-blur-lg">
        <button
          onClick={() => navigate(-1)}
          className="no-select -ml-2 grid size-9 place-items-center rounded-full text-muted transition active:scale-90"
          aria-label="Back"
        >
          <ArrowLeft size={20} strokeWidth={2.5} />
        </button>
        <h1 className="max-w-44 truncate text-[0.95rem] font-black tracking-tight">
          goa trip 🌴
        </h1>
        <span className="rounded-full border border-line px-2 py-0.5 text-[0.6rem] font-black uppercase tracking-widest text-muted">
          sample
        </span>
      </header>

      {hintOpen && (
        <div className="relative mx-4 mt-3 rounded-2xl border border-line bg-card px-4 py-3.5">
          <button
            onClick={() => setHintOpen(false)}
            aria-label="Dismiss"
            className="no-select absolute right-2 top-2 grid size-7 place-items-center rounded-full text-muted transition active:scale-90"
          >
            <X size={15} strokeWidth={2.5} />
          </button>
          <p className="pr-6 text-sm font-black">a dump that already happened</p>
          <p className="mt-1 pr-4 text-xs leading-relaxed text-muted">
            This is a sample group, same for everyone. Open a photo, tap the
            reactions, download in full-res. Yours will look like this after
            the first hangout.
          </p>
          <ScribbleUnderline className="mt-1 h-3 w-28 text-magenta" />
        </div>
      )}

      {/* squad preview */}
      <div className="flex items-center gap-2 px-4 pt-3">
        <div className="flex -space-x-2">
          {MEMBERS.map((m) => (
            <img
              key={m.seed}
              src={avatar(m.seed)}
              alt=""
              loading="lazy"
              className="size-7 rounded-full border-2 border-ink bg-card object-cover"
            />
          ))}
        </div>
        <span className="text-xs text-muted">5 people · 10 dumps · last week</span>
      </div>

      <main className="columns-2 gap-2 px-2 pb-28 pt-10 [&>*]:mb-2 [&>*]:break-inside-avoid">
        {photos.map((p, i) => {
          const counts = countReactions(p, myReactions);
          return (
            <div key={p.file} className="relative">
              {/* scribble coaching on the first two tiles */}
              {hintOpen && i === 0 && (
                <>
                  <span className="absolute -top-8 left-10 z-10 text-[0.65rem] font-black text-magenta">
                    tap to open
                  </span>
                  <ScribbleArrow
                    className="absolute -top-8 left-1 z-10 size-9 -rotate-[35deg] text-magenta"
                  />
                </>
              )}
              {hintOpen && i === 1 && (
                <>
                  <span className="absolute -bottom-7 right-8 z-10 text-[0.65rem] font-black text-magenta">
                    tap a reaction
                  </span>
                  <ScribbleArrow
                    className="absolute -bottom-2 right-2 z-10 size-8 rotate-[145deg] text-magenta"
                  />
                </>
              )}
              <button
                onClick={() => setOpenIdx(i)}
                className="no-select relative block w-full overflow-hidden rounded-xl bg-surface text-left transition active:scale-[0.98]"
              >
              <img
                src={`/demo/${p.file}`}
                alt={p.caption ?? 'sample dump'}
                loading="lazy"
                decoding="async"
                className="w-full object-cover"
              />
              <span className="pointer-events-none absolute left-1.5 top-1.5">
                <img
                  src={avatar(member(p.member).seed)}
                  alt=""
                  className="size-6 rounded-full object-cover ring-2 ring-black/50"
                />
              </span>
              {counts.length > 0 && (
                <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1">
                  {counts.slice(0, 3).map(([emoji, n]) => (
                    <span
                      key={emoji}
                      className="flex items-center gap-0.5 rounded-full bg-black/65 px-2 py-1 text-base backdrop-blur-sm"
                    >
                      {emoji}
                      {n > 1 && <span className="text-[0.65rem] font-bold text-white/80">{n}</span>}
                    </span>
                  ))}
                </span>
              )}
            </button>
            </div>
          );
        })}
      </main>

      {/* static viewer */}
      {open && openIdx !== null && (
        <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-black/95">
          {hintOpen && (
            <div className="absolute right-5 top-16 z-20 flex flex-col items-end gap-0.5">
              <span className="text-[0.65rem] font-black text-magenta">
                full-res, zero compression
              </span>
              <ScribbleArrow className="size-8 -rotate-[100deg] text-magenta" />
            </div>
          )}
          <header className="safe-top relative z-10 flex items-center justify-between px-4 py-3">
            <button
              onClick={() => setOpenIdx(null)}
              aria-label="Close"
              className="no-select grid size-9 place-items-center rounded-full text-white/70 transition active:scale-90"
            >
              <X size={22} strokeWidth={2.5} />
            </button>
            <div className="flex items-center gap-2">
              <img
                src={avatar(member(open.member).seed)}
                alt=""
                className="size-7 rounded-full object-cover"
              />
              <span className="text-sm font-bold text-white/90">{member(open.member).name}</span>
            </div>
            <a
              href={`/demo/${open.file}`}
              download={`dump-${open.file}`}
              aria-label="Download full resolution"
              className="no-select grid size-10 place-items-center rounded-full bg-magenta text-on-accent transition active:scale-90"
            >
              <Download size={17} strokeWidth={2.5} />
            </a>
          </header>

          <main className="relative z-10 flex flex-1 items-center justify-center overflow-hidden p-2">
            <img
              src={`/demo/${open.file}`}
              alt={open.caption ?? 'sample dump'}
              className="max-h-full max-w-full object-contain"
            />
          </main>

          <footer className="safe-bottom relative z-10 px-4 pb-3">
            {open.caption && (
              <p className="mx-auto mb-2 w-fit max-w-full rounded-full bg-black/40 px-4 py-1.5 text-center text-sm text-white/90 backdrop-blur-sm">
                {open.caption}
              </p>
            )}
            <div className="overflow-x-auto rounded-full border border-line bg-surface/80 backdrop-blur-lg">
              <div className="mx-auto flex w-max items-center gap-1 px-2 py-2.5">
                {REACTIONS.map((emoji) => {
                  const mine = myReactions[open.file]?.has(emoji) ?? false;
                  const base = open.reactions.find(([e]) => e === emoji)?.[1] ?? 0;
                  const count = base + (mine ? 1 : 0);
                  return (
                    <button
                      key={emoji}
                      onClick={() => toggleReaction(openIdx, emoji)}
                      className={`flex shrink-0 items-center gap-0.5 rounded-full px-2.5 py-2 text-[1.8rem] leading-none transition active:scale-90 ${
                        mine ? 'bg-magenta-tint ring-1 ring-magenta' : ''
                      }`}
                    >
                      {emoji}
                      {count > 0 && (
                        <span className="ml-0.5 text-[0.7rem] font-bold text-white/70">{count}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            {open.comments && open.comments.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {open.comments.map((c, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs text-muted">
                    <img
                      src={avatar(member(c.member).seed)}
                      alt=""
                      className="size-5 rounded-full object-cover"
                    />
                    <span className="font-bold text-paper/90">{member(c.member).name}</span>
                    {c.text}
                  </li>
                ))}
              </ul>
            )}
            <p className="pt-2 text-center text-[0.65rem] text-muted">
              sample dump, yours would have every photo from the night 🤙
            </p>
          </footer>
        </div>
      )}
    </div>
  );
}

/** Seeded counts + my local toggles, merged. */
function countReactions(
  p: DemoPhoto,
  mine: Record<string, Set<string>>,
): [string, number][] {
  const map = new Map<string, number>();
  for (const [emoji, n] of p.reactions) map.set(emoji, n);
  for (const emoji of mine[p.file] ?? []) {
    map.set(emoji, (map.get(emoji) ?? 0) + 1);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

/** The Home tile entry (only when not removed). Removal is local-only. */
export function DemoTile() {
  const [gone, setGone] = useState(demoRemoved);
  const [confirming, setConfirming] = useState(false);
  if (gone) return null;

  return (
    <div className="relative">
      {confirming && (
        <div className="absolute -top-2 right-0 z-10 flex gap-1 rounded-full border border-line bg-surface px-2 py-1 shadow-xl">
          <button
            onClick={() => {
              removeDemo();
              setGone(true);
            }}
            className="no-select rounded-full bg-coral px-3 py-1 text-[0.65rem] font-black text-white"
          >
            remove
          </button>
          <button
            onClick={() => setConfirming(false)}
            className="no-select rounded-full px-2 py-1 text-[0.65rem] font-bold text-muted"
          >
            keep
          </button>
        </div>
      )}
      <Link
        to="/demo"
        className="no-select relative block aspect-square overflow-hidden rounded-card border border-line bg-surface transition active:scale-[0.97]"
      >
        <div className="flex size-full gap-0.5">
          <div className="flex h-full w-1/2 flex-col gap-0.5">
            <img src="/demo/1.jpg" alt="" loading="lazy" className="min-h-0 w-full flex-1 object-cover" />
            <img src="/demo/3.jpeg" alt="" loading="lazy" className="min-h-0 w-full flex-1 object-cover" />
          </div>
          <div className="flex h-full w-1/2 flex-col gap-0.5">
            <img src="/demo/2.jpeg" alt="" loading="lazy" className="min-h-0 w-full flex-1 object-cover" />
            <img src="/demo/4.jpeg" alt="" loading="lazy" className="min-h-0 w-full flex-1 object-cover" />
          </div>
        </div>
        <button
          onClick={(e) => {
            e.preventDefault();
            setConfirming((v) => !v);
          }}
          aria-label="Remove sample"
          className="absolute right-2 top-2 z-10 grid size-7 place-items-center rounded-full bg-black/50 text-white/80 backdrop-blur-sm transition active:scale-90"
        >
          <X size={14} strokeWidth={2.5} />
        </button>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2.5 pb-2 pt-6">
          <p className="flex items-center gap-1.5 truncate text-[0.8rem] font-black">
            goa trip 🌴
            <span className="rounded-full border border-line px-1.5 py-0.5 text-[0.55rem] font-black uppercase tracking-widest text-white/60">
              sample
            </span>
          </p>
          <p className="text-[0.62rem] text-white/60">10 dumps · 5 people · tap to look around</p>
        </div>
      </Link>
    </div>
  );
}
