import { useEffect, useRef, useState } from 'react';
import type { RoughAnnotation } from 'rough-notation/lib/model';
import { supabase } from '../lib/supabase';
import { randomAvatarSeed, setAvatarSpec, type DiceSpec } from '../lib/profile';
import { applyTheme, getThemeId, THEMES } from '../lib/theme';
import { haptic } from '../lib/haptics';
import { AvatarMaker } from './AvatarMaker';
import { LogoMark } from './Logo';
import {
  ScribbleArrow,
  ScribbleBurst,
  ScribbleCircle,
  ScribbleHeart,
  ScribbleUnderline,
} from './Scribbles';

const KEY = 'dump:onboarded';

/**
 * Mini onboarding: 3 beats, hand-drawn scribble style, shows once per
 * install, skippable in one tap. Zero friction — no screens, just cards.
 */
export function Onboarding() {
  const [show, setShow] = useState(() => !localStorage.getItem(KEY));
  const [step, setStep] = useState(0);
  const annoRef = useRef<RoughAnnotation | null>(null);
  const [spec, setSpec] = useState<DiceSpec>(() => ({
    style: 'adventurer',
    seed: randomAvatarSeed(),
  }));
  const faceSavedRef = useRef(false);
  const [themeId, setThemeId] = useState(getThemeId);

  // Beat 1: hand-drawn circle around the REAL + button. Everything here is
  // fail-safe: if rough-notation can't load or the element isn't there,
  // onboarding still works — the SVG scribbles carry the visuals alone.
  useEffect(() => {
    if (step !== 0) {
      try {
        annoRef.current?.remove();
      } catch {
        /* noop */
      }
      annoRef.current = null;
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const mod = await import('rough-notation');
        if (cancelled) return;
        const el = document.querySelector<HTMLElement>('[data-onboard="new-dump"]');
        if (!el) return;
        const anno = mod.annotate(el, {
          type: 'circle',
          color: '#FF1E56',
          strokeWidth: 3,
          padding: 7,
          iterations: 2,
          animationDuration: 700,
        });
        annoRef.current = anno;
        anno.show();
      } catch {
        /* annotation is decorative — never block onboarding */
      }
    })();
    return () => {
      cancelled = true;
      try {
        annoRef.current?.remove();
      } catch {
        /* noop */
      }
      annoRef.current = null;
    };
  }, [step]);

  if (!show) return null;
  const done = () => {
    localStorage.setItem(KEY, '1');
    // save the face they picked, fire-and-forget (fail-safe: never blocks exit)
    if (!faceSavedRef.current) {
      faceSavedRef.current = true;
      supabase.auth
        .getUser()
        .then(({ data }) => (data.user ? setAvatarSpec(data.user.id, spec) : null))
        .catch(() => {});
    }
    setShow(false);
  };

  const beats = [
    {
      title: 'start a dump',
      copy: 'tap the big + below, one group per hangout. a trip, a party, a random tuesday.',
      visual: (
        <div className="relative grid place-items-center py-4">
          <ScribbleBurst className="absolute size-52 text-paper/70" style={{ animationDelay: '0.15s' }} />
          <LogoMark size={96} />
          <ScribbleArrow
            className="absolute -right-6 bottom-2 size-20 rotate-[24deg] text-magenta"
            style={{ animationDelay: '0.6s' }}
          />
        </div>
      ),
    },
    {
      title: 'share the link',
      copy: 'everyone opens it (pin if you set one) and drops their pics. no app to install.',
      visual: (
        <div className="relative grid place-items-center py-8">
          <ScribbleCircle className="absolute size-56 text-magenta" style={{ animationDelay: '0.4s' }} />
          <div className="relative z-10 flex items-center gap-2 rounded-full border border-line bg-card px-5 py-3 shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
            <span className="text-sm font-bold text-paper/80">dump.app/g/xk2b</span>
            <span className="rounded-full bg-magenta px-2 py-0.5 text-[0.6rem] font-black text-on-accent">
              copy
            </span>
          </div>
          <div className="relative z-10 mt-4 flex -space-x-2">
            {['S', 'J', 'M'].map((c) => (
              <span
                key={c}
                className="grid size-9 place-items-center rounded-full border-2 border-ink bg-magenta text-xs font-black text-on-accent"
              >
                {c}
              </span>
            ))}
            <span className="grid size-9 place-items-center rounded-full border-2 border-ink bg-card text-xs font-black text-muted">
              +7
            </span>
          </div>
        </div>
      ),
    },
    {
      title: 'make your face',
      copy: 'build it exactly how you want: style, skin, hair, backdrop. or upload a real photo in your profile later.',
      visual: <AvatarMaker spec={spec} onChange={setSpec} />,
    },
    {
      title: 'pick your vibe',
      copy: 'the whole app re-skins live. tap around, there\u2019s no wrong answer.',
      visual: (
        <div className="grid w-full max-w-80 grid-cols-2 gap-2 py-2">
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                haptic.light();
                setThemeId(t.id);
                applyTheme(t.id);
              }}
              className={`no-select rounded-2xl p-3 text-left transition active:scale-95 ${
                themeId === t.id ? 'bg-magenta/15 ring-2 ring-magenta' : 'bg-card ring-1 ring-line'
              }`}
            >
              <span className="mb-2 flex gap-1">
                <span className="size-4 rounded-full" style={{ background: t.swatch[0] }} />
                <span className="size-4 rounded-full" style={{ background: t.swatch[1] }} />
                <span className="size-4 rounded-full ring-1 ring-line" style={{ background: t.swatch[2] }} />
              </span>
              <span className="block text-xs font-black">{t.name}</span>
              <span className="mt-0.5 block text-[0.6rem] leading-snug text-muted">{t.tagline}</span>
            </button>
          ))}
        </div>
      ),
    },
    {
      title: 'keep the night',
      copy: 'react, comment, collage it, and download everything in full-res. forever.',
      visual: (
        <div className="relative grid place-items-center py-6">
          <ScribbleHeart
            className="absolute -right-4 -top-1 size-24 rotate-12 text-magenta"
            style={{ animationDelay: '0.5s' }}
          />
          <div className="flex items-center gap-2">
            {['🤙', '💀', '🔥', '😭', '👀'].map((e, i) => (
              <span
                key={e}
                className="row-in grid size-14 place-items-center rounded-2xl border border-line bg-card text-2xl"
                style={{ animationDelay: `${0.2 + i * 0.08}s` }}
              >
                {e}
              </span>
            ))}
          </div>
          <ScribbleUnderline
            className="mt-4 h-6 w-44 text-paper/70"
            style={{ animationDelay: '0.9s' }}
          />
        </div>
      ),
    },
  ];

  const beat = beats[step]!;
  const last = step === beats.length - 1;

  return (
    <div className="fade-in fixed inset-0 z-[70] flex flex-col bg-ink/95 px-6 backdrop-blur-md">
      <button
        onClick={done}
        className="no-select ml-auto mt-5 px-3 py-1 text-sm font-bold text-muted transition active:scale-95"
      >
        skip
      </button>

      {/* scroll container: tall beats (avatar maker) scroll here, never the
          page behind. min-h-0 keeps the next button on-screen; m-auto
          centers when there's room and stays reachable when overflowing. */}
      <main
        key={step}
        className="page-in flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain text-center"
      >
        <div className="m-auto flex w-full flex-col items-center gap-2 px-1 py-4">
          {beat.visual}
          <h2 className="relative mt-6 text-3xl font-black tracking-tight">
            {beat.title}
            <ScribbleUnderline
              className="absolute -bottom-3 left-1/2 h-4 w-32 -translate-x-1/2 text-magenta"
              style={{ animationDelay: '0.3s' }}
            />
          </h2>
          <p className="mt-5 max-w-72 text-[0.95rem] leading-relaxed text-muted">{beat.copy}</p>
        </div>
      </main>

      <div className="safe-bottom flex flex-col items-center gap-5 pb-6">
        <div className="flex items-center gap-1.5">
          {beats.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === step ? 'w-6 bg-magenta' : 'w-1.5 bg-line'
              }`}
            />
          ))}
        </div>
        <button
          onClick={() => (last ? done() : setStep((s) => s + 1))}
          className="no-select w-full max-w-sm rounded-full bg-magenta py-3.5 text-base font-black text-on-accent transition active:scale-[0.98]"
        >
          {last ? "got it, let's dump 🤙" : 'next'}
        </button>
      </div>
    </div>
  );
}
