export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'theme';
/** How long the page fades for, a little longer than the transitions in globals.css. */
const FADES = { slow: 3500, quick: 500 };

/**
 * Runs before the first paint, so visitors who prefer dark never see a flash of the light theme.
 * The attribute is what the `dark` variant in globals.css responds to.
 */
export const themeScript = `(() => {
  let theme;
  try { theme = localStorage.getItem('${STORAGE_KEY}'); } catch {}
  if (theme !== 'light' && theme !== 'dark') {
    theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.dataset.theme = theme;
})();`;

type Presenter = (theme: Theme) => void;

let selected: Theme | null = null;
let presenter: Presenter | null = null;
let fadeTimer: ReturnType<typeof setTimeout> | undefined;
const listeners: (() => void)[] = [];

/** The theme the visitor has asked for. The page itself may still be waiting for the remote to be pressed. */
export function getTheme(): Theme {
  selected ??= document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  return selected;
}

export function subscribeToTheme(listener: () => void) {
  listeners.push(listener);
  return () => {
    listeners.splice(listeners.indexOf(listener), 1);
  };
}

/** Remembers the other theme and changes to it, or leaves that to whoever is presenting it. */
export function toggleTheme() {
  const theme = getTheme() === 'dark' ? 'light' : 'dark';
  selected = theme;
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch (error) {
    // Storage can be blocked. The choice then lasts until the page is closed.
  }
  listeners.forEach((listener) => listener());
  if (presenter) presenter(theme);
  else showTheme(theme);
}

/** Lets the 3D room decide when the page changes, by calling `showTheme`. Returns a function that ends this. */
export function presentTheme(newPresenter: Presenter) {
  presenter = newPresenter;
  return () => {
    if (presenter !== newPresenter) return;
    presenter = null;
    showTheme(getTheme(), { fade: 'none' });
  };
}

/** Changes the colours of the page. The slow fade takes as long as the sky in the 3D room. */
export function showTheme(theme: Theme, { fade = 'quick' }: { fade?: keyof typeof FADES | 'none' } = {}) {
  const { dataset } = document.documentElement;
  if (dataset.theme === theme) return;

  clearTimeout(fadeTimer);
  delete dataset.themeFade;
  if (fade !== 'none') {
    dataset.themeFade = fade;
    fadeTimer = setTimeout(() => delete dataset.themeFade, FADES[fade]);
  }
  dataset.theme = theme;
}
