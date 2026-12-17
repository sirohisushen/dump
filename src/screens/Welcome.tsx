import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, Heart, Link2 } from 'lucide-react';
import { Button } from '../components/Button';
import { Logo, ShakaMark } from '../components/Logo';
import {
  ScribbleArrow,
  ScribbleBurst,
  ScribbleCircle,
  ScribbleHeart,
  ScribbleUnderline,
} from '../components/Scribbles';
import { applyTheme, getThemeId, THEMES } from '../lib/theme';
import { haptic } from '../lib/haptics';

/* made-for chips: one colorway each, baseuikit sticker-dump style */
const MADE_FOR = [
  { label: 'friend groups', color: '#FF1E56', tilt: '-3deg' },
  { label: 'trips', color: '#FF9F1C', tilt: '2deg' },
  { label: 'parties', color: '#7C5CFF', tilt: '-2deg' },
  { label: 'concerts', color: '#2DD4BF', tilt: '3deg' },
  { label: 'random tuesdays', color: '#5EA8FF', tilt: '-1.5deg' },
];

/** Landing page. Signed-out visitors only. */
export function Welcome() {
  const navigate = useNavigate();
  const [themeId, setThemeId] = useState(getThemeId);

  const cycleTheme = (dir: 1 | -1) => {
    const idx = THEMES.findIndex((t) => t.id === themeId);
    const next = THEMES[(idx + dir + THEMES.length) % THEMES.length] ?? THEMES[0]!;
    haptic.light();
    setThemeId(next.id);
    applyTheme(next.id);
  };

  return (
    <div className="safe-top safe-bottom flex min-h-dvh flex-col px-6">
      <header className="flex h-14 items-center justify-between">
        <Logo size={22} />
        <span className="die-cut rotate-3 select-none rounded-full border border-line bg-card px-3 py-1 text-[0.6rem] font-black uppercase tracking-[0.18em] text-magenta shadow-sm">
          under development
        </span>
      </header>

      <main className="flex flex-1 flex-col justify-center">
        {/* hero */}
        <div className="relative mx-auto w-fit py-2">
          <ScribbleBurst
            className="absolute -inset-4 size-[calc(100%+2rem)] text-magenta/40"
            style={{ animationDelay: '0.2s' }}
          />
          <ScribbleHeart
            className="absolute -right-7 -top-3 size-12 rotate-12 text-magenta"
            style={{ animationDelay: '0.8s' }}
          />
          <ShakaMark size={88} className="relative" />
        </div>

        <h1 className="mt-4 text-center text-4xl font-black leading-[1.05] tracking-tighter">
          every photo from the night,
          <br />
          <span className="relative inline-block">
            one link.
            <ScribbleUnderline
              className="absolute -bottom-2 left-0 h-4 w-full text-magenta"
              style={{ animationDelay: '0.5s' }}
            />
          </span>
        </h1>
        <p className="mt-4 text-center text-lg font-black tracking-tight">
          the shared album for friend groups.
        </p>
        <p className="mx-auto mt-1.5 max-w-80 text-center text-[0.9rem] leading-relaxed text-muted">
          made for the group chat that ends every night with &ldquo;send me
          the pics&rdquo;.
        </p>

        {/* made for — one colorway each, baseuikit sticker-dump */}
        <div className="mx-auto mt-6 flex max-w-88 flex-wrap items-center justify-center gap-2 select-none">
          {MADE_FOR.map(({ label, color, tilt }) => (
            <span
              key={label}
              className="rounded-[10px] border-2 border-white px-2.5 py-1 text-[0.7rem] font-black text-white shadow-[0_6px_16px_rgba(0,0,0,0.35)]"
              style={{ background: color, transform: `rotate(${tilt})` }}
            >
              {label}
            </span>
          ))}
        </div>

        {/* how it works */}
        <div className="mx-auto mt-9 flex w-full max-w-88 flex-col gap-3">
          {(
            [
              { n: '1', title: 'make a dump', copy: 'one group per hangout. takes 10 seconds.' },
              { n: '2', title: 'share the link', copy: 'nobody signs up, nobody installs. tap and you’re in.' },
              { n: '3', title: 'everyone dumps', copy: 'pics, vids, reactions, comments. live.' },
            ] as const
          ).map(({ n, title, copy }) => (
            <div key={n} className="flex items-center gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-card text-sm font-black text-magenta">
                {n}
              </span>
              <p className="text-sm">
                <span className="font-black">{title}</span>
                <span className="text-muted"> {copy}</span>
              </p>
            </div>
          ))}
        </div>

        {/* sample dump callout — real thumbnail, baseuikit collage */}
        <div className="relative mx-auto mt-9 w-full max-w-88">
          <ScribbleCircle
            className="pointer-events-none absolute -inset-3 z-10 size-[calc(100%+1.5rem)] text-magenta/70"
            style={{ animationDelay: '0.4s' }}
          />
          <button
            onClick={() => navigate('/demo')}
            className="no-select relative flex w-full items-center gap-3.5 rounded-card border border-line bg-card p-3.5 text-left transition active:scale-[0.98]"
          >
            {/* the actual masonry grid from the sample dump */}
            <span className="flex h-20 w-24 shrink-0 gap-0.5 overflow-hidden rounded-xl">
              <span className="flex h-full w-1/2 flex-col gap-0.5">
                <img src="/demo/1.jpg" alt="" loading="lazy" className="min-h-0 w-full flex-1 object-cover" />
                <img src="/demo/3.jpeg" alt="" loading="lazy" className="min-h-0 w-full flex-1 object-cover" />
              </span>
              <span className="flex h-full w-1/2 flex-col gap-0.5">
                <img src="/demo/2.jpeg" alt="" loading="lazy" className="min-h-0 w-full flex-1 object-cover" />
                <img src="/demo/4.jpeg" alt="" loading="lazy" className="min-h-0 w-full flex-1 object-cover" />
              </span>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-black">try the sample dump</span>
              <span className="mt-0.5 block text-xs leading-snug text-muted">
                preloaded, poke around, react. nothing is saved.
              </span>
            </span>
            <ScribbleArrow className="ml-auto size-7 -rotate-[20deg] shrink-0 text-magenta" />
          </button>
        </div>

        {/* why it wins */}
        <div className="mx-auto mt-8 grid w-full max-w-88 grid-cols-3 gap-2.5">
          {(
            [
              { icon: Link2, title: 'one link', copy: 'no app, no accounts for friends.' },
              { icon: Heart, title: 'stays alive', copy: 'reactions and comments after the night.' },
              { icon: Download, title: 'full-res', copy: 'everyone takes the night home.' },
            ] as const
          ).map(({ icon: Icon, title, copy }, i) => (
            <div
              key={title}
              className={`rounded-card border border-line bg-card p-3 ${i % 2 ? 'rotate-[1.2deg]' : '-rotate-[1.2deg]'}`}
            >
              <span className="grid size-8 place-items-center rounded-full bg-magenta-tint text-magenta">
                <Icon size={15} strokeWidth={2.5} />
              </span>
              <p className="mt-2 text-xs font-black">{title}</p>
              <p className="mt-0.5 text-[0.65rem] leading-snug text-muted">{copy}</p>
            </div>
          ))}
        </div>

        {/* sticker strip */}
        <div className="mt-8 flex items-center justify-center gap-2 select-none">
          {['🤙', '💀', '🔥', '📸', '👀'].map((e, i) => (
            <span
              key={e}
              className={`die-cut row-in grid size-9 place-items-center rounded-xl border border-line bg-card text-base shadow-sm ${
                i % 2 ? 'rotate-6' : '-rotate-6'
              }`}
              style={{ animationDelay: `${0.3 + i * 0.08}s` }}
            >
              {e}
            </span>
          ))}
        </div>
      </main>

      <footer className="pb-2 pt-6">
        <div className="mx-auto w-fit">
          <Button onClick={() => navigate('/auth')}>get started, it&apos;s free</Button>
        </div>

        {/* theme preview, this page only */}
        <div className="mt-4 flex items-center justify-center gap-2 select-none">
          <button
            onClick={() => cycleTheme(-1)}
            aria-label="Previous theme"
            className="no-select grid size-7 place-items-center rounded-full border border-line bg-card text-muted transition active:scale-90"
          >
            <ChevronLeft size={15} strokeWidth={2.5} />
          </button>
          <span className="text-[0.7rem] font-bold text-muted">
            vibe: <span className="text-paper">{THEMES.find((t) => t.id === themeId)?.name}</span>
          </span>
          <button
            onClick={() => cycleTheme(1)}
            aria-label="Next theme"
            className="no-select grid size-7 place-items-center rounded-full border border-line bg-card text-muted transition active:scale-90"
          >
            <ChevronRight size={15} strokeWidth={2.5} />
          </button>
        </div>
        <p className="mt-1.5 text-center text-[0.6rem] text-muted">
          taps re-skin the whole app, it sticks if you join
        </p>

        <p className="pb-1 pt-4 text-center text-[0.7rem] text-muted">
          we&apos;re still building, things might break. that&apos;s the fun part. 🤙
        </p>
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
