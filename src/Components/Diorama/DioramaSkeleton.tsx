import { cn } from '@/Utilities/cn';

import { START_ZOOM, measureRoom, projectPoint } from './scene/framing';
import { CAT_TREE, CHAIR, CHESS_CHAIR, CHESS_TABLE, DESK, LAMP, MONITOR, ROOM, WINDOW } from './scene/layout';

type Point = [number, number, number];
type Range = [number, number];

const TONES = {
  wall: 'fill-[#d2ebef] dark:fill-[#12283a]',
  shadedWall: 'fill-[#c5e3e8] dark:fill-[#0f2232]',
  floor: 'fill-[#b9dbe1] dark:fill-[#17334a]',
  window: 'fill-[#ebfbfd] dark:fill-[#0a1926]',
  top: 'fill-[#9fcbd3] dark:fill-[#2b536f]',
  front: 'fill-[#8fbfc8] dark:fill-[#234862]',
  side: 'fill-[#7fb1bb] dark:fill-[#1c3c54]',
};

interface Shape {
  tone: keyof typeof TONES;
  points: Point[];
}

function quad(tone: Shape['tone'], ...points: Point[]): Shape {
  return { tone, points };
}

/** The three sides of a box that face the opening camera angle. */
function box([left, right]: Range, [bottom, top]: Range, [back, front]: Range): Shape[] {
  return [
    quad('side', [right, bottom, front], [right, bottom, back], [right, top, back], [right, top, front]),
    quad('front', [left, bottom, front], [right, bottom, front], [right, top, front], [left, top, front]),
    quad('top', [left, top, front], [right, top, front], [right, top, back], [left, top, back]),
  ];
}

/** A box standing around a centre line, for posts, legs and bodies. */
function post(x: number, z: number, height: Range, width: number, depth = width) {
  return box([x - width / 2, x + width / 2], height, [z - depth / 2, z + depth / 2]);
}

const { width, depth, height } = ROOM;
const tree = CAT_TREE;
const table = CHESS_TABLE;
const seat = CHESS_CHAIR;

/** In the order they are painted, which is also the order in which the real things take their place. */
const PIECES: { name: string; shapes: Shape[] }[] = [
  {
    name: 'room',
    shapes: [
      quad('floor', [0, 0, 0], [width, 0, 0], [width, 0, depth], [0, 0, depth]),
      quad('shadedWall', [0, 0, 0], [0, 0, depth], [0, height, depth], [0, height, 0]),
      quad('wall', [0, 0, 0], [width, 0, 0], [width, height, 0], [0, height, 0]),
      quad(
        'window',
        [WINDOW.left, WINDOW.bottom, 0],
        [WINDOW.right, WINDOW.bottom, 0],
        [WINDOW.right, WINDOW.top, 0],
        [WINDOW.left, WINDOW.top, 0]
      ),
    ],
  },
  {
    name: 'desk',
    shapes: [
      ...post(DESK.x - 0.56, DESK.z, [0, DESK.height], 0.07, 0.5),
      ...post(1.18, 0.44, [0.02, 0.44], 0.25, 0.42),
      ...post(DESK.x + 0.56, DESK.z, [0, DESK.height], 0.07, 0.5),
      ...post(DESK.x, DESK.z, [DESK.height - 0.03, DESK.height], DESK.width, DESK.depth),
      ...post(MONITOR.x, MONITOR.z, [DESK.height, MONITOR.y], 0.05),
      ...post(MONITOR.x, MONITOR.z, [MONITOR.y - 0.175, MONITOR.y + 0.175], MONITOR.width, 0.03),
    ],
  },
  {
    name: 'drawers',
    shapes: [...post(1.9, 0.34, [0, 0.67], 0.44, 0.54), ...post(1.94, 0.24, [0.67, 0.8], 0.3, 0.22)],
  },
  {
    name: 'john',
    shapes: [
      ...post(CHAIR.x + 0.1, CHAIR.z - 0.36, [0, 0.5], 0.12),
      ...post(CHAIR.x, CHAIR.z, [0.03, 0.09], 0.42),
      ...post(CHAIR.x, CHAIR.z, [0.09, 0.4], 0.06),
      ...post(CHAIR.x, CHAIR.z - 0.15, [0.4, 0.56], 0.42, 0.55),
      ...post(CHAIR.x, CHAIR.z + 0.03, [0.5, 1.02], 0.38, 0.24),
      ...post(CHAIR.x, CHAIR.z, [1.02, 1.1], 0.12),
      ...post(CHAIR.x, CHAIR.z, [1.1, 1.38], 0.2, 0.23),
      ...post(CHAIR.x, CHAIR.z + 0.22, [0.54, 0.9], 0.38, 0.03),
    ],
  },
  {
    name: 'cat tree',
    shapes: [
      ...post(tree.x, tree.z, [0, 0.06], 0.62, 0.52),
      ...[-0.17, 0.17].flatMap((z) => [-0.22, 0.22].flatMap((x) => post(tree.x + x, tree.z + z, [0.06, 0.43], 0.09))),
      ...post(tree.x, tree.z, [0.43, 0.48], 0.62, 0.5),
      ...post(tree.x - 0.23, tree.z - 0.02, [0.48, 0.93], 0.09),
      ...post(tree.x - 0.12, tree.z - 0.06, [0.93, 0.97], 0.42, 0.26),
      ...post(tree.x + 0.12, tree.z + 0.03, [0.48, 0.78], 0.34, 0.36),
      ...post(tree.x + 0.12, tree.z + 0.03, [0.78, tree.bedHeight], 0.09),
      ...post(tree.x + 0.12, tree.z + 0.03, [tree.bedHeight - 0.02, tree.bedHeight + 0.06], 0.42),
      ...post(tree.x + 0.12, tree.z + 0.03, [tree.bedHeight + 0.06, tree.bedHeight + 0.19], 0.32),
    ],
  },
  {
    name: 'chess table',
    shapes: [
      ...post(seat.x - 0.2, seat.z, [0.43, 0.88], 0.02, 0.4),
      ...[-0.18, 0.18].flatMap((z) => [-0.19, 0.18].flatMap((x) => post(seat.x + x, seat.z + z, [0, 0.43], 0.025))),
      ...post(seat.x, seat.z, [0.43, 0.455], 0.4, 0.42),
      ...[-0.27, 0.27].flatMap((z) =>
        [-0.3, 0.3].flatMap((x) => post(table.x + x, table.z + z, [0, table.height], 0.025))
      ),
      ...post(table.x, table.z, [table.height - 0.03, table.height], 0.8, 0.68),
      ...post(table.x, table.z, [table.height, table.height + 0.03], 0.58, 0.54),
    ],
  },
  {
    name: 'lamp',
    shapes: [
      ...post(LAMP.x, LAMP.z, [0, 0.022], 0.26),
      ...post(LAMP.x, LAMP.z, [0.022, LAMP.y - 0.12], 0.02),
      ...post(LAMP.x, LAMP.z, [LAMP.y - 0.12, LAMP.y + 0.12], 0.32),
    ],
  },
];

