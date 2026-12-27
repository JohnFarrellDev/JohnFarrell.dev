'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { cn } from '@/Utilities/cn';
import { getHeroTheme, selectHeroTheme, showHeroTheme, subscribeToHeroTheme } from '@/Utilities/heroTheme';

import { CameraControls } from './CameraControls';
import { DioramaSkeleton } from './DioramaSkeleton';
import { ThemeToggle } from './ThemeToggle';
import type { Diorama as Scene } from './scene/createDiorama';

const DESCRIPTION =
  'A 3D model of my home office. I am typing at my desk beneath the window, with code and a web page on the monitor. ' +
  'My black cat Trixie is curled up on top of her cat tree and purrs when she is stroked, and a chess game is set up on the table behind me.';

export function Diorama({ className }: { className?: string }) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const isReady = status === 'ready';
  const theme = useSyncExternalStore(subscribeToHeroTheme, getHeroTheme, () => 'light' as const);

  useEffect(() => {
    let isCancelled = false;
    let stopObserving = () => {};

    async function load() {
      // Three.js is by far the largest thing on the page, so it waits until the text is already usable.
      const { createDiorama } = await import('./scene/createDiorama');
      if (isCancelled || !canvas.current || !container.current) return;

      const created = createDiorama(canvas.current, {
        theme: getHeroTheme(),
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        onThemeShown: (shown) => showHeroTheme(shown),
      });
      scene.current = created;
      await created.prepare();
      if (isCancelled || !container.current) return;
      stopObserving = observe(container.current, created);
      setStatus('ready');
    }

    load().catch((error) => {
      // Without WebGL the hero is still a complete page, just without the room.
      console.warn('The 3D room could not be displayed', error);
      if (!isCancelled) setStatus('unavailable');
    });

    return () => {
      isCancelled = true;
      stopObserving();
      scene.current?.dispose();
      scene.current = null;
      showHeroTheme(getHeroTheme(), { instantly: true });
    };
  }, []);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    selectHeroTheme(next);
    if (scene.current) scene.current.setTheme(next);
    else showHeroTheme(next);
  }

  return (
    <div ref={container} className={cn('absolute inset-0 overflow-hidden', className)}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={DESCRIPTION}
        className={cn(
          'h-full w-full cursor-grab transition-opacity duration-200 active:cursor-grabbing',
          isReady ? 'opacity-100' : 'opacity-0'
        )}
      />
      {status !== 'unavailable' && <DioramaSkeleton isRevealing={isReady} />}
      {/* Clicking Trixie in the scene does the same. This gives keyboards and screen readers a way to reach her. */}
      {isReady && (
        <button
          type="button"
          onClick={() => scene.current?.petCat()}
          onFocus={() => scene.current?.highlightCat(true)}
          onBlur={() => scene.current?.highlightCat(false)}
          className="night:bg-night night:text-white sr-only z-1 rounded-full bg-white text-gray-900 focus:not-sr-only focus:absolute focus:right-6 focus:bottom-20 focus:px-[16px] focus:py-[10px]"
        >
          Stroke Trixie
        </button>
      )}
      <div className="absolute inset-x-0 bottom-4 z-1 flex flex-wrap items-center justify-center gap-3 px-(--page-padding) md:right-6 md:left-auto md:justify-end">
        {status === 'loading' && (
          <p
            role="status"
            className="night:border-white/20 night:bg-white/10 night:text-white mb-0 flex h-[44px] items-center gap-[10px] rounded-full border border-black/10 bg-white/70 px-[18px] text-gray-900 shadow-sm"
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
        <ThemeToggle isDark={theme === 'dark'} onToggle={toggleTheme} />
      </div>
    </div>
  );
}

/** Keeps the scene the right size and only animates it while somebody can see it. */
function observe(container: HTMLElement, scene: Scene) {
  let isOnScreen = false;
  const update = () => (isOnScreen && !document.hidden ? scene.start() : scene.stop());

  const visibility = new IntersectionObserver(([entry]) => {
    isOnScreen = entry.isIntersecting;
    update();
  });
  const size = new ResizeObserver(() => scene.resize());
  // Scrolling the page should not zoom the room, although pinching a trackpad (which sets ctrlKey) should.
  const keepScrolling = (event: WheelEvent) => {
    if (!event.ctrlKey) event.stopPropagation();
  };

  visibility.observe(container);
  size.observe(container);
  container.addEventListener('wheel', keepScrolling, { capture: true, passive: true });
  document.addEventListener('visibilitychange', update);

  return () => {
    visibility.disconnect();
    size.disconnect();
    container.removeEventListener('wheel', keepScrolling, { capture: true });
    document.removeEventListener('visibilitychange', update);
  };
}
