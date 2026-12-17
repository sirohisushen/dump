/**
 * Themes — each one is a full look (surfaces, accent, contrast, light/dark),
 * not just a color swap. Stored locally, applied to <html data-theme>,
 * picked during onboarding, changeable in Profile.
 */

export type Theme = {
  id: string;
  name: string;
  tagline: string;
  /** preview swatches: [bg, surface, accent] */
  swatch: [string, string, string];
  dark: boolean;
};

export const THEMES: Theme[] = [
  {
    id: 'magenta',
    name: 'magenta / black',
    tagline: 'the original. dark, loud, magenta.',
    swatch: ['#09080a', '#19161b', '#ff1e56'],
    dark: true,
  },
  {
    id: 'acid',
    name: 'acid / black',
    tagline: 'radioactive lime on charcoal.',
    swatch: ['#0c0c0e', '#17171b', '#ccff00'],
    dark: true,
  },
  {
    id: 'signal',
    name: 'signal orange / black',
    tagline: 'hi-vis orange, pure black.',
    swatch: ['#0c0c0e', '#181210', '#ff4d00'],
    dark: true,
  },
  {
    id: 'cobalt',
    name: 'cobalt / white',
    tagline: 'clean white, electric blue.',
    swatch: ['#f2f5fb', '#ffffff', '#3b82f6'],
    dark: false,
  },
  {
    id: 'ultraviolet',
    name: 'ultraviolet / white',
    tagline: 'deep violet on paper white.',
    swatch: ['#f7f5fc', '#ffffff', '#7c3aed'],
    dark: false,
  },
  {
    id: 'mono',
    name: 'black / white',
    tagline: 'just black and white. focus.',
    swatch: ['#0c0c0e', '#17171b', '#f4f4f6'],
    dark: true,
  },
  {
    id: 'espresso',
    name: 'cream / espresso',
    tagline: 'warm cream, dark roast.',
    swatch: ['#f5e6d3', '#fffbf4', '#1a1412'],
    dark: false,
  },
];

const KEY = 'dump:theme';
export const DEFAULT_THEME = 'magenta';

export function getThemeId(): string {
  const saved = localStorage.getItem(KEY);
  // fall back to the default when a saved theme was removed in an update
  return saved && THEMES.some((t) => t.id === saved) ? saved : DEFAULT_THEME;
}

export function getTheme(): Theme {
  return THEMES.find((t) => t.id === getThemeId()) ?? THEMES[0]!;
}

/** Apply a theme to <html> and persist it. Fail-safe. */
export function applyTheme(id: string): void {
  const theme = THEMES.find((t) => t.id === id);
  if (!theme) return;
  document.documentElement.dataset.theme = theme.id;
  try {
    localStorage.setItem(KEY, theme.id);
  } catch {
    /* private mode — theme just won't persist */
  }
}

/** Restore the saved theme before first paint. */
export function restoreTheme(): void {
  applyTheme(getThemeId());
}
