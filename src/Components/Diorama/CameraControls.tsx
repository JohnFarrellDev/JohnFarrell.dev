import type { CameraMove } from './scene/createDiorama';

interface CameraControlsProps {
  onMove: (move: CameraMove) => void;
  onReset: () => void;
}

const moves: { move: CameraMove; label: string; path: string }[] = [
  { move: 'left', label: 'Turn camera left', path: 'M15 5l-7 7 7 7' },
  { move: 'right', label: 'Turn camera right', path: 'M9 5l7 7-7 7' },
  { move: 'up', label: 'Raise camera', path: 'M5 15l7-7 7 7' },
  { move: 'down', label: 'Lower camera', path: 'M5 9l7 7 7-7' },
  { move: 'in', label: 'Zoom in', path: 'M12 5v14M5 12h14' },
  { move: 'out', label: 'Zoom out', path: 'M5 12h14' },
];

const RESET_PATH = 'M4 4v6h6M4.6 15a8 8 0 1 0 .9-8.3L4 10';

/** Dragging the room does the same job. These make every angle reachable from a keyboard too. */
export function CameraControls({ onMove, onReset }: CameraControlsProps) {
  return (
    <div
      role="group"
      aria-label="Camera"
      className="night:border-white/20 night:bg-white/10 night:text-white flex h-[44px] items-center rounded-full border border-black/10 bg-white/70 px-[6px] text-gray-900 shadow-sm backdrop-blur-sm"
    >
      {moves.map(({ move, label, path }) => (
        <ControlButton key={move} label={label} path={path} onClick={() => onMove(move)} />
      ))}
      <ControlButton label="Reset camera" path={RESET_PATH} onClick={onReset} />
    </div>
  );
}

function ControlButton({ label, path, onClick }: { label: string; path: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="hover:bg-primary-300/50 flex size-[34px] cursor-pointer items-center justify-center rounded-full"
    >
      <svg
        aria-hidden
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={path} />
      </svg>
    </button>
  );
}
