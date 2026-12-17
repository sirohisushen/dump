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
