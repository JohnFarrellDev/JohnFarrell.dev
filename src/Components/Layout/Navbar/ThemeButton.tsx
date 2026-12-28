import { useSyncExternalStore } from 'react';

import { Moon } from '@/Components/icons/Moon';
import { Sun } from '@/Components/icons/Sun';
import { cn } from '@/Utilities/cn';
import { getTheme, subscribeToTheme, toggleTheme } from '@/Utilities/theme';

/** On the homepage this asks John to change the light in the 3D room. Everywhere else the page changes straight away. */
export function ThemeButton({ className, onToggle }: { className?: string; onToggle?: () => void }) {
  const isDark = useSyncExternalStore(subscribeToTheme, getTheme, () => 'light') === 'dark';

  function toggle() {
    toggleTheme();
    onToggle?.();
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Dark mode"
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={toggle}
      className={cn(
        'hover:text-primary-600 dark:hover:text-primary-400 flex size-[40px] cursor-pointer items-center justify-center rounded-full text-gray-900 transition duration-300 dark:text-white',
        className
      )}
    >
      {/* Chosen by the styles, as the theme is known before React is. */}
      <Moon className="dark:hidden" />
      <Sun className="hidden dark:block" />
    </button>
  );
}
