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
    id: 'shaka',
    name: 'shaka',
    tagline: 'the original. dark, loud, magenta.',
    swatch: ['#09080a', '#19161b', '#ff1e56'],
    dark: true,
  },
  {
    id: 'sunset',
    name: 'golden hour',
    tagline: 'warm dusk, tangerine skies.',
    swatch: ['#160d07', '#241610', '#ff7a3d'],
    dark: true,
  },
  {
    id: 'polaroid',
    name: 'polaroid',
    tagline: 'daylight film. cream paper, retro red.',
    swatch: ['#f7f3ea', '#fffdf8', '#e63946'],
    dark: false,
  },
  {
    id: 'bubblegum',
    name: 'bubblegum',
    tagline: 'soft pink, zero chill.',
    swatch: ['#fff0f5', '#fff8fb', '#ff4d94'],
    dark: false,
  },
  {
    id: 'midnight',
    name: 'midnight',
    tagline: 'deep navy, ice-blue glow.',
    swatch: ['#070b14', '#0e1524', '#5ea8ff'],
    dark: true,
  },
  {
    id: 'vapor',
    name: 'vapor',
    tagline: 'late-night arcade. purple haze.',
    swatch: ['#0d0a16', '#161024', '#c084fc'],
    dark: true,
  },
  {
    id: 'matrix',
    name: 'terminal',
    tagline: 'green on black. hacker mode.',
    swatch: ['#050805', '#0b120b', '#22ff88'],
    dark: true,
  },
  {
    id: 'lagoon',
    name: 'lagoon',
    tagline: 'tropical teal. clear water at night.',
    swatch: ['#04110f', '#0f2622', '#2dd4bf'],
    dark: true,
  },
];

const KEY = 'dump:theme';
export const DEFAULT_THEME = 'shaka';

export function getThemeId(): string {
  return localStorage.getItem(KEY) ?? DEFAULT_THEME;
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
