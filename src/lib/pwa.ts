/**
 * Install state, shared by the InstallBanner, the Profile screen and
 * the logout purge. Listens for beforeinstallprompt/appinstalled at
 * module scope so the event is captured even before any component
 * mounts (main.tsx imports this module first).
 */

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const INSTALLED_KEY = 'dump:installed';
const DISMISSED_KEY = 'dump:install-dismissed-at';
const DISMISS_DAYS = 7;
const IMAGE_CACHE = 'dump-images';

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const fn of listeners) fn();
}

/** Real install criteria: standalone window or navigator.standalone (iOS). */
function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/** Installed = flagged by the appinstalled event, or already standalone. */
export function isInstalled(): boolean {
  return localStorage.getItem(INSTALLED_KEY) === '1' || isStandalone();
}

export function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

/** Show the popup only when not installed and not dismissed within 7 days. */
export function shouldShowBanner(): boolean {
  if (isInstalled()) return false;
  const dismissedAt = Number(localStorage.getItem(DISMISSED_KEY) ?? 0);
  if (dismissedAt > 0 && Date.now() - dismissedAt < DISMISS_DAYS * 24 * 60 * 60 * 1000) {
    return false;
  }
  return true;
}

/** User closed the popup — remember WHEN so we stay quiet for 7 days. */
export function markDismissed(): void {
  localStorage.setItem(DISMISSED_KEY, String(Date.now()));
}

/**
 * Fires the native install prompt. Returns the outcome, or
 * 'unavailable' when there is no prompt (iPhone/Safari, or the browser
 * never offered one) — callers fall back to manual instructions.
 */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  await deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null; // a captured event can only prompt once
  notify();
  return outcome;
}

/** Subscribe to install-state changes (event captured, installed, …). */
export function onInstallStateChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e as BeforeInstallPromptEvent;
  notify();
});

window.addEventListener('appinstalled', () => {
  localStorage.setItem(INSTALLED_KEY, '1');
  deferredPrompt = null;
  notify();
});

/**
 * Called on logout: clears the viewed-images runtime cache so cached
 * album photos never outlive the session. The page deletes the cache
 * itself AND tells the service worker, in case either side misses.
 */
export async function purgeImageCache(): Promise<void> {
  try {
    await caches.delete(IMAGE_CACHE);
    navigator.serviceWorker.controller?.postMessage({ type: 'PURGE_IMAGES' });
  } catch {
    // cache API unavailable — nothing cached, nothing to purge
  }
}
