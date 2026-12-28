import { afterEach, describe, expect, it, vi } from 'vitest';

import { createPurr, createPurrSamples } from './purr';

const RATE = 8000;

function loudness(samples: Float32Array, from: number, to: number) {
  const section = samples.slice(from * RATE, to * RATE);
  return Math.sqrt(section.reduce((total, sample) => total + sample * sample, 0) / section.length);
}

describe('createPurrSamples', () => {
  it('should stay within range and loop without a click', () => {
    const samples = createPurrSamples(RATE);
    samples.forEach((sample) => expect(Math.abs(sample)).toBeLessThanOrEqual(1));
    expect(Math.abs(samples[0] - samples[samples.length - 1])).toBeLessThan(0.01);
  });

  it('should purr on both breaths with a pause in between', () => {
    const samples = createPurrSamples(RATE);
    const pause = loudness(samples, 0.74, 0.8);
    expect(loudness(samples, 0.2, 0.5)).toBeGreaterThan(pause * 10);
    expect(loudness(samples, 1.0, 1.4)).toBeGreaterThan(pause * 10);
  });
});

describe('createPurr', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('should stay silent until it is played', () => {
    const AudioContext = vi.fn();
    vi.stubGlobal('AudioContext', AudioContext);
    const purr = createPurr();
    purr.fadeOut();
    purr.dispose();
    expect(AudioContext).not.toHaveBeenCalled();
  });

  it('should have its sound ready soon after the click', () => {
    vi.useFakeTimers();
    const source = { connect: vi.fn((node) => node), start: vi.fn() };
    const createBuffer = vi.fn(() => ({ copyToChannel: vi.fn() }));
    class FakeAudioContext {
      sampleRate = RATE;
      destination = {};
      createGain = () => ({ gain: { value: 1 }, connect: (node: unknown) => node });
      createBuffer = createBuffer;
      createBufferSource = () => source;
      resume = vi.fn();
      close = vi.fn();
    }
    vi.stubGlobal('AudioContext', FakeAudioContext);

    createPurr().prepare();
    expect(source.start).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(createBuffer).toHaveBeenCalledWith(1, 1.84 * RATE, RATE);
    expect(source.start).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('should not break the page when sound is unavailable', () => {
    vi.stubGlobal('AudioContext', undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(() => createPurr().play()).not.toThrow();
    warn.mockRestore();
  });
});
