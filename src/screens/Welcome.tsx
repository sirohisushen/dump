import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';

/** First-run screen. Signed-out users only. */
export function Welcome() {
  const navigate = useNavigate();

  return (
    <div className="safe-top safe-bottom flex min-h-dvh flex-col px-6">
      <header className="flex h-14 items-center">
        <span className="text-lg font-black tracking-tight">
          dump<span className="text-magenta">.</span>
        </span>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <h1 className="text-5xl font-black tracking-tight">
          dump<span className="text-magenta">.</span>
        </h1>
        <p className="max-w-72 text-[0.95rem] leading-relaxed text-muted">
          Every photo and video from the hangout, in one place. No more
          &ldquo;send me the pics&rdquo; in the group chat.
        </p>
      </main>

      <footer className="space-y-3 pb-2">
        <Button onClick={() => navigate('/auth')}>Get started</Button>
        <Button variant="ghost" onClick={() => navigate('/auth')}>
          I have an invite link
        </Button>
      </footer>
    </div>
  );
}
