import { useEffect, useState } from 'react';

type InstallEvent = Event & {
  prompt: () => Promise<void>;
};

/**
 * "Add to Home Screen" banner.
 * - Chrome/Android: uses the native beforeinstallprompt flow.
 * - iOS Safari: shows the manual Share → Add to Home Screen steps
 *   (Apple doesn't allow scripted install prompts).
 * - Hidden once installed (standalone) or dismissed.
 */
export function InstallBanner() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [platform, setPlatform] = useState<'chrome' | 'ios' | null>(null);
  const [visible, setVisible] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return;

    if (localStorage.getItem('dump:install-dismissed') === '1') return;

    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setPlatform(isIOS ? 'ios' : 'chrome');
    setVisible(true);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setVisible(false);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!visible || installed) return null;

  function dismiss() {
    localStorage.setItem('dump:install-dismissed', '1');
    setVisible(false);
  }

  async function install() {
    if (installEvent) {
      await installEvent.prompt();
      setVisible(false);
    }
  }

  return (
    <div className="mb-3 flex items-center gap-3 rounded-card border border-line bg-card px-4 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-magenta text-lg font-black text-white">
        🤙
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">Add dump to your home screen</p>
        {platform === 'ios' ? (
          <p className="text-xs text-muted">
            Tap <span className="font-bold text-paper">Share</span> ↑ then{' '}
            <span className="font-bold text-paper">Add to Home Screen</span>
          </p>
        ) : (
          <p className="text-xs text-muted">Full-screen app feel, opens like native.</p>
        )}
      </div>
      {platform === 'chrome' && (
        <button
          onClick={install}
          className="no-select shrink-0 rounded-full bg-magenta px-3.5 py-1.5 text-xs font-black text-white transition active:scale-95"
        >
          Install
        </button>
      )}
      <button
        onClick={dismiss}
        aria-label="Dismiss"
        className="no-select shrink-0 px-1 text-muted transition active:opacity-60"
      >
        ✕
      </button>
    </div>
  );
}
