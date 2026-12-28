import * as THREE from 'three';

import { type Preview, type TokenKind, createEditorState, pressKey, tokenize } from './editorSimulation';

const WIDTH = 1600;
const HEIGHT = 650;
const EDITOR_WIDTH = 930;
const LINE_HEIGHT = 29;
const CODE_LEFT = 262;
const CODE_TOP = 82;
const CODE_FONT = '21px Consolas, Menlo, "DejaVu Sans Mono", monospace';
const UI_FONT = '"Segoe UI", system-ui, sans-serif';

const TOKEN_COLOURS: Record<TokenKind, string> = {
  keyword: '#c792ea',
  string: '#c3e88d',
  tag: '#7fdbca',
  number: '#f78c6c',
  function: '#82aaff',
  punctuation: '#89a4bb',
  plain: '#d6deeb',
};

const TONES: Record<string, { page: string; card: string; accent: string }> = {
  slate: { page: '#e5e9ee', card: '#ffffff', accent: '#5b6b7d' },
  teal: { page: '#c9f2f3', card: '#f4ffff', accent: '#138a92' },
  plum: { page: '#eadcf8', card: '#fdf9ff', accent: '#7d3fb2' },
  amber: { page: '#fdebc4', card: '#fffdf6', accent: '#c67a08' },
};

const FILES = ['src', '  Avatar.tsx', '  Button.tsx', '  CatCard.tsx', '  Card.tsx', '  trixie.png', 'package.json'];

/** The parts of the screen that change by themselves, so that the rest does not have to be sent to the graphics card. */
const LINE = { x: 196, width: EDITOR_WIDTH - 196, height: LINE_HEIGHT + 1 };
const STATUS = { x: 690, y: HEIGHT - 26, width: EDITOR_WIDTH - 690, height: 26 };
const PREVIEW = { x: EDITOR_WIDTH + 4, y: 50, width: WIDTH - EDITOR_WIDTH - 4, height: HEIGHT - 50 };

/** Where the preview is on the screen, from 0 to 1. It is lit up by `flash` whenever something is saved. */
export const PREVIEW_AREA = {
  left: PREVIEW.x / WIDTH,
  right: 1,
  top: PREVIEW.y / HEIGHT,
  bottom: 1,
};

function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  // Everything drawn here is copied straight out again.
  return { canvas, context: canvas.getContext('2d', { willReadFrequently: true })! };
}

/** Draws the code editor and the frontend it is changing, and decides when the next key is pressed. */
export function createScreen(renderer: THREE.WebGLRenderer) {
  const { canvas, context } = createCanvas(WIDTH, HEIGHT);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const state = createEditorState();
  let untilNextKey = 1;
  let caretVisible = true;
  let flash = 0;

  /** Everything after this is only sent to the graphics card, which has to be given the whole picture if it forgets. */
  function redraw() {
    drawEditor(context, state.lines, state.cursor, caretVisible);
    drawBrowser(context, state.preview);
    texture.needsUpdate = true;
  }
  redraw();

  function createPatch(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
    const patch = createCanvas(width, height);
    const source = new THREE.CanvasTexture(patch.canvas);
    /** Draws what belongs at this part of the screen over what was there before. */
    return (x: number, y: number, isLast: boolean) => {
      patch.context.setTransform(1, 0, 0, 1, -x, -y);
      draw(patch.context);
      // The smaller copies of the picture only have to be made once everything is in place.
      texture.generateMipmaps = isLast;
      renderer.copyTextureToTexture(source, texture, null, new THREE.Vector2(x, HEIGHT - y - height));
      texture.generateMipmaps = true;
    };
  }

  const redrawStatus = createPatch(STATUS.width, STATUS.height, (patch) => drawStatusBar(patch, state.cursor));
  const redrawPreview = createPatch(PREVIEW.width, PREVIEW.height, (patch) => drawBrowser(patch, state.preview));
  let lineToDraw = 0;
  const redrawLine = createPatch(LINE.width, LINE.height, (patch) => {
    patch.fillStyle = '#0b1a2b';
    patch.fillRect(LINE.x, 0, LINE.width, HEIGHT);
    drawCode(patch, state.lines, state.cursor, caretVisible, lineToDraw - 1, lineToDraw + 1);
  });

  function redrawCode(line: number, isLast: boolean) {
    lineToDraw = line;
    redrawLine(LINE.x, Math.floor(CODE_TOP + (line - 0.5) * LINE_HEIGHT), isLast);
  }

  return {
    texture,
    redraw,
    /** How brightly the preview is lit up after being saved. */
    getFlash: () => flash * 0.55,
    /** Returns whether a key was pressed this frame and whether John is mid-flow or pausing to look. */
    update(time: number, delta: number, isAtKeyboard: boolean) {
      let pressed = false;

      if (isAtKeyboard) untilNextKey -= delta;
      const isPausing = untilNextKey > 0.35;
      const blink = time % 1.06 < 0.53 || !isPausing;
      const hasBlinked = blink !== caretVisible;
      caretVisible = blink;

      if (untilNextKey <= 0) {
        const { line } = state.cursor;
        const keystroke = pressKey(state);
        pressed = true;
        untilNextKey = keystroke === 'delete' ? 0.055 : 0.07 + Math.random() * 0.11;
        if (keystroke === 'save') {
          flash = 1;
          untilNextKey = 1.9;
          redrawPreview(PREVIEW.x, PREVIEW.y, false);
        }
        if (line !== state.cursor.line) redrawCode(line, false);
        redrawStatus(STATUS.x, STATUS.y, false);
        redrawCode(state.cursor.line, true);
      } else if (hasBlinked) {
        redrawCode(state.cursor.line, true);
      }

      if (flash > 0) flash = Math.max(0, flash - delta * 1.6);
      return { pressed, isPausing: isPausing || !isAtKeyboard };
    },
  };
}

