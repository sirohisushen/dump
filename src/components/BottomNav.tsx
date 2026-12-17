import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Home, Plus, User } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { isGuest, signUpWithGoogle } from '../lib/session';
import { haptic } from '../lib/haptics';

/**
 * Instagram-style persistent tab bar: Home / New dump / Profile.
 * Lives in the thumb zone. Hidden inside groups (they have their own
 * bottom chrome) and during auth.
 */
export function BottomNav() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [guest, setGuest] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setGuest(isGuest(data.user)));
  }, [pathname]);

  if (pathname === '/auth' || pathname.startsWith('/g/')) return null;

  const tab = pathname === '/profile' ? 'profile' : 'home';

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ink/90 backdrop-blur-xl">
      <div className="safe-bottom mx-auto flex max-w-md items-center justify-around px-8 pt-2">
        <button
          onClick={() => { haptic.light(); navigate('/'); }}
          aria-label="Home"
          className={`no-select grid w-16 justify-items-center gap-0.5 py-1 transition active:scale-90 ${
            tab === 'home' ? 'text-paper' : 'text-muted'
          }`}
        >
          <Home size={24} strokeWidth={tab === 'home' ? 2.5 : 2} />
          <span className="text-[0.6rem] font-bold">home</span>
        </button>

        <button
          data-onboard="new-dump"
          onClick={() => { haptic.light(); guest ? signUpWithGoogle().catch(() => {}) : navigate('/new'); }}
          aria-label="New dump"
          className="no-select -mt-7 grid size-14 place-items-center rounded-full bg-magenta text-on-accent shadow-[0_12px_32px_rgba(255,30,86,0.4)] transition active:scale-90"
        >
          <Plus size={28} strokeWidth={2.5} />
        </button>

        <button
          onClick={() => { haptic.light(); navigate('/profile'); }}
          aria-label="Profile"
          className={`no-select grid w-16 justify-items-center gap-0.5 py-1 transition active:scale-90 ${
            tab === 'profile' ? 'text-paper' : 'text-muted'
          }`}
        >
          <User size={24} strokeWidth={tab === 'profile' ? 2.5 : 2} />
          <span className="text-[0.6rem] font-bold">you</span>
        </button>
      </div>
    </nav>
  );
}
