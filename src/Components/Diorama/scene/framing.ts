import { ROOM } from './layout';

/*
 * How the room is framed when the page opens. The loading skeleton is drawn with the same numbers as the real camera
 * so that one lands exactly on top of the other. Keep three.js out of this file, as the skeleton cannot wait for it.
 */
export const FIELD_OF_VIEW = 26;
export const TARGET: [number, number, number] = [ROOM.width / 2, 0.85, ROOM.depth / 2 - 0.1];
export const START = { azimuth: 0.62, polar: 1.17 };

/** Below this width the text sits above the room rather than beside it. */
export const WIDE_LAYOUT = 900;

/**
 * `width` and `height` are how much of the room (in metres) has to fit in the space left over by the text.
 * `share` is how much of the hero's width that space is.
 */
export const WIDE = { width: 5.2, height: 4.1, share: 0.6, shift: 0.18 };
/** `header` and `footer` are the pixels taken up by the text above the room and the controls below it. */
export const STACKED = { width: 5.2, height: 3.8, share: 0.98, header: 190, footer: 64 };

export function frameRoom(width: number, height: number) {
  const slope = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
  const isWide = width >= WIDE_LAYOUT;
  const { share, ...room } = isWide ? WIDE : STACKED;
  const freeHeight = isWide ? height : Math.max(200, height - STACKED.header - STACKED.footer);
  const pixelsPerMetre = Math.min(freeHeight / room.height, (width * share) / room.width);

  return {
    distance: height / 2 / pixelsPerMetre / slope,
    /** Slides the picture, rather than the camera, to make space for the text. */
    offsetX: isWide ? -width * WIDE.shift : 0,
    offsetY: isWide ? 0 : (STACKED.footer - STACKED.header) / 2,
  };
}

/** Where a point in the room appears, in metres right of and below the centre of the picture. */
export function projectPoint([x, y, z]: readonly [number, number, number], distance: number): [number, number] {
  const [dx, dy, dz] = [x - TARGET[0], y - TARGET[1], z - TARGET[2]];
  const { azimuth, polar } = START;
  const right = dx * Math.cos(azimuth) - dz * Math.sin(azimuth);
  const outward = dx * Math.sin(azimuth) + dz * Math.cos(azimuth);
  const up = dy * Math.sin(polar) - outward * Math.cos(polar);
  const nearer = dy * Math.cos(polar) + outward * Math.sin(polar);
  const scale = distance / (distance - nearer);
  return [right * scale, -up * scale];
}
