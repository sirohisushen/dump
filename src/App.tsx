import { useEffect, useState, type ReactNode } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { Welcome } from './screens/Welcome';
import { Auth } from './screens/Auth';
import { Home } from './screens/Home';
import { CreateGroup } from './screens/CreateGroup';
import { GroupEntry } from './screens/GroupEntry';
import { Profile } from './screens/Profile';

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (loading) return <Splash />;

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={session ? <Home /> : <Welcome />} />
        <Route path="/auth" element={<AuthGate session={session} />} />
        <Route
          path="/new"
          element={
            <RequireSession session={session}>
              <CreateGroup />
            </RequireSession>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireSession session={session}>
              <Profile />
            </RequireSession>
          }
        />
        <Route
          path="/g/:id"
          // No session required: the screen turns visitors into guests itself.
          element={<GroupEntry />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

/** Sends signed-out visitors to Google sign-in, remembering where they were going. */
function RequireSession({ session, children }: { session: Session | null; children: ReactNode }) {
  const location = useLocation();
  if (!session) {
    return <Navigate to="/auth" replace state={{ redirectTo: location.pathname }} />;
  }
  return <>{children}</>;
}

/** After sign-in, return the user to the invite page they came from. */
function AuthGate({ session }: { session: Session | null }) {
  const location = useLocation();
  if (session) {
    const redirectTo =
      (location.state as { redirectTo?: string } | null)?.redirectTo ?? '/';
    return <Navigate to={redirectTo} replace />;
  }
  return <Auth />;
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <span className="text-2xl font-black tracking-tight">
        dump<span className="text-magenta">.</span>
      </span>
    </div>
  );
}
