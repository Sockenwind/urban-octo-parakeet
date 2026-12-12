/** Building blocks for the sound recipes: noise, envelopes, oscillators, filters, bells. */

export function noiseBuffer(ctx: BaseAudioContext, dur: number, rnd: () => number): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = rnd() * 2 - 1;
  return b;
}

export function noise(ctx: OfflineAudioContext, dur: number, rnd: () => number, start = 0): AudioBufferSourceNode {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(ctx, dur, rnd);
  s.start(start);
  return s;
}

/** Gain envelope: attack, then exponential decay to silence. */
export function env(ctx: OfflineAudioContext, peak: number, attack: number, decay: number, start = 0): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(peak, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
  return g;
}

export function osc(ctx: OfflineAudioContext, type: OscillatorType, f0: number, f1: number, dur: number, start = 0): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, start);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), start + dur);
  o.start(start);
  o.stop(start + dur + 0.05);
  return o;
}

export function filter(ctx: OfflineAudioContext, type: BiquadFilterType, f0: number, q = 1, f1?: number, dur = 0, start = 0): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, start);
  if (f1 !== undefined) f.frequency.exponentialRampToValueAtTime(f1, start + dur);
  return f;
}

export const chain = (...nodes: AudioNode[]) => {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
  return nodes[nodes.length - 1];
};

/** Inharmonic bell. */
export function bell(ctx: OfflineAudioContext, out: AudioNode, f: number, peak: number, decay: number, start = 0): void {
  for (const [ratio, amp] of [
    [1, 1],
    [2.76, 0.5],
    [5.4, 0.25],
    [8.93, 0.12],
  ]) {
    chain(osc(ctx, 'sine', f * ratio, f * ratio, decay + 0.1, start), env(ctx, peak * amp, 0.004, decay / (ratio * 0.6 + 0.4), start), out);
  }
}
