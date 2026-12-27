import { clamp } from './math';

/** A pause this long (in milliseconds) means the next movement of the wheel is a new scroll. */
const SCROLL_GAP = 250;
const LINE_HEIGHT = 16;
const PAGE_HEIGHT = 120;
const ZOOM_PER_PIXEL = 0.0012;
/** Slow devices merge several notches of the wheel (100 to 120 pixels each) into one event, so leave room for a few. */
const LARGEST_SCROLL = 360;
/** Pinching a trackpad reports much smaller movements than scrolling does. */
const PINCH_SPEED = 8;
const LARGEST_PINCH = 120;

type WheelMovement = Pick<WheelEvent, 'deltaY' | 'deltaMode' | 'ctrlKey'>;

/** How much further away (above 1) or closer (below 1) a movement of the wheel takes the camera. */
export function wheelZoomFactor({ deltaY, deltaMode, ctrlKey }: WheelMovement) {
  const pixels = deltaY * [1, LINE_HEIGHT, PAGE_HEIGHT][deltaMode];
  const distance = ctrlKey
    ? clamp(pixels * PINCH_SPEED, -LARGEST_PINCH, LARGEST_PINCH)
    : clamp(pixels, -LARGEST_SCROLL, LARGEST_SCROLL);
  return Math.exp(distance * ZOOM_PER_PIXEL);
}

/**
 * Decides whether the wheel zooms the room or scrolls the page. Whatever a scroll starts out doing it carries on doing
 * until the wheel rests, so the page never lurches when the zoom runs out, and scrolling past the room is never caught.
 */
export function createWheelLatch() {
  let lastTime = -Infinity;
  let isZooming = false;

  return (time: number, canZoom: () => boolean) => {
    if (time - lastTime > SCROLL_GAP) isZooming = canZoom();
    lastTime = time;
    return isZooming;
  };
}
