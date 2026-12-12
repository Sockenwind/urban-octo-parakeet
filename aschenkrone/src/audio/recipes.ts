/**
 * Sound recipes: each function builds a small WebAudio graph inside an OfflineAudioContext.
 * Rendered once at start-up (3 variants each) and then played from AudioBuffers.
 */

export type Recipe = (ctx: OfflineAudioContext, out: AudioNode, rnd: () => number) => void;

export interface SoundDef {
  dur: number;
  gain: number;
  recipe: Recipe;
  /** send to the reverb bus */
  wet?: number;
}

function noiseBuffer(ctx: BaseAudioContext, dur: number, rnd: () => number): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = rnd() * 2 - 1;
  return b;
}

function noise(ctx: OfflineAudioContext, dur: number, rnd: () => number, start = 0): AudioBufferSourceNode {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(ctx, dur, rnd);
  s.start(start);
  return s;
}

/** Gain envelope: attack, then exponential decay to silence. */
function env(ctx: OfflineAudioContext, peak: number, attack: number, decay: number, start = 0): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(peak, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
  return g;
}

function osc(ctx: OfflineAudioContext, type: OscillatorType, f0: number, f1: number, dur: number, start = 0): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, start);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), start + dur);
  o.start(start);
  o.stop(start + dur + 0.05);
  return o;
}

function filter(ctx: OfflineAudioContext, type: BiquadFilterType, f0: number, q = 1, f1?: number, dur = 0, start = 0): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, start);
  if (f1 !== undefined) f.frequency.exponentialRampToValueAtTime(f1, start + dur);
  return f;
}

const chain = (...nodes: AudioNode[]) => {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
  return nodes[nodes.length - 1];
};

/** Inharmonic bell. */
function bell(ctx: OfflineAudioContext, out: AudioNode, f: number, peak: number, decay: number, start = 0): void {
  for (const [ratio, amp] of [
    [1, 1],
    [2.76, 0.5],
    [5.4, 0.25],
    [8.93, 0.12],
  ]) {
    chain(osc(ctx, 'sine', f * ratio, f * ratio, decay + 0.1, start), env(ctx, peak * amp, 0.004, decay / (ratio * 0.6 + 0.4), start), out);
  }
}

