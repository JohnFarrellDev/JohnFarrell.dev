'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { cn } from '@/Utilities/cn';
import { getHeroTheme, selectHeroTheme, showHeroTheme, subscribeToHeroTheme } from '@/Utilities/heroTheme';

import { CameraControls } from './CameraControls';
import { ThemeToggle } from './ThemeToggle';
import type { Diorama as Scene } from './scene/createDiorama';

const DESCRIPTION =
  'A 3D model of my home office. I am typing at my desk beneath the window, with code and a web page on the monitor. ' +
  'My black cat Trixie is curled up on top of her cat tree, and a chess game is set up on the table behind me.';

export function Diorama({ className }: { className?: string }) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene>(null);
  const [isReady, setIsReady] = useState(false);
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
      stopObserving = observe(container.current, created);
      setIsReady(true);
    }

    load().catch((error) => {
      // Without WebGL the hero is still a complete page, just without the room.
      console.warn('The 3D room could not be displayed', error);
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
          'h-full w-full cursor-grab transition-opacity duration-1000 active:cursor-grabbing',
          isReady ? 'opacity-100' : 'opacity-0'
        )}
      />
      <div className="absolute inset-x-0 bottom-4 z-1 flex flex-wrap items-center justify-center gap-3 px-(--page-padding) md:right-6 md:left-auto md:justify-end">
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
