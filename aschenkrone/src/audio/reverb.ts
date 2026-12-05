import { seededRandom } from '../art/noise';

/** Procedural "mine hall" impulse response: exponentially decaying stereo noise. */
export function impulseResponse(ctx: BaseAudioContext, dur: number, seed = 5, power = 3.2): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * dur);
  const b = ctx.createBuffer(2, len, ctx.sampleRate);
  const rnd = seededRandom(seed);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / len, power);
  }
  return b;
}

/** A looping noise buffer: white, or smoothed (`smooth` 0..1, higher = darker). */
export function noiseBuffer(ctx: BaseAudioContext, dur: number, seed: number, smooth = 0, gain = 1): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  const rnd = seededRandom(seed);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = last * smooth + (rnd() * 2 - 1) * (1 - smooth);
    d[i] = last * gain;
  }
  return b;
}
