import { Moon } from '@/Components/icons/Moon';
import { Sun } from '@/Components/icons/Sun';

interface ThemeToggleProps {
  isDark: boolean;
  onToggle: () => void;
}

export function ThemeToggle({ isDark, onToggle }: ThemeToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Dark mode"
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={onToggle}
      className="group dark:border-white/20 dark:bg-dark/75 dark:text-white relative flex h-[44px] w-[84px] cursor-pointer items-center justify-between rounded-full border border-black/10 bg-white/70 px-[12px] text-gray-900 shadow-sm backdrop-blur-sm"
    >
      <span
        aria-hidden
        className="bg-primary-300 group-aria-checked:bg-primary-800 absolute top-[3px] left-[3px] size-[36px] rounded-full transition-transform duration-300 group-aria-checked:translate-x-[40px] motion-reduce:transition-none"
      />
      <Sun className="relative" />
      <Moon className="relative" />
    </button>
  );
}
