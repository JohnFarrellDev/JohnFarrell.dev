import { ShaderChunk } from 'three';

/** Where three.js works out how the light that reaches a surface bounces off it. */
const BOUNCE =
  'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
/** Where it looks up whether something is in the way of the light. */
const SHADOWS = [
  /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( spotShadowMap.*;/,
  /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap.*;/,
];
const IS_LIT = 'if ( directLight.color != vec3( 0.0 ) && dot( geometryNormal, directLight.direction ) > 0.0 )';

function onlyIfLit(chunk: string, code: string | RegExp) {
  const line = typeof code === 'string' ? code : code.exec(chunk)?.[0];
  // Everything would still look right without this, but it should not get lost without anybody noticing.
  if (!line || !chunk.includes(line)) throw new Error(`three.js no longer has the shader code: ${code}`);
  return chunk.split(line).join(`${IS_LIT} {\n${line}\n}`);
}

/** Skips the lights that are off or behind a surface, along with their shadows, as they make no difference to it. */
export function skipUnlit(chunk: string) {
  return [...SHADOWS, BOUNCE].reduce(onlyIfLit, chunk);
}

const original = ShaderChunk.lights_fragment_begin;

/** Changes the shaders of everything that three.js draws from now on. They come out looking exactly the same. */
export function speedUpShaders() {
  try {
    ShaderChunk.lights_fragment_begin = skipUnlit(original);
  } catch (error) {
    console.warn(error);
  }
}
