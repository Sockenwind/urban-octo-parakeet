import { seededRandom } from '../art/noise';
import { INTRO_TIMES as K } from './introScript';

/**
 * The intro soundtrack, written as a WebAudio schedule. Works with a live AudioContext
 * (in the game) and with an OfflineAudioContext (when rendering the video).
 * `t0` is the context time at which the intro starts.
 */
export function scheduleIntroAudio(ctx: BaseAudioContext, out: AudioNode, t0: number): { stop: () => void } {
  const rnd = seededRandom(1234);
  const nodes: AudioScheduledSourceNode[] = [];
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(out);

  // reverb from a procedural impulse response
  const conv = ctx.createConvolver();
  {
    const len = Math.floor(ctx.sampleRate * 3.2);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    }
    conv.buffer = ir;
  }
  const wet = ctx.createGain();
  wet.gain.value = 0.5;
  conv.connect(wet).connect(master);
  const dry = ctx.createGain();
  dry.connect(master);
  const send = (n: AudioNode, amount: number) => {
    const g = ctx.createGain();
    g.gain.value = amount;
    n.connect(g).connect(conv);
    n.connect(dry);
  };

  const noiseBuf = (dur: number) => {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = rnd() * 2 - 1;
    return b;
  };
  const longNoise = noiseBuf(4);

  const T = (t: number) => t0 + t;
  const osc = (type: OscillatorType, f: number, start: number, end: number) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, T(start));
    o.start(T(start));
    o.stop(T(end) + 0.1);
    nodes.push(o);
    return o;
  };
  const noise = (start: number, end: number, loop = true) => {
    const s = ctx.createBufferSource();
    s.buffer = longNoise;
    s.loop = loop;
    s.start(T(start));
    s.stop(T(end) + 0.1);
    nodes.push(s);
    return s;
  };
  /** gain with attack/hold/release (seconds, intro time) */
  const env = (peak: number, a0: number, a1: number, r0: number, r1: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, T(a0));
    g.gain.linearRampToValueAtTime(peak, T(a1));
    g.gain.setValueAtTime(peak, T(r0));
    g.gain.linearRampToValueAtTime(0.0001, T(r1));
    return g;
  };
  const lp = (f: number, q = 0.7) => {
    const b = ctx.createBiquadFilter();
    b.type = 'lowpass';
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const bp = (f: number, q = 1) => {
    const b = ctx.createBiquadFilter();
    b.type = 'bandpass';
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };

  // ---- drone bed through the whole intro
  {
    const g = env(0.11, 0, 4, K.end - 3, K.end);
    const f = lp(230, 3);
    for (const fr of [55, 55.4, 82.4]) osc('sawtooth', fr, 0, K.end).connect(f);
    const lfo = osc('sine', 0.08, 0, K.end);
    const lg = ctx.createGain();
    lg.gain.value = 80;
    lfo.connect(lg).connect(f.frequency);
    send(f.connect(g), 0.3);
  }
  // ---- wind outdoors
  for (const [a, b] of [
    [0, K.mine],
    [K.hero, K.end],
  ]) {
    const f = bp(500, 0.6);
    const lfo = osc('sine', 0.06, a, b);
    const lg = ctx.createGain();
    lg.gain.value = 300;
    lfo.connect(lg).connect(f.frequency);
    send(noise(a, b).connect(f).connect(env(0.09, a, a + 2, b - 1.5, b)), 0.2);
  }

  // ---- chord pads (two detuned voices per note)
  const pad = (notes: number[], a: number, b: number, peak = 0.035, bright = 900) => {
    const f = lp(bright, 0.8);
    const g = env(peak, a, a + Math.min(2.5, (b - a) / 3), b - Math.min(2.5, (b - a) / 3), b);
    for (const n of notes) {
      osc('sawtooth', n, a, b).connect(f);
      osc('triangle', n * 1.004, a, b).connect(f);
    }
    send(f.connect(g), 0.6);
  };
  const D3 = 146.83;
  const F3 = 174.61;
  const A3 = 220;
  const Bb2 = 116.54;
  const D4 = 293.66;
  const G2 = 98;
  const C4 = 261.63;
  pad([D3, F3, A3], 0.5, K.sun + 4.5, 0.03, 1200);
  pad([Bb2, D3, F3], K.sun + 2.5, K.impact + 0.2, 0.035, 900);
  pad([G2, D3, Bb2 * 2], K.impact + 1.2, K.village + 1.5, 0.03, 600);
  pad([F3 / 2, A3, C4], K.village, K.village + 5.5, 0.03, 1000);
  pad([D3 / 2, D3, F3, A3], K.village + 4.5, K.mine + 0.8, 0.03, 900);
  // the mine: a cold, wavering cluster
  {
    const f = lp(700, 1.5);
    const g = env(0.035, K.mine, K.mine + 2.5, K.hero - 1.2, K.hero + 0.3);
    for (const n of [D3, 155.56, A3 * 0.75]) {
      const o = osc('sawtooth', n, K.mine, K.hero + 0.4);
      const tr = osc('sine', 4.5 + rnd() * 2, K.mine, K.hero + 0.4);
      const tg = ctx.createGain();
      tg.gain.value = n * 0.006;
      tr.connect(tg).connect(o.frequency);
      o.connect(f);
    }
    send(f.connect(g), 0.8);
  }
  pad([D3, F3, A3], K.hero, K.ignite + 0.5, 0.028, 700);
  pad([Bb2, D3, F3, D4], K.ignite - 0.3, K.title + 0.5, 0.04, 1400);
  pad([D3 / 2, D3, A3, D4], K.title - 0.5, K.end, 0.045, 1600);

  // ---- bells
  const bell = (f: number, at: number, peak: number, decay: number) => {
    for (const [ratio, amp] of [
      [1, 1],
      [2.76, 0.45],
      [5.4, 0.2],
      [8.93, 0.08],
    ]) {
      const o = osc('sine', f * ratio, at, at + decay + 0.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, T(at));
      g.gain.linearRampToValueAtTime(peak * amp, T(at) + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, T(at) + decay / (ratio * 0.5 + 0.5));
      send(o.connect(g), 0.7);
    }
  };
  const boom = (at: number, peak: number, dur: number, f0 = 90) => {
    const o = osc('sine', f0, at, at + dur);
    o.frequency.exponentialRampToValueAtTime(24, T(at + dur));
    send(o.connect(env(peak, at, at + 0.02, at + 0.05, at + dur)), 0.4);
    const n = noise(at, at + dur * 0.8, false);
    const f = lp(3000, 0.5);
    f.frequency.setValueAtTime(3000, T(at));
    f.frequency.exponentialRampToValueAtTime(120, T(at + dur * 0.8));
    send(n.connect(f).connect(env(peak * 0.7, at, at + 0.01, at + 0.05, at + dur * 0.8)), 0.6);
  };

  bell(587.33, 1.2, 0.05, 5);
  // the sun falters: three heavy swells
  for (let i = 0; i < 3; i++) {
    const at = K.falter + i * 0.85;
    send(osc('sine', 52, at, at + 0.9).connect(env(0.22, at, at + 0.25, at + 0.4, at + 0.9)), 0.3);
  }
  // the fall: rising whoosh and a descending howl
  {
    const n = noise(K.fall, K.impact);
    const f = bp(300, 1.2);
    f.frequency.setValueAtTime(300, T(K.fall));
    f.frequency.exponentialRampToValueAtTime(2600, T(K.impact));
    send(n.connect(f).connect(env(0.3, K.fall, K.impact - 0.05, K.impact - 0.04, K.impact)), 0.4);
    const o = osc('sawtooth', 420, K.fall, K.impact);
    o.frequency.exponentialRampToValueAtTime(70, T(K.impact));
    send(o.connect(lp(1200)).connect(env(0.07, K.fall, K.impact - 0.3, K.impact - 0.05, K.impact)), 0.4);
  }
  boom(K.impact, 0.9, 4);
  boom(K.impact + 0.35, 0.35, 3, 60);
  // fire crackle bed in the village
  for (const [a, b] of [
    [K.village, K.mine],
    [K.hero, K.end - 1],
  ]) {
    send(noise(a, b).connect(lp(700)).connect(env(0.05, a, a + 1.5, b - 1, b)), 0.1);
    for (let t = a + 0.2; t < b - 0.5; t += 0.05 + rnd() * 0.25) {
      const n = noise(t, t + 0.03, false);
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 1800 + rnd() * 2500;
      send(n.connect(f).connect(env(0.05 + rnd() * 0.08, t, t + 0.002, t + 0.004, t + 0.02 + rnd() * 0.02)), 0.15);
    }
  }
  // the mine: drops, heartbeat, snarls
  for (let t = K.mine + 0.8; t < K.hero - 0.5; t += 1.2 + rnd() * 1.8) {
    const f = 1600 + rnd() * 1100;
    const o = osc('sine', f, t, t + 0.25);
    o.frequency.exponentialRampToValueAtTime(f * 0.6, T(t + 0.12));
    send(o.connect(env(0.04, t, t + 0.004, t + 0.01, t + 0.16)), 0.9);
  }
  for (let t = K.mine + 2; t < K.hero - 0.4; t += 1.05) {
    send(osc('sine', 58, t, t + 0.2).connect(env(0.22, t, t + 0.01, t + 0.03, t + 0.15)), 0.1);
    send(osc('sine', 52, t + 0.22, t + 0.42).connect(env(0.16, t + 0.22, t + 0.23, t + 0.25, t + 0.37)), 0.1);
  }
  for (const at of [K.mine + 3.2, K.mine + 5.6, K.mine + 7.4, K.mine + 8.6]) {
    const o = osc('sawtooth', 120 + rnd() * 40, at, at + 0.7);
    o.frequency.linearRampToValueAtTime(80, T(at + 0.6));
    const f = bp(420, 3);
    send(o.connect(f).connect(env(0.12, at, at + 0.08, at + 0.35, at + 0.65)), 0.6);
    send(noise(at, at + 0.6).connect(bp(900, 1)).connect(env(0.06, at, at + 0.05, at + 0.3, at + 0.6)), 0.5);
  }
  // sparks flying into the lantern: rising shimmer
  for (let i = 0; i < 14; i++) {
    const at = K.sparks + i * ((K.ignite - K.sparks) / 14);
    const f = 880 * Math.pow(2, i / 12);
    send(osc('sine', f, at, at + 0.4).connect(env(0.025, at, at + 0.01, at + 0.05, at + 0.35)), 0.8);
  }
  // ignition
  {
    const n = noise(K.ignite - 0.4, K.ignite + 1.2);
    const f = lp(400, 0.8);
    f.frequency.setValueAtTime(400, T(K.ignite - 0.4));
    f.frequency.exponentialRampToValueAtTime(4000, T(K.ignite + 0.1));
    f.frequency.exponentialRampToValueAtTime(300, T(K.ignite + 1.2));
    send(n.connect(f).connect(env(0.25, K.ignite - 0.4, K.ignite + 0.05, K.ignite + 0.2, K.ignite + 1.2)), 0.5);
    boom(K.ignite, 0.35, 2, 70);
    bell(587.33, K.ignite + 0.05, 0.07, 6);
    bell(880, K.ignite + 0.12, 0.05, 6);
  }
  // footsteps towards the lift
  for (let t = K.walk; t < K.title + 1; t += 0.5) send(noise(t, t + 0.08, false).connect(lp(500)).connect(env(0.12, t, t + 0.004, t + 0.01, t + 0.07)), 0.2);
  // title
  boom(K.title, 0.6, 5, 55);
  bell(293.66, K.title + 0.05, 0.09, 9);
  bell(440, K.title + 1.4, 0.05, 8);
  bell(587.33, K.hinab, 0.06, 7);

  return {
    stop: () => {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0.0001, now + 0.6);
      for (const n of nodes) {
        try {
          n.stop(now + 0.7);
        } catch {
          /* already stopped */
        }
      }
    },
  };
}

/** Render the soundtrack offline and return it as a 16-bit stereo WAV. */
export async function renderIntroWav(duration: number, sampleRate = 44100): Promise<ArrayBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.ratio.value = 4;
  comp.connect(ctx.destination);
  scheduleIntroAudio(ctx, comp, 0);
  const buf = await ctx.startRendering();
  const n = buf.length;
  const out = new ArrayBuffer(44 + n * 4);
  const v = new DataView(out);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + n * 4, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, n * 4, true);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  for (let i = 0; i < n; i++) {
    v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true);
    v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true);
  }
  return out;
}
