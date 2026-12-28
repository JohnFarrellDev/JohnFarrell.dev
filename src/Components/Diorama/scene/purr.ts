import { createRandom, smoothstep } from './math';

/** Cats purr while breathing both in and out, slightly faster and brighter on the way in. */
const BREATHS = [
  { start: 0, length: 0.72, pulsesPerSecond: 27, loudness: 0.8 },
  { start: 0.8, length: 0.92, pulsesPerSecond: 23, loudness: 1 },
];
const LOOP_LENGTH = 1.84;
const VOLUME = 0.32;

/** One full breath of purring that can be looped: a train of soft, muffled thuds. */
export function createPurrSamples(sampleRate: number) {
  const samples = new Float32Array(Math.round(LOOP_LENGTH * sampleRate));
  const random = createRandom(17);
  // Two gentle low pass filters in a row take the hiss off the noise.
  const smoothing = 1 - Math.exp((-2 * Math.PI * 420) / sampleRate);
  let first = 0;
  let second = 0;
  let peak = 0;

  for (let i = 0; i < samples.length; i++) {
    const time = i / sampleRate;
    const breath = BREATHS.find(({ start, length }) => time >= start && time < start + length);
    let sound = 0;
    if (breath) {
      const progress = (time - breath.start) / breath.length;
      const swell = smoothstep(0, 0.25, progress) * smoothstep(1, 0.6, progress);
      const sincePulse = ((time - breath.start) * breath.pulsesPerSecond) % 1;
      const thud = smoothstep(0, 0.08, sincePulse) * Math.exp(-sincePulse * 5);
      const rumble = Math.sin((sincePulse / breath.pulsesPerSecond) * Math.PI * 2 * 95);
      sound = (rumble * 0.6 + (random() * 2 - 1) * 1.6) * thud * swell * breath.loudness;
    }
    first += (sound - first) * smoothing;
    second += (first - second) * smoothing;
    samples[i] = second;
    peak = Math.max(peak, Math.abs(second));
  }

  return samples.map((sample) => sample / peak);
}

/** Browsers only allow sound after a click, so nothing is created until the first time Trixie is clicked. */
export function createPurr() {
  let context: AudioContext | null = null;
  let volume: GainNode | null = null;

  function start() {
    context = new AudioContext();
    volume = context.createGain();
    volume.gain.value = 0;
    // Only the rest has to happen during the click. This would hold up the room for a moment.
    setTimeout(addSound);
  }

  function addSound() {
    if (!context || !volume) return;
    const samples = createPurrSamples(context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.copyToChannel(samples, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(volume).connect(context.destination);
    source.start();
  }

  function fadeTo(level: number, seconds: number) {
    if (!context || !volume) return;
    volume.gain.cancelScheduledValues(context.currentTime);
    volume.gain.setTargetAtTime(level, context.currentTime, seconds / 3);
  }

  return {
    /** Gets the sound ready. Call this from the click itself, as John takes a while to reach her. */
    prepare() {
      try {
        if (!context) start();
        void context?.resume();
      } catch (error) {
        // A silent cat is still a happy cat.
        console.warn('The purr could not be played', error);
      }
    },
    play() {
      fadeTo(VOLUME, 0.4);
    },
    fadeOut() {
      fadeTo(0, 0.9);
    },
    dispose() {
      void context?.close();
      context = null;
    },
  };
}
