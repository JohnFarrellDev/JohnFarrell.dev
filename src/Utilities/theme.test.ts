import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const root = document.documentElement;

function stubSystemTheme(isDark: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches: isDark }));
}

describe('theme', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    localStorage.clear();
    delete root.dataset.theme;
    delete root.dataset.themeFade;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    { stored: null, systemIsDark: false, expected: 'light' },
    { stored: null, systemIsDark: true, expected: 'dark' },
    { stored: 'light', systemIsDark: true, expected: 'light' },
    { stored: 'dark', systemIsDark: false, expected: 'dark' },
    { stored: 'nonsense', systemIsDark: true, expected: 'dark' },
  ])('should start $expected when stored=$stored and systemIsDark=$systemIsDark', async (scenario) => {
    const { themeScript, getTheme } = await import('./theme');
    if (scenario.stored) localStorage.setItem('theme', scenario.stored);
    stubSystemTheme(scenario.systemIsDark);

    new Function(themeScript)();

    expect(root.dataset.theme).toBe(scenario.expected);
    expect(getTheme()).toBe(scenario.expected);
  });

  it('should remember the choice and change the page', async () => {
    const { getTheme, subscribeToTheme, toggleTheme } = await import('./theme');
    root.dataset.theme = 'light';
    const listener = vi.fn();
    const unsubscribe = subscribeToTheme(listener);

    toggleTheme();
    expect(getTheme()).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(root.dataset.theme).toBe('dark');
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    toggleTheme();
    expect(root.dataset.theme).toBe('light');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('should leave the page to the presenter until it stops', async () => {
    const { getTheme, presentTheme, showTheme, toggleTheme } = await import('./theme');
    root.dataset.theme = 'light';
    const presenter = vi.fn();
    const stop = presentTheme(presenter);

    toggleTheme();
    expect(presenter).toHaveBeenCalledWith('dark');
    expect(getTheme()).toBe('dark');
    expect(root.dataset.theme).toBe('light');
    showTheme('dark');
    expect(root.dataset.theme).toBe('dark');

    toggleTheme();
    stop();
    expect(root.dataset.theme).toBe('light');
    toggleTheme();
    expect(presenter).toHaveBeenCalledTimes(2);
    expect(root.dataset.theme).toBe('dark');
  });

  it('should only fade while the theme is changing', async () => {
    const { showTheme } = await import('./theme');
    root.dataset.theme = 'light';

    showTheme('dark', { fade: 'slow' });
    expect(root.dataset.themeFade).toBe('slow');
    vi.runAllTimers();
    expect(root.dataset.themeFade).toBeUndefined();

    showTheme('light', { fade: 'none' });
    expect(root.dataset.themeFade).toBeUndefined();
  });
});
