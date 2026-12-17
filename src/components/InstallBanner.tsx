import { useEffect, useState } from 'react';
import {
  isIos,
  isInstalled,
  markDismissed,
  onInstallStateChange,
  promptInstall,
  shouldShowBanner,
} from '../lib/pwa';
import { LogoMark } from './Logo';
import { InstallGuideSheet } from './InstallGuideSheet';

/**
 * "Add to Home Screen" banner — functionality only, the design is the
 * original one. Behaviour:
 * - Chrome/Android: the native beforeinstallprompt flow; Install fires
 *   the stored event's prompt() and reads userChoice. If no prompt event
 *   was ever captured (browser didn't offer one), falls back to the
 *   scribble instructions sheet.
 * - iPhone Safari: no prompt exists — the Install button opens the
 *   scribble tutorial (Share → Add to Home Screen).
 * - Hidden once installed (standalone / appinstalled), or for 7 days
 *   after a dismissal.
 */
export function InstallBanner() {
  const [show, setShow] = useState(() => shouldShowBanner());
  const [sheet, setSheet] = useState(false);

  // Re-evaluate on every install-state change: a captured prompt event
  // enables the native flow; appinstalled hides the banner instantly.
  useEffect(
    () =>
      onInstallStateChange(() => {
        setShow(shouldShowBanner());
      }),
    [],
  );

  function dismiss() {
    markDismissed(); // remember WHEN — gone for 7 days, not forever
    setShow(false);
  }

  async function install() {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      // appinstalled also fires and updates state; hide right away
      setShow(false);
    } else if (outcome === 'unavailable') {
      setSheet(true); // no prompt event — show manual instructions
    }
    // 'dismissed': user closed the native dialog — leave the banner up
  }

  if (!show || isInstalled()) return null;

  const ios = isIos();

  return (
    <>
      <div className="mb-3 flex items-center gap-3 rounded-card border border-line bg-card px-4 py-3">
        <LogoMark size={40} className="rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">Add dump to your home screen</p>
          {ios ? (
            <p className="text-xs text-muted">
              Tap <span className="font-bold text-paper">Share</span> ↑ then{' '}
              <span className="font-bold text-paper">Add to Home Screen</span>
            </p>
          ) : (
            <p className="text-xs text-muted">Full-screen app feel, opens like native.</p>
          )}
        </div>
        {!ios && (
          <button
            onClick={install}
            className="no-select shrink-0 rounded-full bg-magenta px-3.5 py-1.5 text-xs font-black text-on-accent transition active:scale-95"
          >
            Install
          </button>
        )}
        {ios && (
          <button
            onClick={() => setSheet(true)}
            className="no-select shrink-0 rounded-full bg-magenta px-3.5 py-1.5 text-xs font-black text-on-accent transition active:scale-95"
          >
            How?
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
      {sheet && <InstallGuideSheet onClose={() => setSheet(false)} />}
    </>
  );
}
