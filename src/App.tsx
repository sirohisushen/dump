import { Button } from './components/Button';

/**
 * Phase 1 shell: brand splash / entry screen.
 * Auth (phase 2) will replace this as the app's real home.
 */
export function App() {
  return (
    <div className="safe-top safe-bottom flex min-h-dvh flex-col px-6">
      <header className="flex h-14 items-center">
        <Wordmark />
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <div className="grid size-24 place-items-center rounded-[1.75rem] bg-magenta text-5xl shadow-[0_24px_64px_rgba(255,30,86,0.34)]">
          <span aria-hidden>📦</span>
        </div>
        <div className="space-y-2">
          <h1 className="text-4xl font-black tracking-tight">dump</h1>
          <p className="max-w-64 text-[0.95rem] text-muted">
            Every photo and video from the hangout — in one place.
          </p>
        </div>
      </main>

      <footer className="space-y-3 pb-2">
        <Button>Get started</Button>
        <Button variant="ghost">I have an invite link</Button>
      </footer>
    </div>
  );
}

function Wordmark() {
  return (
    <span className="text-lg font-black tracking-tight">
      dump<span className="text-magenta">.</span>
    </span>
  );
}
