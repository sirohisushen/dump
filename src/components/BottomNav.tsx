import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { isGuest, signUpWithGoogle } from '../lib/session';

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
          onClick={() => navigate('/')}
          aria-label="Home"
          className={`no-select grid w-16 justify-items-center gap-0.5 py-1 transition active:scale-90 ${
            tab === 'home' ? 'text-paper' : 'text-muted'
          }`}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path
              d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1v-9.5z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-[0.6rem] font-bold">home</span>
        </button>

        <button
          onClick={() => (guest ? signUpWithGoogle().catch(() => {}) : navigate('/new'))}
          aria-label="New dump"
          className="no-select -mt-7 grid size-14 place-items-center rounded-full bg-magenta text-3xl font-light text-white shadow-[0_12px_32px_rgba(255,30,86,0.4)] transition active:scale-90"
        >
          +
        </button>

        <button
          onClick={() => navigate('/profile')}
          aria-label="Profile"
          className={`no-select grid w-16 justify-items-center gap-0.5 py-1 transition active:scale-90 ${
            tab === 'profile' ? 'text-paper' : 'text-muted'
          }`}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="2" />
            <path
              d="M4 21c0-4 3.6-6 8-6s8 2 8 6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <span className="text-[0.6rem] font-bold">you</span>
        </button>
      </div>
    </nav>
  );
}
