import { ScribbleArrow, ScribbleBurst, ScribbleCircle, ScribbleUnderline } from './Scribbles';

/**
 * "Install dump on your iPhone" mini-tutorial, same hand-drawn scribble
 * language as the onboarding cards. iPhone/Safari has no install prompt,
 * so we teach the three manual taps. Android users without a native
 * prompt get the menu variant instead.
 */
export function InstallGuideSheet({ onClose }: { onClose: () => void }) {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

  return (
    <div
      className="fade-in fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="sheet-in safe-bottom fixed inset-x-0 bottom-0 z-50 max-h-[88%] overflow-y-auto rounded-t-3xl border-t border-line bg-surface/95 backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Install instructions"
      >
        <div className="px-6 pb-6 pt-5">
          <p className="text-center text-[0.6rem] font-black uppercase tracking-[0.25em] text-muted">
            add to home screen
          </p>

          {ios ? (
            <ol className="mt-4 space-y-5">
              {/* 1 — the Share button */}
              <li className="flex items-center gap-4">
                <div className="relative grid size-16 shrink-0 place-items-center">
                  <span className="grid size-12 place-items-center rounded-xl border border-line bg-card">
                    {/* iOS share glyph */}
                    <svg viewBox="0 0 24 24" className="size-6 text-paper" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M12 3v12" />
                      <path d="m8 6 4-4 4 4" />
                      <path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8" />
                    </svg>
                  </span>
                  <ScribbleCircle className="pointer-events-none absolute size-[4.5rem] text-magenta" />
                </div>
                <p className="text-sm">
                  <span className="font-black">tap Share</span>{' '}
                  <span className="text-muted">— the square with the arrow, top of Safari</span>
                </p>
              </li>

              {/* 2 — Add to Home Screen */}
              <li className="flex items-center gap-4">
                <div className="relative grid size-16 shrink-0 place-items-center">
                  <span className="flex items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-2 text-[0.65rem] font-bold text-paper">
                    <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <rect x="3" y="3" width="18" height="18" rx="4" />
                      <path d="M12 8v8M8 12h8" />
                    </svg>
                    Add to Home Screen
                  </span>
                  <ScribbleUnderline className="pointer-events-none absolute -bottom-1 w-24 text-magenta" />
                </div>
                <p className="text-sm">
                  <span className="font-black">scroll down</span>{' '}
                  <span className="text-muted">in the menu, tap it</span>
                </p>
              </li>

              {/* 3 — confirm */}
              <li className="flex items-center gap-4">
                <div className="relative grid size-16 shrink-0 place-items-center">
                  <img src="/apple-touch-icon.png" alt="dump icon" className="size-12 rounded-[22%]" />
                  <ScribbleBurst className="pointer-events-none absolute size-16 text-paper/60" style={{ animationDelay: '0.3s' }} />
                </div>
                <p className="text-sm">
                  <span className="font-black">tap Add</span>{' '}
                  <span className="text-muted">— dump gets its own icon, full-screen</span>
                </p>
              </li>
            </ol>
          ) : (
            <ol className="mt-4 space-y-5">
              <li className="flex items-center gap-4">
                <div className="relative grid size-16 shrink-0 place-items-center">
                  <span className="grid size-12 place-items-center rounded-xl border border-line bg-card">
                    {/* browser menu glyph */}
                    <svg viewBox="0 0 24 24" className="size-6 text-paper" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                      <path d="M4 7h16M4 12h16M4 17h16" />
                    </svg>
                  </span>
                  <ScribbleCircle className="pointer-events-none absolute size-[4.5rem] text-magenta" />
                </div>
                <p className="text-sm">
                  <span className="font-black">open the browser menu</span>{' '}
                  <span className="text-muted">— the ⋮ in the corner</span>
                </p>
              </li>
              <li className="flex items-center gap-4">
                <div className="relative grid size-16 shrink-0 place-items-center">
                  <span className="flex items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-2 text-[0.65rem] font-bold text-paper">
                    Install app
                  </span>
                  <ScribbleUnderline className="pointer-events-none absolute -bottom-1 w-24 text-magenta" />
                </div>
                <p className="text-sm">
                  <span className="font-black">tap Install app</span>{' '}
                  <span className="text-muted">or "Add to Home screen"</span>
                </p>
              </li>
            </ol>
          )}

          <div className="mt-6 flex justify-center">
            <ScribbleArrow className="size-8 -rotate-[24deg] text-magenta" style={{ animationDelay: '0.5s' }} />
          </div>
          <button
            onClick={onClose}
            className="no-select mt-3 w-full rounded-full bg-magenta py-3 text-sm font-black text-on-accent transition active:scale-95"
          >
            got it
          </button>
        </div>
      </div>
    </div>
  );
}