function drawEditor(
  context: CanvasRenderingContext2D,
  lines: string[],
  cursor: { line: number; column: number },
  caretVisible: boolean
) {
  context.fillStyle = '#0b1a2b';
  context.fillRect(0, 0, EDITOR_WIDTH, HEIGHT);
  context.fillStyle = '#081423';
  context.fillRect(0, 0, 196, HEIGHT);
  context.fillRect(196, 0, EDITOR_WIDTH - 196, 50);
  context.fillStyle = '#0b1a2b';
  context.fillRect(196, 0, 190, 50);
  context.fillStyle = '#2caeba';
  context.fillRect(196, 0, 190, 3);
  drawStatusBar(context, cursor);

  context.textBaseline = 'middle';
  context.font = `18px ${UI_FONT}`;
  context.fillStyle = '#d6deeb';
  context.fillText('CatCard.tsx', 222, 27);

  FILES.forEach((file, index) => {
    const y = 74 + index * 30;
    if (file.trim() === 'CatCard.tsx') {
      context.fillStyle = '#16304a';
      context.fillRect(0, y - 15, 196, 30);
    }
    context.fillStyle = '#8ba2b8';
    context.font = `17px ${UI_FONT}`;
    context.fillText(file.trim(), file.startsWith(' ') ? 42 : 20, y);
  });

  drawCode(context, lines, cursor, caretVisible, 0, lines.length - 1);
}

function drawStatusBar(context: CanvasRenderingContext2D, cursor: { line: number; column: number }) {
  context.fillStyle = '#2caeba';
  context.fillRect(0, HEIGHT - 26, EDITOR_WIDTH, 26);
  context.textBaseline = 'middle';
  context.fillStyle = '#04252a';
  context.font = `15px ${UI_FONT}`;
  context.fillText(`Ln ${cursor.line + 1}, Col ${cursor.column + 1}    TypeScript JSX`, 700, HEIGHT - 12);
}

/** Draws some of the lines of code, on top of a background that is already there. */
function drawCode(
  context: CanvasRenderingContext2D,
  lines: string[],
  cursor: { line: number; column: number },
  caretVisible: boolean,
  first: number,
  last: number
) {
  context.textBaseline = 'middle';
  context.font = CODE_FONT;
  const characterWidth = context.measureText('M').width;
  context.fillStyle = '#12273c';
  context.fillRect(196, CODE_TOP + cursor.line * LINE_HEIGHT - LINE_HEIGHT / 2, EDITOR_WIDTH - 196, LINE_HEIGHT);

  lines.forEach((line, index) => {
    if (index < first || index > last) return;
    const y = CODE_TOP + index * LINE_HEIGHT;
    context.fillStyle = index === cursor.line ? '#c5e4fd' : '#425a72';
    context.textAlign = 'right';
    context.fillText(String(index + 1), CODE_LEFT - 18, y);
    context.textAlign = 'left';
    let x = CODE_LEFT;
    tokenize(line).forEach(({ text, kind }) => {
      context.fillStyle = TOKEN_COLOURS[kind];
      context.fillText(text, x, y);
      x += characterWidth * text.length;
    });
  });

  if (caretVisible) {
    context.fillStyle = '#7fdbca';
    const y = CODE_TOP + cursor.line * LINE_HEIGHT;
    context.fillRect(CODE_LEFT + cursor.column * characterWidth, y - 13, 3, 26);
  }
}

