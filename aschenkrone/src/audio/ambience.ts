import { seededRandom } from '../art/noise';
import { noiseBuffer } from './reverb';

export type AmbiencePlace = 'hub' | 'mine';

/** The great fire of Letzte Flamme as a loop: a low roar with crackles and the odd snap (generated, 6 s). */
function crackleBuffer(ctx: BaseAudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 6);
  const b = ctx.createBuffer(1, len, sr);
  const d = b.getChannelData(0);
  const rnd = seededRandom(17);
  let low = 0;
  for (let i = 0; i < len; i++) {
    low = low * 0.985 + (rnd() * 2 - 1) * 0.015;
    d[i] = low * 5;
  }
  // crackles: short bursts of high-passed noise, ~14 per second, some louder snaps
  let t = 0;
  while (t < len) {
    t += Math.floor((sr / 14) * (0.2 + rnd() * 1.6));
    const snap = rnd() < 0.06;
    const amp = snap ? 0.7 + rnd() * 0.3 : 0.12 + rnd() * 0.35;
    const n = Math.floor(sr * (snap ? 0.025 : 0.004 + rnd() * 0.01));
    let prev = 0;
    for (let k = 0; k < n && t + k < len; k++) {
      const w = rnd() * 2 - 1;
      // differentiated noise = crude high-pass
      d[t + k] += (w - prev) * amp * Math.pow(1 - k / n, 2);
      prev = w;
    }
  }
  // seamless loop: fade the ends into each other
  const x = Math.floor(sr * 0.05);
  for (let i = 0; i < x; i++) {
    const k = i / x;
    d[i] = d[i] * k + d[len - x + i] * (1 - k);
  }
  return b;
}

/**
 * Background sound per place. The mine: a drone in D, cave wind and water drops in the distance.
 * Letzte Flamme: open wind and the great fire, louder the closer the hero stands. Travel crossfades.
 */
export class Ambience {
  private readonly mine: GainNode;
  private readonly hub: GainNode;
  private readonly fire: GainNode;
  private place: AmbiencePlace = 'mine';
  private fireNear = -1;
  private dropTimer = 2;
  private heartbeat = 0;

  constructor(
    private readonly ctx: BaseAudioContext,
    out: AudioNode,
    private readonly send: AudioNode,
    private readonly play: (name: string, o: { gain?: number; wet?: number }) => void,
  ) {
    this.mine = ctx.createGain();
    this.mine.connect(out);
    this.hub = ctx.createGain();
    this.hub.gain.value = 0;
    this.hub.connect(out);
    this.fire = ctx.createGain();
    this.fire.gain.value = 0.1;
    this.buildMine();
    this.buildHub();
  }

  private loop(buf: AudioBuffer): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.start();
    return s;
  }

  private lfo(freq: number, depth: number, target: AudioParam): void {
    const o = this.ctx.createOscillator();
    o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = depth;
    o.connect(g).connect(target);
    o.start();
  }

  private filter(type: BiquadFilterType, f: number, q: number): BiquadFilterNode {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  }

  private gain(v: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }

  private buildMine(): void {
    const ctx = this.ctx;
    // drone: A1 and D2 (twice, slightly detuned) through a slowly moving low-pass – in tune with the music
    const lp = this.filter('lowpass', 210, 3);
    this.lfo(0.07, 70, lp.frequency);
    for (const f of [55, 73.42, 73.8]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(lp);
      o.start();
    }
    lp.connect(this.gain(0.09)).connect(this.mine);
    // cave wind: dark noise through a wandering band-pass
    const bp = this.filter('bandpass', 500, 0.7);
    this.lfo(0.05, 260, bp.frequency);
    this.loop(noiseBuffer(ctx, 4, 3, 0.97, 6)).connect(bp).connect(this.gain(0.22)).connect(this.mine);
  }

  private buildHub(): void {
    const ctx = this.ctx;
    // open air: a lighter, slower wind over the palisade
    const bp = this.filter('bandpass', 900, 0.5);
    this.lfo(0.03, 420, bp.frequency);
    this.loop(noiseBuffer(ctx, 5, 9, 0.9, 3)).connect(bp).connect(this.gain(0.16)).connect(this.hub);
    // the great fire
    const fire = this.loop(crackleBuffer(ctx));
    fire.connect(this.filter('lowpass', 6000, 0.5)).connect(this.fire).connect(this.hub);
    this.fire.connect(this.gain(0.15)).connect(this.send);
  }

  setPlace(p: AmbiencePlace): void {
    if (p === this.place) return;
    this.place = p;
    const now = this.ctx.currentTime;
    this.mine.gain.setTargetAtTime(p === 'mine' ? 1 : 0, now, 0.7);
    this.hub.gain.setTargetAtTime(p === 'hub' ? 1 : 0, now, 0.7);
  }

  /** 0..1: how close the hero stands to the great fire. */
  setFire(near: number): void {
    if (Math.abs(near - this.fireNear) < 0.02) return;
    this.fireNear = near;
    this.fire.gain.setTargetAtTime(0.05 + 0.35 * near * near, this.ctx.currentTime, 0.25);
  }

  /** Called every frame: water drops in the mine and the heartbeat in the dark. */
  tick(dt: number, dark: boolean): void {
    this.dropTimer -= dt;
    if (this.dropTimer <= 0) {
      this.dropTimer = 3 + Math.random() * 6;
      if (this.place === 'mine') this.drop();
    }
    if (dark) {
      this.heartbeat -= dt;
      if (this.heartbeat <= 0) {
        this.heartbeat = 1.05;
        this.play('heartbeat', { gain: 0.9, wet: 0 });
      }
    } else this.heartbeat = 0.3;
  }

  private drop(): void {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const f = 1700 + Math.random() * 900;
    o.frequency.setValueAtTime(f, now);
    o.frequency.exponentialRampToValueAtTime(f * 0.6, now + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    const p = ctx.createStereoPanner();
    p.pan.value = Math.random() * 1.6 - 0.8;
    o.connect(g).connect(p);
    p.connect(this.mine);
    p.connect(this.gain(0.8)).connect(this.send);
    o.start();
    o.stop(now + 0.2);
  }
}
