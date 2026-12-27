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
      className="group night:border-white/20 night:bg-white/10 night:text-white relative flex h-[44px] w-[84px] cursor-pointer items-center justify-between rounded-full border border-black/10 bg-white/70 px-[12px] text-gray-900 shadow-sm backdrop-blur-sm"
    >
      <span
        aria-hidden
        className="bg-primary-300 group-aria-checked:bg-primary-800 absolute top-[3px] left-[3px] size-[36px] rounded-full transition-transform duration-300 group-aria-checked:translate-x-[40px] motion-reduce:transition-none"
      />
      <SunIcon />
      <MoonIcon />
    </button>
  );
}

const iconProps = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  className: 'relative',
} as const;

function SunIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg {...iconProps}>
      <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
    </svg>
  );
}
