'use client';

import { type ReactNode, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { PageContentContainer } from '@/Components/Layout/PageContent/PageContent';
import { PageWidthContainer } from '@/Components/Layout/PageWidthContainer/PageWidthContainer';
import { cn } from '@/Utilities/cn';
import { getHeroTheme, selectHeroTheme, showHeroTheme, subscribeToHeroTheme } from '@/Utilities/heroTheme';

import { CameraControls } from './CameraControls';
import { ChessControls } from './ChessControls';
import { DioramaSkeleton } from './DioramaSkeleton';
import { ThemeToggle } from './ThemeToggle';
import type { ChessStatus } from './scene/chessMatch';
import type { Diorama as Scene, Target } from './scene/createDiorama';

const DESCRIPTION =
  'A 3D model of my home office. I am typing at my desk beneath the window, with code and a web page on the monitor. ' +
  'My black cat Trixie is curled up on top of her cat tree and purrs when I stroke her, and there is a chessboard on the table behind me where you can play against me.';

/** Clicking these in the scene does the same. The buttons give keyboards and screen readers a way to reach them. */
const TARGETS: { target: Target; label: string; className?: string }[] = [
  { target: 'trixie', label: 'Stroke Trixie' },
  { target: 'chair', label: 'Spin the chair', className: 'motion-reduce:hidden' },
  { target: 'chess', label: 'Play chess against me' },
];

interface DioramaProps {
  /** Goes above the room, or beside it on very wide screens. */
  intro?: ReactNode;
  /** Goes underneath the room, or below the intro on very wide screens. */
  links?: ReactNode;
}

/** Text can still be read when the room is turned or zoomed underneath it, and makes way for a game of chess. */
const TEXT =
  'hero-legible transition-[opacity,visibility] duration-500 group-data-[playing=true]:invisible group-data-[playing=true]:opacity-0';

/** Fills its parent, with the room fitted in between the text. */
export function Diorama({ intro, links }: DioramaProps) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene>(null);
  /** Settles once whatever was being loaded before has been cleared away. */
  const previous = useRef<Promise<void>>(Promise.resolve());
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [chess, setChess] = useState<ChessStatus | null>(null);
  const [isUsingKeyboard, setIsUsingKeyboard] = useState(false);
  const isReady = status === 'ready';
  const leaveChess = useCallback(() => scene.current?.leaveChess(), []);
  const theme = useSyncExternalStore(subscribeToHeroTheme, getHeroTheme, () => 'light' as const);

  useEffect(() => {
    let isCancelled = false;
    let stopObserving = () => {};

    async function load() {
      // Three.js is by far the largest thing on the page, so it waits until the text is already usable.
      const { createDiorama } = await import('./scene/createDiorama');
      // Two rooms cannot be built on the same canvas at once.
      await previous.current;
      if (isCancelled || !canvas.current || !stage.current) return;

      const created = await createDiorama(canvas.current, {
        stage: stage.current,
        getTheme: getHeroTheme,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        onThemeShown: (shown) => showHeroTheme(shown),
        onThemeToggled: () => toggleTheme(scene.current),
        onChessChanged: setChess,
      });
      if (isCancelled) {
        created.dispose();
        return;
      }
      scene.current = created;
      await created.prepare();
      if (isCancelled || !container.current || !stage.current) return;
      stopObserving = observe(container.current, stage.current, created);
      setStatus('ready');
    }

    const loading = load().catch((error) => {
      // Without WebGL the hero is still a complete page, just without the room.
      console.warn('The 3D room could not be displayed', error);
      if (!isCancelled) setStatus('unavailable');
    });

    return () => {
      isCancelled = true;
      previous.current = loading;
      stopObserving();
      scene.current?.dispose();
      scene.current = null;
      showHeroTheme(getHeroTheme(), { instantly: true });
    };
  }, []);

  return (
    <div ref={container} data-playing={chess !== null} className="group absolute inset-0 overflow-hidden">
      <canvas
        ref={canvas}
        role="img"
        aria-label={DESCRIPTION}
        className={cn(
          'absolute inset-0 h-full w-full cursor-grab transition-opacity duration-200 active:cursor-grabbing',
          isReady ? 'opacity-100' : 'opacity-0'
        )}
      />
      {/* The canvas is behind all of this, so everything on top of it lets the pointer through except for the links. */}
      <PageWidthContainer className="pointer-events-none relative h-full grid-rows-[minmax(0,1fr)]">
        <PageContentContainer className="flex flex-col items-center justify-center gap-3 pt-2 pb-[76px] text-center min-[1100px]:pb-4 min-[1800px]:grid min-[1800px]:grid-cols-[17.5rem_1fr] min-[1800px]:grid-rows-[1fr_auto_auto_1fr] min-[1800px]:gap-x-12 min-[1800px]:pb-[76px] min-[1800px]:text-left">
          <div className={cn('min-[1800px]:row-start-2', TEXT)}>{intro}</div>
          <div
            ref={stage}
            className="relative aspect-[1.19] min-h-0 w-full min-[1800px]:col-start-2 min-[1800px]:row-span-full min-[1800px]:aspect-auto min-[1800px]:h-full"
          >
            {status !== 'unavailable' && <DioramaSkeleton isRevealing={isReady} />}
          </div>
          <div className={cn('min-[1800px]:col-start-1 min-[1800px]:row-start-3 min-[1800px]:mt-3', TEXT)}>{links}</div>
        </PageContentContainer>
      </PageWidthContainer>
      {chess && (
        <ChessControls
          status={chess}
          isUsingKeyboard={isUsingKeyboard}
          onRestart={() => scene.current?.restartChess()}
          onLeave={leaveChess}
          onKey={(key) => scene.current?.pressChessKey(key) ?? false}
        />
      )}
      {isReady &&
        !chess &&
        TARGETS.map(({ target, label, className }) => (
          <button
            key={target}
            type="button"
            onClick={() => scene.current?.activate(target)}
            onFocus={() => {
              setIsUsingKeyboard(true);
              scene.current?.highlight(target);
            }}
            onBlur={() => scene.current?.highlight(null)}
            className={cn(
              'night:bg-night night:text-white sr-only z-1 rounded-full bg-white text-gray-900 focus:not-sr-only focus:absolute focus:right-6 focus:bottom-20 focus:px-[16px] focus:py-[10px]',
              className
            )}
          >
            {label}
          </button>
        ))}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 z-1 mx-auto flex max-w-(--max-width) flex-wrap items-center justify-center gap-3 px-(--page-padding) *:pointer-events-auto min-[1100px]:justify-end">
        {status === 'loading' && (
          <p
            role="status"
            className="night:border-white/20 night:bg-night/75 night:text-white mb-0 flex h-[44px] items-center gap-[10px] rounded-full border border-black/10 bg-white/70 px-[18px] text-gray-900 shadow-sm"
          >
            <span
              aria-hidden
              className="size-[16px] rounded-full border-2 border-current border-t-transparent motion-safe:animate-spin"
            />
            Setting up the room…
          </p>
        )}
        {isReady && (
          <CameraControls
            onMove={(move) => scene.current?.moveCamera(move)}
            onReset={() => scene.current?.resetCamera()}
          />
        )}
        <ThemeToggle isDark={theme === 'dark'} onToggle={() => toggleTheme(scene.current)} />
      </div>
    </div>
  );
}

/** John changes the light in the room, and the page follows. Without a room it changes straight away. */
function toggleTheme(scene: Scene | null) {
  const next = getHeroTheme() === 'dark' ? 'light' : 'dark';
  selectHeroTheme(next);
  if (scene) scene.setTheme(next);
  else showHeroTheme(next);
}

/** Keeps the scene the right size and only animates it while somebody can see it. */
function observe(container: HTMLElement, stage: HTMLElement, scene: Scene) {
  let isOnScreen = false;
  const update = () => (isOnScreen && !document.hidden ? scene.start() : scene.stop());

  const visibility = new IntersectionObserver(([entry]) => {
    isOnScreen = entry.isIntersecting;
    update();
  });
  const size = new ResizeObserver(() => scene.resize());

  visibility.observe(container);
  size.observe(container);
  size.observe(stage);
  document.addEventListener('visibilitychange', update);

  return () => {
    visibility.disconnect();
    size.disconnect();
    document.removeEventListener('visibilitychange', update);
  };
}
