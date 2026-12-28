import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** How much the reflections are blurred, in radians. */
const BLUR = 0.04;

/**
 * The soft light and reflections that come from all around. Making them takes six shaders, and the browser would stand
 * still while it compiled one after the other. So it is rehearsed first without drawing anything, which only starts
 * the shaders off. They can then compile at the same time as those of the room.
 */
export function createEnvironment(renderer: THREE.WebGLRenderer) {
  const surroundings = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  const compiling: Promise<unknown>[] = [];

  const { render } = renderer;
  renderer.render = (scene, camera) => {
    compiling.push(renderer.compileAsync(scene, camera));
  };
  let target = generator.fromScene(surroundings, BLUR);
  renderer.render = render;

  return {
    /** Black until it has been drawn, but enough to know which shaders everything it lights up will need. */
    placeholder: target.texture,
    compiled: Promise.all(compiling),
    /** Expects everything to have compiled. Can be repeated if the graphics card has forgotten the result. */
    draw() {
      const rehearsal = target;
      target = generator.fromScene(surroundings, BLUR);
      rehearsal.dispose();
      generator.dispose();
      surroundings.dispose();
      return target.texture;
    },
    dispose() {
      target.dispose();
    },
  };
}