export const SOUNDS: Record<string, SoundDef> = {
  swing: {
    dur: 0.25,
    gain: 0.5,
    recipe: (c, out, r) => chain(noise(c, 0.25, r), filter(c, 'bandpass', 2600 + r() * 600, 1.4, 500, 0.2), env(c, 0.9, 0.03, 0.18), out),
  },
  hitFlesh: {
    dur: 0.22,
    gain: 0.7,
    recipe: (c, out, r) => {
      chain(noise(c, 0.15, r), filter(c, 'lowpass', 1700 + r() * 600, 0.7), env(c, 0.9, 0.002, 0.09), out);
      chain(osc(c, 'sine', 110 + r() * 20, 45, 0.18), env(c, 1, 0.003, 0.16), out);
    },
  },
  hitBone: {
    dur: 0.3,
    gain: 0.45,
    recipe: (c, out, r) => {
      for (const f of [820, 1290, 2050]) chain(osc(c, 'triangle', f * (0.92 + r() * 0.16), f * 0.95, 0.25), env(c, 0.35, 0.001, 0.12 + r() * 0.08), out);
      chain(noise(c, 0.05, r), filter(c, 'highpass', 2000), env(c, 0.6, 0.001, 0.03), out);
    },
  },
  hitAsh: {
    dur: 0.3,
    gain: 0.55,
    recipe: (c, out, r) => {
      chain(noise(c, 0.3, r), filter(c, 'bandpass', 900 + r() * 400, 0.8), env(c, 1, 0.002, 0.16), out);
      for (let i = 0; i < 5; i++) chain(noise(c, 0.02, r, i * 0.035 + r() * 0.02), filter(c, 'highpass', 3000), env(c, 0.4, 0.001, 0.015, i * 0.035), out);
    },
  },
  enemyDeath: {
    dur: 0.6,
    gain: 0.5,
    recipe: (c, out, r) => {
      chain(noise(c, 0.6, r), filter(c, 'lowpass', 1200, 0.7, 200, 0.5), env(c, 0.8, 0.01, 0.45), out);
      chain(osc(c, 'sine', 90, 40, 0.3), env(c, 0.6, 0.005, 0.25), out);
    },
  },
  whirl: {
    dur: 0.7,
    gain: 0.6,
    wet: 0.2,
    recipe: (c, out, r) => {
      const f = filter(c, 'bandpass', 300, 1.2);
      f.frequency.exponentialRampToValueAtTime(1800, 0.3);
      f.frequency.exponentialRampToValueAtTime(400, 0.65);
      chain(noise(c, 0.7, r), f, env(c, 1, 0.08, 0.55), out);
      for (let i = 0; i < 12; i++) chain(noise(c, 0.02, r, 0.05 + r() * 0.5), filter(c, 'highpass', 2500), env(c, 0.35, 0.001, 0.02, 0.05 + i * 0.045), out);
    },
  },
  nova: {
    dur: 1.6,
    gain: 0.5,
    wet: 0.5,
    recipe: (c, out, r) => {
      chain(osc(c, 'sine', 140, 28, 1.2), env(c, 1, 0.01, 1.2), out);
      chain(noise(c, 1.4, r), filter(c, 'lowpass', 5000, 0.5, 180, 1.2), env(c, 1, 0.005, 1.3), out);
      chain(osc(c, 'sawtooth', 70, 35, 1), filter(c, 'lowpass', 300), env(c, 0.4, 0.02, 0.9), out);
    },
  },
  shout: {
    dur: 0.8,
    gain: 0.55,
    wet: 0.3,
    recipe: (c, out, r) => {
      const o = osc(c, 'sawtooth', 115 + r() * 15, 85, 0.7);
      const lfo = c.createOscillator();
      lfo.frequency.value = 28;
      const lg = c.createGain();
      lg.gain.value = 9;
      lfo.connect(lg).connect(o.frequency);
      lfo.start();
      lfo.stop(0.75);
      chain(o, filter(c, 'lowpass', 900, 2), env(c, 0.8, 0.05, 0.6), out);
      chain(noise(c, 0.7, r), filter(c, 'bandpass', 500, 0.8), env(c, 0.4, 0.05, 0.55), out);
    },
  },
  charge: {
    dur: 0.45,
    gain: 0.5,
    recipe: (c, out, r) => chain(noise(c, 0.45, r), filter(c, 'lowpass', 400, 1, 3000, 0.35), env(c, 1, 0.05, 0.38), out),
  },
  impact: {
    dur: 0.5,
    gain: 0.75,
    recipe: (c, out, r) => {
      chain(osc(c, 'sine', 90, 35, 0.4), env(c, 1, 0.002, 0.38), out);
      chain(noise(c, 0.3, r), filter(c, 'lowpass', 900), env(c, 0.8, 0.002, 0.2), out);
    },
  },
  roll: {
    dur: 0.35,
    gain: 0.35,
    recipe: (c, out, r) => chain(noise(c, 0.35, r), filter(c, 'bandpass', 600, 0.9, 1400, 0.3), env(c, 0.9, 0.06, 0.25), out),
  },
  step: {
    dur: 0.1,
    gain: 0.16,
    recipe: (c, out, r) => chain(noise(c, 0.1, r), filter(c, 'lowpass', 500 + r() * 300, 1), env(c, 1, 0.003, 0.06), out),
  },
  spark: {
    dur: 0.12,
    gain: 0.12,
    recipe: (c, out, r) => chain(osc(c, 'sine', 900 + r() * 200, 1500, 0.08), env(c, 0.8, 0.003, 0.08), out),
  },
  potion: {
    dur: 0.6,
    gain: 0.4,
    recipe: (c, out, r) => {
      for (let i = 0; i < 4; i++) {
        const t = i * 0.11;
        chain(osc(c, 'sine', 300 + r() * 120, 600 + r() * 200, 0.08, t), env(c, 0.6, 0.005, 0.07, t), out);
      }
      chain(osc(c, 'sine', 180, 120, 0.2, 0.45), env(c, 0.5, 0.01, 0.12, 0.45), out);
    },
  },
  pickup: {
    dur: 0.2,
    gain: 0.35,
    recipe: (c, out, r) => {
      chain(noise(c, 0.1, r), filter(c, 'bandpass', 2400, 3), env(c, 0.6, 0.002, 0.06), out);
      chain(osc(c, 'triangle', 1600, 1600, 0.15), env(c, 0.3, 0.002, 0.12), out);
    },
  },
  lootCommon: {
    dur: 0.15,
    gain: 0.4,
    recipe: (c, out, r) => chain(noise(c, 0.15, r), filter(c, 'bandpass', 380, 2), env(c, 1, 0.002, 0.1), out),
  },
  lootMagic: {
    dur: 0.6,
    gain: 0.35,
    wet: 0.3,
    recipe: (c, out) => bell(c, out, 1318, 0.6, 0.5),
  },
  lootRare: {
    dur: 1.0,
    gain: 0.4,
    wet: 0.35,
    recipe: (c, out) => {
      bell(c, out, 880, 0.55, 0.6);
      bell(c, out, 1318, 0.55, 0.7, 0.14);
    },
  },
  lootUnique: {
    dur: 2.6,
    gain: 0.5,
    wet: 0.6,
    recipe: (c, out) => {
      for (const [f, d] of [
        [220, 0],
        [261.6, 0.06],
        [329.6, 0.12],
        [440, 0.18],
      ]) {
        chain(osc(c, 'triangle', f, f, 2.2, d), filter(c, 'lowpass', 1800), env(c, 0.35, 0.25, 1.9, d), out);
      }
      bell(c, out, 659, 0.6, 1.8, 0.05);
    },
  },
  levelUp: {
    dur: 1.8,
    gain: 0.45,
    wet: 0.45,
    recipe: (c, out) => {
      [523, 659, 784, 1046].forEach((f, i) => chain(osc(c, 'triangle', f, f, 0.6, i * 0.1), env(c, 0.5, 0.01, 0.55, i * 0.1), out));
      bell(c, out, 1046, 0.5, 1.4, 0.4);
    },
  },
  /** an achievement: three bells rising in D (A4 – D5 – A5), like the music's bells */
  achievement: {
    dur: 2.4,
    gain: 0.4,
    wet: 0.5,
    recipe: (c, out) => {
      bell(c, out, 440, 0.45, 1.2, 0);
      bell(c, out, 587.3, 0.45, 1.3, 0.16);
      bell(c, out, 880, 0.5, 1.8, 0.32);
    },
  },
  brazier: {
    dur: 1.2,
    gain: 0.2,
    wet: 0.2,
    recipe: (c, out, r) => {
      chain(noise(c, 1.2, r), filter(c, 'lowpass', 200, 0.8, 2500, 0.3), env(c, 1, 0.12, 1.0), out);
      for (let i = 0; i < 16; i++) chain(noise(c, 0.02, r, 0.2 + r() * 0.9), filter(c, 'highpass', 2000), env(c, 0.3, 0.001, 0.015, 0.2 + i * 0.06), out);
    },
  },
  heartbeat: {
    dur: 0.6,
    gain: 0.6,
    recipe: (c, out) => {
      chain(osc(c, 'sine', 60, 42, 0.15), env(c, 1, 0.01, 0.13), out);
      chain(osc(c, 'sine', 55, 40, 0.15, 0.22), env(c, 0.7, 0.01, 0.13, 0.22), out);
    },
  },
  hurt: {
    dur: 0.3,
    gain: 0.5,
    recipe: (c, out, r) => {
      chain(osc(c, 'sawtooth', 160 + r() * 30, 90, 0.22), filter(c, 'lowpass', 600, 2), env(c, 0.7, 0.01, 0.2), out);
      chain(noise(c, 0.1, r), filter(c, 'lowpass', 1200), env(c, 0.6, 0.002, 0.08), out);
    },
  },
  projectile: {
    dur: 0.4,
    gain: 0.35,
    recipe: (c, out, r) => chain(noise(c, 0.4, r), filter(c, 'bandpass', 700, 1.5, 1600, 0.3), env(c, 0.9, 0.03, 0.32), out),
  },
  splat: {
    dur: 0.3,
    gain: 0.4,
    recipe: (c, out, r) => {
      chain(noise(c, 0.3, r), filter(c, 'lowpass', 1400, 0.8, 300, 0.25), env(c, 1, 0.002, 0.2), out);
    },
  },
  stomp: {
    dur: 1.2,
    gain: 0.5,
    wet: 0.4,
    recipe: (c, out, r) => {
      chain(osc(c, 'sine', 70, 25, 0.8), env(c, 1, 0.003, 0.8), out);
      chain(noise(c, 1.1, r), filter(c, 'lowpass', 600, 0.7, 90, 1.0), env(c, 0.9, 0.005, 1.0), out);
    },
  },
  roar: {
    dur: 1.6,
    gain: 0.75,
    wet: 0.5,
    recipe: (c, out, r) => {
      const o = osc(c, 'sawtooth', 70, 48, 1.4);
      const lfo = c.createOscillator();
      lfo.frequency.value = 17;
      const lg = c.createGain();
      lg.gain.value = 6;
      lfo.connect(lg).connect(o.frequency);
      lfo.start();
      lfo.stop(1.5);
      chain(o, filter(c, 'lowpass', 500, 3), env(c, 0.9, 0.2, 1.2), out);
      chain(noise(c, 1.4, r), filter(c, 'bandpass', 300, 0.8), env(c, 0.5, 0.2, 1.1), out);
    },
  },
  shadow: {
    dur: 1.0,
    gain: 0.3,
    wet: 0.6,
    recipe: (c, out) => {
      for (const f of [196, 207.6, 233]) chain(osc(c, 'sine', f, f * 0.8, 0.9), filter(c, 'lowpass', 800), env(c, 0.4, 0.3, 0.6), out);
    },
  },
  lift: {
    dur: 2.2,
    gain: 0.5,
    wet: 0.4,
    recipe: (c, out, r) => {
      const o = osc(c, 'sawtooth', 180, 140, 1.8);
      const lfo = c.createOscillator();
      lfo.frequency.value = 7;
      const lg = c.createGain();
      lg.gain.value = 25;
      lfo.connect(lg).connect(o.frequency);
      lfo.start();
      lfo.stop(2);
      chain(o, filter(c, 'bandpass', 900, 4), env(c, 0.4, 0.2, 1.6), out);
      for (let i = 0; i < 6; i++) bell(c, out, 2400 + r() * 600, 0.08, 0.15, 0.3 + i * 0.25);
    },
  },
  /** The bell bearer slams his bell down: a deep, dull church bell and a thump */
  peal: {
    dur: 3.2,
    gain: 0.55,
    wet: 0.6,
    recipe: (c, out, r) => {
      bell(c, out, 98 + r() * 8, 0.8, 2.8);
      bell(c, out, 196 + r() * 12, 0.25, 1.4);
      chain(osc(c, 'sine', 60, 30, 0.5), env(c, 0.8, 0.003, 0.5), out);
    },
  },
  /** The wax saint: a choir of hollow voices on an open "ah", swelling and fading */
  choir: {
    dur: 3.4,
    gain: 0.5,
    wet: 0.8,
    recipe: (c, out, r) => {
      const root = 110 * (r() < 0.5 ? 1 : 1.122);
      for (const [ratio, amp] of [
        [1, 0.6],
        [1.5, 0.45],
        [2, 0.5],
        [2.4, 0.35],
        [3, 0.25],
      ]) {
        const g = env(c, amp, 0.7 + r() * 0.3, 2.3);
        for (const det of [-0.006, 0.006]) {
          const o = osc(c, 'sawtooth', root * ratio * (1 + det), root * ratio * (1 + det) * 0.985, 3.1);
          const vib = c.createOscillator();
          vib.frequency.value = 4.6 + r();
          const vg = c.createGain();
          vg.gain.value = root * ratio * 0.006;
          vib.connect(vg).connect(o.frequency);
          vib.start();
          vib.stop(3.2);
          // formants of an open "ah"
          for (const [f, q, a] of [
            [720, 7, 1],
            [1150, 9, 0.6],
            [2600, 10, 0.18],
          ]) {
            const fg = c.createGain();
            fg.gain.value = a;
            o.connect(filter(c, 'bandpass', f, q)).connect(fg).connect(g);
          }
        }
        g.connect(out);
      }
    },
  },
  /** A gout of hot wax hits the floor: a heavy, wet slap and a hiss */
  wax: {
    dur: 0.9,
    gain: 0.5,
    wet: 0.3,
    recipe: (c, out, r) => {
      chain(noise(c, 0.5, r), filter(c, 'lowpass', 900 + r() * 200, 2, 220, 0.4), env(c, 0.9, 0.01, 0.4), out);
      chain(osc(c, 'sine', 140, 55, 0.35), env(c, 0.7, 0.005, 0.3), out);
      chain(noise(c, 0.8, r, 0.08), filter(c, 'highpass', 4200, 0.6), env(c, 0.18, 0.1, 0.6, 0.08), out);
    },
  },
  /** A shard of light breaks or glances off stone */
  glass: {
    dur: 0.6,
    gain: 0.35,
    wet: 0.3,
    recipe: (c, out, r) => {
      for (let i = 0; i < 4; i++) bell(c, out, 2600 + r() * 2200, 0.18, 0.2, i * 0.03 + r() * 0.03);
      chain(noise(c, 0.2, r), filter(c, 'highpass', 3500, 0.7), env(c, 0.6, 0.001, 0.15), out);
    },
  },
  /** A blow caught on the shield: a dull knock on wood with a short ring of its iron rim */
  block: {
    dur: 0.5,
    gain: 0.55,
    wet: 0.15,
    recipe: (c, out, r) => {
      chain(noise(c, 0.12, r), filter(c, 'lowpass', 900, 1.2), env(c, 1, 0.001, 0.07), out);
      bell(c, out, 640 + r() * 80, 0.22, 0.25);
      bell(c, out, 1530 + r() * 120, 0.08, 0.12);
    },
  },
  /** Brann's hammer on the anvil: a bright, inharmonic ring with a hard click */
  anvil: {
    dur: 0.9,
    gain: 0.55,
    wet: 0.25,
    recipe: (ctx, out, rnd) => {
      bell(ctx, out, 1180 + rnd() * 60, 0.45, 0.7);
      bell(ctx, out, 2310 + rnd() * 90, 0.18, 0.35);
      chain(noise(ctx, 0.05, rnd), filter(ctx, 'highpass', 2600, 0.7), env(ctx, 0.7, 0.001, 0.045), out);
    },
  },
  chest: {
    dur: 0.6,
    gain: 0.5,
    recipe: (c, out, r) => {
      chain(osc(c, 'sawtooth', 220, 330, 0.35), filter(c, 'bandpass', 1200, 5), env(c, 0.4, 0.02, 0.3), out);
      chain(noise(c, 0.15, r, 0.35), filter(c, 'lowpass', 700), env(c, 0.8, 0.002, 0.12, 0.35), out);
    },
  },
  /** journal page: dry paper rustle, then a low, soft bell */
  page: {
    dur: 1.4,
    gain: 0.4,
    wet: 0.35,
    recipe: (c, out, r) => {
      for (let i = 0; i < 4; i++) {
        const t = i * 0.07 + r() * 0.03;
        chain(noise(c, 0.09, r, t), filter(c, 'highpass', 2600 + r() * 1500), env(c, 0.5 - i * 0.08, 0.004, 0.06, t), out);
      }
      bell(c, out, 392, 0.35, 1.0, 0.3);
      bell(c, out, 587, 0.18, 0.8, 0.34);
    },
  },
  fail: {
    dur: 0.2,
    gain: 0.25,
    recipe: (c, out) => chain(osc(c, 'square', 110, 100, 0.15), filter(c, 'lowpass', 500), env(c, 0.5, 0.005, 0.14), out),
  },
};
