import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

/**
 * Registers the service worker AFTER page load (registerSW's default
 * behaviour — never during critical first paint) and shows a small
 * toast when a new version is waiting: "Update available, tap to
 * refresh". Tapping activates the waiting worker and reloads.
 * Going offline-ready is silent — the app just works offline.
 */
export function UpdateToast() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [updateServiceWorker, setUpdateServiceWorker] =
    useState<(reload?: boolean) => Promise<void>>();

  useEffect(() => {
    const update = registerSW({
      immediate: false, // wait for the window load event
      onNeedRefresh: () => setNeedRefresh(true),
      // Android keeps installed PWAs alive, so reopening from the launcher
      // resumes the old app without a page load — the SW would never learn
      // a new build exists. Check on registration, whenever the app comes
      // back to the foreground, and hourly. update() is cheap (one small
      // sw.js fetch) and only triggers the toast when something changed.
      // UpdateToast lives at the app root for the whole session, so no
      // cleanup on unmount is needed.
      onRegisteredSW: (_url, r) => {
        if (!r) return;
        const check = () => void r.update().catch(() => {});
        check();
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') check();
        });
        setInterval(check, 60 * 60 * 1000);
      },
    });
    setUpdateServiceWorker(() => update);
  }, []);

  if (!needRefresh) return null;

  return (
    <button
      onClick={() => void updateServiceWorker?.(true)}
      className="toast-in safe-top-sticky fixed inset-x-4 top-0 z-[70] mt-3 rounded-card border border-line bg-card px-4 py-3 text-left shadow-[0_16px_48px_rgba(0,0,0,0.6)]"
    >
      <p className="text-sm font-bold text-paper">Update available, tap to refresh</p>
      <p className="text-xs text-muted">dump was updated in the background</p>
    </button>
  );
}
