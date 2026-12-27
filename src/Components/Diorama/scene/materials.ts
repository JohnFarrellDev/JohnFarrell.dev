import * as THREE from 'three';

import { createFuzzTexture, createRopeTexture, createWoodTexture } from './textures';

function standard(color: string, roughness = 0.8, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
}

/** Materials shared between props so that static furniture can be merged into very few draw calls. */
export function createMaterials() {
  return {
    whitePaint: standard('#f4f4f1', 0.55),
    blackPlastic: standard('#1d1e21', 0.5),
    blackMetal: standard('#202124', 0.4, { metalness: 0.5 }),
    greyPlastic: standard('#3a3c42', 0.65),
    chrome: standard('#b9bcc2', 0.3, { metalness: 0.9 }),
    walnut: standard('#ffffff', 0.5, { map: createWoodTexture('#6d4b36', '#3a2417', 3) }),
    acacia: standard('#ffffff', 0.55, { map: createWoodTexture('#a86f44', '#5e3519', 9) }),
    deskMat: standard('#8d8177', 0.85),
    plush: standard('#918d97', 1, { bumpMap: createFuzzTexture([2, 2], 5), bumpScale: 5 }),
    rope: standard('#ffffff', 0.95, { map: createRopeTexture() }),
    curtain: standard('#8d7c5f', 0.95, { side: THREE.DoubleSide }),
    lightWood: standard('#d9a862', 0.45),
    ebony: standard('#1b1a1c', 0.38),
    // Lighter than the dark squares, or the black pieces would vanish on them by night.
    darkWood: standard('#4b352c', 0.4),
    blueMetal: standard('#24407a', 0.35, { metalness: 0.4 }),
    redPlastic: standard('#c63a31', 0.6),
  };
}

export type Materials = ReturnType<typeof createMaterials>;
