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
import { BottomNav } from './components/BottomNav';
import { LogoFull } from './components/Logo';
import { PrivacyPolicy, Terms } from './screens/Legal';
import { Review } from './screens/Review';
import { DemoGroup } from './screens/DemoGroup';
import { UpdateToast } from './components/UpdateToast';
import './lib/pwa'; // registers install-event listeners before anything mounts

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
      <UpdateToast />
      {session && <BottomNav />}
      <Shell session={session} />
    </BrowserRouter>
  );
}

/** Keyed by path so every navigation plays the native slide-fade. */
function Shell({ session }: { session: Session | null }) {
  const location = useLocation();
  return (
    <div key={location.pathname} className="page-in">
      <Routes location={location}>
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
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/review" element={<Review />} />
        <Route path="/demo" element={<DemoGroup />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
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
      <LogoFull size={128} />
    </div>
  );
}
