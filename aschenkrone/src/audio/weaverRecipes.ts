import type { SoundDef } from './recipes';
import { bell, chain, env, filter, noise, osc } from './synth';

/**
 * The Lichtweberin's sounds: glassy, bright and sung, never metal on metal.
 * Her basic needle is the most frequent sound of her kit, so it stays short and quiet.
 */
export const WEAVER_SOUNDS: Record<string, SoundDef> = {
  /** Lichtnadel leaves the focus: a quick rising pling with a breath of air */
  needle: {
    dur: 0.3,
    gain: 0.22,
    wet: 0.2,
    recipe: (c, out, r) => {
      const f = 1500 + r() * 200;
      chain(osc(c, 'sine', f, f * 1.5, 0.12), env(c, 0.6, 0.003, 0.14), out);
      chain(osc(c, 'triangle', f * 2.01, f * 2.6, 0.08), env(c, 0.18, 0.002, 0.08), out);
      chain(noise(c, 0.1, r), filter(c, 'bandpass', 5200, 2), env(c, 0.25, 0.002, 0.06), out);
    },
  },
  /** one breath of the sun beam's hum (repeated while it burns) */
  beam: {
    dur: 0.6,
    gain: 0.18,
    wet: 0.25,
    recipe: (c, out, r) => {
      const f = 220 + r() * 6;
      for (const [k, a] of [[1, 0.5], [1.006, 0.5], [2, 0.25], [3.01, 0.12]] as const) {
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, 0);
        g.gain.linearRampToValueAtTime(a, 0.12);
        g.gain.setValueAtTime(a, 0.38);
        g.gain.linearRampToValueAtTime(0.0001, 0.58);
        chain(osc(c, 'sawtooth', f * k, f * k, 0.6), filter(c, 'bandpass', 900, 1.5), g, out);
      }
      const n = c.createGain();
      n.gain.setValueAtTime(0.0001, 0);
      n.gain.linearRampToValueAtTime(0.25, 0.12);
      n.gain.setValueAtTime(0.25, 0.38);
      n.gain.linearRampToValueAtTime(0.0001, 0.58);
      chain(noise(c, 0.6, r), filter(c, 'bandpass', 3800, 3), n, out);
    },
  },
  /** Lichtsprung: air rushing upwards */
  leap: {
    dur: 0.5,
    gain: 0.4,
    wet: 0.2,
    recipe: (c, out, r) => {
      chain(noise(c, 0.4, r), filter(c, 'bandpass', 600, 1.4, 4200, 0.3), env(c, 0.8, 0.04, 0.3), out);
      chain(osc(c, 'sine', 600, 1400, 0.25), env(c, 0.2, 0.02, 0.22), out);
    },
  },
  /** the flash where she lands: a bright chord of small bells */
  flash: {
    dur: 1.2,
    gain: 0.4,
    wet: 0.4,
    recipe: (c, out, r) => {
      for (const [i, f] of [1046, 1318, 1568, 2093].entries()) bell(c, out, f * (1 + (r() - 0.5) * 0.01), 0.25, 0.8, i * 0.015);
      chain(noise(c, 0.3, r), filter(c, 'highpass', 5000, 0.7), env(c, 0.35, 0.002, 0.25), out);
    },
  },
  /** Prismenkranz: three glass bells rising one after the other */
  prisms: {
    dur: 1.3,
    gain: 0.4,
    wet: 0.45,
    recipe: (c, out, r) => {
      for (const [i, f] of [1318, 1760, 2349].entries()) bell(c, out, f + r() * 10, 0.3, 0.7, i * 0.11);
    },
  },
  /** Mittagsglut: a sung chord swells and fades, with a bell on top */
  noon: {
    dur: 2.6,
    gain: 0.45,
    wet: 0.6,
    recipe: (c, out, r) => {
      for (const [f, a] of [[262, 0.4], [392, 0.32], [523, 0.28], [659, 0.18], [784, 0.12]] as const) {
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, 0);
        g.gain.linearRampToValueAtTime(a, 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, 2.5);
        const vib = osc(c, 'sine', 5 + r(), 5 + r(), 2.5);
        const depth = c.createGain();
        depth.gain.value = f * 0.006;
        vib.connect(depth);
        const o = osc(c, 'triangle', f, f, 2.5);
        depth.connect(o.frequency);
        chain(o, filter(c, 'lowpass', 2400, 0.7), g, out);
      }
      bell(c, out, 1046, 0.35, 1.8, 0.05);
    },
  },
};