function drawBrowser(context: CanvasRenderingContext2D, preview: Preview) {
  const left = EDITOR_WIDTH + 4;
  const width = WIDTH - left;
  const centre = left + width / 2;
  const tone = TONES[preview.tone] ?? TONES.slate;
  context.textBaseline = 'middle';

  context.fillStyle = '#000000';
  context.fillRect(EDITOR_WIDTH, 0, 4, HEIGHT);
  context.fillStyle = '#dfe3e8';
  context.fillRect(left, 0, width, 50);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((colour, index) => {
    context.fillStyle = colour;
    circle(context, left + 26 + index * 24, 25, 7);
  });
  context.fillStyle = '#ffffff';
  roundedRect(context, left + 104, 10, width - 130, 30, 15);
  context.fillStyle = '#5c6773';
  context.font = `16px ${UI_FONT}`;
  context.fillText('localhost:3000', left + 124, 26);

  context.fillStyle = tone.page;
  context.fillRect(left, 50, width, HEIGHT - 50);

  const cardWidth = 420;
  const cardTop = 92;
  const cardHeight = 508;
  context.fillStyle = 'rgba(20, 30, 50, 0.13)';
  roundedRect(context, centre - cardWidth / 2 + 4, cardTop + 10, cardWidth, cardHeight, preview.radius * 1.4);
  context.fillStyle = tone.card;
  roundedRect(context, centre - cardWidth / 2, cardTop, cardWidth, cardHeight, preview.radius * 1.4);

  drawCatPortrait(context, centre, cardTop + 118, tone.accent);
  context.textAlign = 'center';
  context.fillStyle = '#1c2733';
  context.font = `bold 44px ${UI_FONT}`;
  context.fillText(preview.title, centre, cardTop + 256);

  if (preview.badge) {
    context.font = `bold 21px ${UI_FONT}`;
    const badgeWidth = context.measureText(preview.badge).width + 44;
    context.fillStyle = tone.page;
    roundedRect(context, centre - badgeWidth / 2, cardTop + 291, badgeWidth, 40, 20);
    context.fillStyle = tone.accent;
    context.fillText(preview.badge, centre, cardTop + 312);
  }

  context.fillStyle = '#5c6773';
  context.font = `23px ${UI_FONT}`;
  context.fillText('Treats today: 3', centre, cardTop + 368);
  context.fillStyle = tone.accent;
  roundedRect(context, centre - 125, cardTop + 404, 250, 62, Math.min(31, preview.radius));
  context.fillStyle = '#ffffff';
  context.font = `bold 25px ${UI_FONT}`;
  context.fillText(preview.button, centre, cardTop + 436);
  context.textAlign = 'left';
}

function drawCatPortrait(context: CanvasRenderingContext2D, x: number, y: number, background: string) {
  context.fillStyle = background;
  circle(context, x, y, 88);
  context.fillStyle = '#1a1716';
  context.beginPath();
  context.moveTo(x - 58, y - 8);
  context.lineTo(x - 50, y - 66);
  context.lineTo(x - 14, y - 38);
  context.lineTo(x + 14, y - 38);
  context.lineTo(x + 50, y - 66);
  context.lineTo(x + 58, y - 8);
  context.closePath();
  context.fill();
  context.beginPath();
  context.ellipse(x, y + 8, 60, 50, 0, 0, Math.PI * 2);
  context.fill();
  [-1, 1].forEach((side) => {
    context.fillStyle = '#d6d23c';
    context.beginPath();
    context.ellipse(x + side * 24, y + 2, 13, 11, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#050505';
    context.beginPath();
    context.ellipse(x + side * 24, y + 2, 4.5, 10, 0, 0, Math.PI * 2);
    context.fill();
  });
  context.fillStyle = '#6b4a48';
  context.beginPath();
  context.ellipse(x, y + 22, 7, 5, 0, 0, Math.PI * 2);
  context.fill();
}

function circle(context: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
}
