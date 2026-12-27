import * as THREE from 'three';

import { createRandom } from './math';

function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, context: canvas.getContext('2d')! };
}

function toTexture(canvas: HTMLCanvasElement, repeat: [number, number], isColour: boolean) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeat);
  texture.anisotropy = 4;
  if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Speckled greyscale noise, used as a bump map for carpet, plush and fabric. */
export function createFuzzTexture(repeat: [number, number], seed = 1) {
  const { canvas, context } = createCanvas(256, 256);
  const random = createRandom(seed);
  context.fillStyle = '#808080';
  context.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const shade = Math.floor(random() * 255);
    context.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.5)`;
    context.fillRect(random() * 256, random() * 256, 1 + random() * 2, 1 + random() * 3);
  }
  return toTexture(canvas, repeat, false);
}

export function createCarpetTexture() {
  const { canvas, context } = createCanvas(512, 512);
  const random = createRandom(7);
  context.fillStyle = '#cbb99f';
  context.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) {
    const tone = random();
    context.fillStyle =
      tone > 0.55 ? 'rgba(233, 219, 197, 0.45)' : tone > 0.03 ? 'rgba(164, 144, 117, 0.35)' : 'rgba(96, 80, 62, 0.5)';
    context.fillRect(random() * 512, random() * 512, 2 + random() * 5, 1.5);
  }
  return toTexture(canvas, [2.4, 2], true);
}

export function createWoodTexture(base: string, grain: string, seed: number) {
  const { canvas, context } = createCanvas(512, 256);
  const random = createRandom(seed);
  context.fillStyle = base;
  context.fillRect(0, 0, 512, 256);
  context.strokeStyle = grain;
  for (let i = 0; i < 110; i++) {
    const y = random() * 256;
    const drift = (random() - 0.5) * 14;
    context.globalAlpha = 0.08 + random() * 0.24;
    context.lineWidth = 0.5 + random() * 2.2;
    context.beginPath();
    context.moveTo(0, y);
    context.bezierCurveTo(170, y + drift, 340, y - drift, 512, y);
    context.stroke();
  }
  return toTexture(canvas, [1, 1], true);
}

/** Horizontal ridges for the sisal rope wound around the cat tree posts. */
export function createRopeTexture() {
  const { canvas, context } = createCanvas(64, 64);
  const gradient = context.createLinearGradient(0, 0, 0, 64);
  gradient.addColorStop(0, '#8f713c');
  gradient.addColorStop(0.5, '#ecd393');
  gradient.addColorStop(1, '#8f713c');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  context.strokeStyle = 'rgba(110, 82, 40, 0.45)';
  for (let x = -64; x < 64; x += 8) {
    context.beginPath();
    context.moveTo(x, 64);
    context.lineTo(x + 24, 0);
    context.stroke();
  }
  return toTexture(canvas, [3, 26], true);
}

export function createChessboardTexture() {
  const { canvas, context } = createCanvas(512, 512);
  const margin = 46;
  const square = (512 - margin * 2) / 8;
  context.fillStyle = '#26282c';
  context.fillRect(0, 0, 512, 512);
  context.fillStyle = '#f3f3f1';
  context.fillRect(margin - 8, margin - 8, 512 - (margin - 8) * 2, 512 - (margin - 8) * 2);
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 8; column++) {
      context.fillStyle = (row + column) % 2 === 0 ? '#f3f3f1' : '#303237';
      context.fillRect(margin + column * square, margin + row * square, square, square);
    }
  }
  return toTexture(canvas, [1, 1], true);
}
export const CHESSBOARD_PLAYABLE = (512 - 46 * 2) / 512;

/** The London stock brick building opposite, transparent where the sky shows through. */
export function createNeighbourTexture() {
  const { canvas, context } = createCanvas(1024, 1024);
  const random = createRandom(21);
  const bricks = ['#a98a5b', '#b7986a', '#94764c', '#c0a273', '#8a6a48', '#a87a55'];

  context.save();
  context.beginPath();
  context.moveTo(0, 1024);
  context.lineTo(0, 250);
  context.lineTo(330, 250);
  context.lineTo(330, 400);
  context.lineTo(760, 600);
  context.lineTo(760, 1024);
  context.closePath();
  context.clip();
  context.fillStyle = '#cfc3a8';
  context.fillRect(0, 0, 1024, 1024);
  for (let row = 0; row < 43; row++) {
    const y = row * 24;
    for (let column = -1; column < 18; column++) {
      const isRedCourse = row === 21 || row === 27;
      context.fillStyle = isRedCourse ? '#b0563c' : bricks[Math.floor(random() * bricks.length)];
      context.fillRect(column * 60 + (row % 2) * 30, y, 56, 20);
    }
  }
  context.restore();

  context.strokeStyle = '#4d5058';
  context.lineWidth = 26;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(322, 388);
  context.lineTo(786, 604);
  context.stroke();
  context.fillStyle = '#7b7469';
  context.fillRect(0, 236, 346, 20);

  return toTexture(canvas, [1, 1], true);
}
