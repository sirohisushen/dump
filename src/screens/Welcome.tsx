import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Logo, ShakaMark } from '../components/Logo';

/** First-run screen. Signed-out users only. */
export function Welcome() {
  const navigate = useNavigate();

  return (
    <div className="safe-top safe-bottom flex min-h-dvh flex-col px-6">
      <header className="flex h-14 items-center">
        <Logo size={22} />
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <ShakaMark size={96} />
        <h1 className="text-5xl font-black tracking-tighter">dump</h1>
        <p className="max-w-72 text-[0.95rem] leading-relaxed text-muted">
          Every photo and video from the hangout, in one place. No more
          &ldquo;send me the pics&rdquo; in the group chat.
        </p>
      </main>

      <footer className="pb-2">
        <Button onClick={() => navigate('/auth')}>Get started</Button>
        <p className="pt-3 text-center text-xs text-muted">
          got an invite link? open it — you&apos;re in. 🤙
        </p>
        <p className="pt-2 text-center text-[0.65rem] text-muted">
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
