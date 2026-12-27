export type HeroTheme = 'light' | 'dark';

const STORAGE_KEY = 'hero-theme';
const SHIFT_DURATION = 3500;

/**
 * Runs before the first paint, so visitors who prefer dark never see a flash of the light hero.
 * Only elements inside `.hero-themed` respond to the attribute (see the `night` variant in globals.css).
 */
export const heroThemeScript = `(function () {
  var theme;
  try { theme = localStorage.getItem('${STORAGE_KEY}'); } catch (error) {}
  if (theme !== 'light' && theme !== 'dark') {
    theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.dataset.heroTheme = theme;
})();`;

let selected: HeroTheme | null = null;
let shiftTimer: ReturnType<typeof setTimeout> | undefined;
const listeners: (() => void)[] = [];

/** The theme the visitor has asked for. The page itself may still be waiting for the remote to be pressed. */
export function getHeroTheme(): HeroTheme {
  selected ??= document.documentElement.dataset.heroTheme === 'dark' ? 'dark' : 'light';
  return selected;
}

export function subscribeToHeroTheme(listener: () => void) {
  listeners.push(listener);
  return () => {
    listeners.splice(listeners.indexOf(listener), 1);
  };
}

export function selectHeroTheme(theme: HeroTheme) {
  selected = theme;
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch (error) {
    // Storage can be blocked. The choice then lasts until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

/** Changes the colours of the page, fading over the same few seconds as the sky unless told otherwise. */
export function showHeroTheme(theme: HeroTheme, { instantly = false } = {}) {
  const { dataset } = document.documentElement;
  if (dataset.heroTheme === theme) return;

  clearTimeout(shiftTimer);
  delete dataset.heroShifting;
  if (!instantly) {
    dataset.heroShifting = '';
    shiftTimer = setTimeout(() => delete dataset.heroShifting, SHIFT_DURATION);
  }
  dataset.heroTheme = theme;
}