/*
 * Perspective depends on how far away the camera is, which depends on the size of the screen. These are the distances
 * on a typical laptop and phone, and are close enough for anything in between.
 */
const largeView = createView(10.7);
const smallView = createView(19);

function createView(distance: number) {
  const room = measureRoom(distance);
  // The same space around it as the real room has.
  const [width, height] = [room.width * START_ZOOM, room.height * START_ZOOM];
  const [x, y] = [room.x - (width - room.width) / 2, room.y - (height - room.height) / 2];
  return { pieces: projectPieces(distance), viewBox: [x, y, width, height].join(' ') };
}

function projectPieces(distance: number) {
  return PIECES.map(({ name, shapes }) => ({
    name,
    faces: shapes.map(({ tone, points }) => ({
      tone,
      outline: points
        .map((point) =>
          projectPoint(point, distance)
            .map((value) => value.toFixed(3))
            .join(',')
        )
        .join(' '),
    })),
  }));
}

/**
 * Stands in for the room until three.js has loaded, filling the same stage. It is part of the page's HTML, so it is there from the first paint,
 * and then each piece fades away to reveal the real thing underneath.
 */
export function DioramaSkeleton({ isRevealing }: { isRevealing: boolean }) {
  return (
    <div
      aria-hidden
      data-testid="diorama-skeleton"
      className={cn('pointer-events-none absolute inset-0', !isRevealing && 'motion-safe:animate-pulse')}
    >
      <SkeletonView {...largeView} isRevealing={isRevealing} className="hidden sm:block" />
      <SkeletonView {...smallView} isRevealing={isRevealing} className="sm:hidden" />
    </div>
  );
}

interface SkeletonViewProps {
  pieces: ReturnType<typeof projectPieces>;
  viewBox: string;
  isRevealing: boolean;
  className: string;
}

function SkeletonView({ pieces, viewBox, isRevealing, className }: SkeletonViewProps) {
  return (
    <svg viewBox={viewBox} className={cn('h-full w-full overflow-visible', className)}>
      {pieces.map(({ name, faces }, index) => (
        <g
          key={name}
          className={cn('duration-500 motion-safe:transition-opacity', isRevealing && 'opacity-0')}
          style={{ transitionDelay: `${index * 140}ms` }}
        >
          {faces.map(({ tone, outline }, face) => (
            <polygon key={face} points={outline} className={TONES[tone]} />
          ))}
        </g>
      ))}
    </svg>
  );
}
