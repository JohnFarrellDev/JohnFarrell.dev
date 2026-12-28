import { ShaderChunk } from 'three';
import { describe, expect, it } from 'vitest';

import { skipUnlit } from './fasterShaders';

describe('skipUnlit', () => {
  it('should find all of the code it changes in the version of three.js that is installed', () => {
    const chunk = ShaderChunk.lights_fragment_begin;
    const count = (text: string, part: string) => text.split(part).length - 1;

    const changed = skipUnlit(chunk);

    // Both kinds of shadow, and every kind of light.
    expect(count(changed, 'if ( directLight.color != vec3( 0.0 )')).toBe(2 + count(chunk, 'RE_Direct( directLight'));
  });

  it('should complain rather than quietly do nothing', () => {
    expect(() => skipUnlit('void main() {}')).toThrow('three.js no longer has the shader code');
  });
});
