import { Link, useNavigate } from 'react-router-dom';
import { Download, Heart, Link2 } from 'lucide-react';
import { Button } from '../components/Button';
import { Logo, ShakaMark } from '../components/Logo';
import {
  ScribbleArrow,
  ScribbleBurst,
  ScribbleHeart,
  ScribbleUnderline,
} from '../components/Scribbles';

/** Landing page. Signed-out visitors only — small, honest, under development. */
export function Welcome() {
  const navigate = useNavigate();

  return (
    <div className="safe-top safe-bottom flex min-h-dvh flex-col px-6">
      <header className="flex h-14 items-center justify-between">
        <Logo size={22} />
        {/* under-development die-cut badge */}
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
        <p className="mx-auto mt-5 max-w-80 text-center text-[0.95rem] leading-relaxed text-muted">
          dump is the shared album for hangouts. make a dump, share the link,
          everyone drops their pics and vids — react, comment, collage, and
          download it all in full-res. no app store, no &ldquo;send me the
          pics&rdquo; in the group chat.
        </p>

        {/* ctas */}
        <div className="mx-auto mt-7 w-full max-w-72">
          <Button onClick={() => navigate('/auth')}>get started — it&apos;s free</Button>
          <button
            onClick={() => navigate('/demo')}
            className="no-select mt-3 flex w-full items-center justify-center gap-1.5 text-sm font-bold text-muted transition active:opacity-60"
          >
            or peek at a sample dump
            <ScribbleArrow className="inline size-5 -rotate-[18deg] text-magenta" />
          </button>
        </div>

        {/* what it does */}
        <div className="mx-auto mt-10 grid w-full max-w-88 grid-cols-3 gap-2.5">
          {(
            [
              { icon: Link2, title: 'one link', copy: 'open it and you’re in. no install.' },
              { icon: Heart, title: 'react live', copy: 'emojis, comments, chaos.' },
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

        {/* sticker strip — pure personality */}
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
        <p className="pb-3 text-center text-[0.7rem] text-muted">
          we&apos;re still building — things might break. that&apos;s the fun part. 🤙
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
