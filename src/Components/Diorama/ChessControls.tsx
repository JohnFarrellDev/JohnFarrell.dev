import { type KeyboardEvent, useEffect, useRef, useState } from 'react';

import { cn } from '@/Utilities/cn';

import type { ChessStatus } from './scene/chessMatch';

interface ChessControlsProps {
  status: ChessStatus;
  /** Whether the game was started from the keyboard. */
  isUsingKeyboard: boolean;
  onRestart: () => void;
  onLeave: () => void;
  /** Returns whether the key did anything. */
  onKey: (key: string) => boolean;
}

/** Says what is happening in the game, and gives keyboards a way to play it. */
export function ChessControls({ status, isUsingKeyboard, onRestart, onLeave, onKey }: ChessControlsProps) {
  const board = useRef<HTMLButtonElement>(null);
  const [showsKeys, setShowsKeys] = useState(isUsingKeyboard);

  // Whatever started the game has just disappeared, so carry on from the board.
  useEffect(() => board.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      setShowsKeys(true);
      if (event.key === 'Escape') onLeave();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onLeave]);

  function onBoardKey(event: KeyboardEvent) {
    if (onKey(event.key)) event.preventDefault();
  }

  return (
    <section
      aria-label="Chess game"
      className="pointer-events-none absolute inset-x-0 top-4 z-1 flex flex-col items-center gap-2 px-(--page-padding)"
    >
      <div className="night:border-white/20 night:bg-night/85 night:text-white pointer-events-auto flex min-h-[44px] flex-wrap items-center justify-center gap-x-2 rounded-[22px] border border-black/10 bg-white/85 py-[4px] pr-[6px] pl-[18px] text-gray-900 shadow-sm backdrop-blur-sm">
        <p role="status" className="night:text-white mb-0 pr-2 max-sm:w-full max-sm:text-center">
          {status.message}
        </p>
        <button
          type="button"
          onClick={onRestart}
          className="hover:bg-primary-300/50 h-[34px] cursor-pointer rounded-full px-[12px]"
        >
          {status.isOver ? 'Play again' : 'Restart'}
        </button>
        <button
          type="button"
          onClick={onLeave}
          className="bg-primary-800 text-primary-100 hover:bg-primary-300 hover:text-primary-1000 h-[34px] cursor-pointer rounded-full px-[14px] font-bold"
        >
          Leave game
        </button>
      </div>
      <button
        ref={board}
        type="button"
        aria-label="Chessboard. Use the arrow keys to choose a square and Enter to move."
        onKeyDown={onBoardKey}
        className={cn(
          'night:bg-night night:text-white sr-only rounded-full bg-white text-gray-900',
          showsKeys && 'focus:not-sr-only focus:px-[16px] focus:py-[8px]'
        )}
      >
        Arrow keys choose a square, Enter moves, Escape leaves
      </button>
      <p aria-live="polite" className="sr-only">
        {status.cursor}
      </p>
    </section>
  );
}
