import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const root = document.documentElement;

function stubSystemTheme(isDark: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches: isDark }));
}

describe('heroTheme', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    localStorage.clear();
    delete root.dataset.heroTheme;
    delete root.dataset.heroShifting;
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
    const { heroThemeScript, getHeroTheme } = await import('./heroTheme');
    if (scenario.stored) localStorage.setItem('hero-theme', scenario.stored);
    stubSystemTheme(scenario.systemIsDark);

    new Function(heroThemeScript)();

    expect(root.dataset.heroTheme).toBe(scenario.expected);
    expect(getHeroTheme()).toBe(scenario.expected);
  });

  it('should remember the choice without changing the page until the theme is shown', async () => {
    const { getHeroTheme, selectHeroTheme, showHeroTheme, subscribeToHeroTheme } = await import('./heroTheme');
    root.dataset.heroTheme = 'light';
    const listener = vi.fn();
    const unsubscribe = subscribeToHeroTheme(listener);

    selectHeroTheme('dark');
    expect(getHeroTheme()).toBe('dark');
    expect(localStorage.getItem('hero-theme')).toBe('dark');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(root.dataset.heroTheme).toBe('light');

    showHeroTheme('dark');
    expect(root.dataset.heroTheme).toBe('dark');

    unsubscribe();
    selectHeroTheme('light');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('should only fade while the theme is changing', async () => {
    const { showHeroTheme } = await import('./heroTheme');
    root.dataset.heroTheme = 'light';

    showHeroTheme('dark');
    expect(root.dataset.heroShifting).toBe('');
    vi.runAllTimers();
    expect(root.dataset.heroShifting).toBeUndefined();

    showHeroTheme('light', { instantly: true });
    expect(root.dataset.heroShifting).toBeUndefined();
  });
});
