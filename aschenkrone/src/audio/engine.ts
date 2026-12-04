import { seededRandom } from '../art/noise';
import { SOUNDS } from './recipes';

export interface Volumes {
  master: number;
  sfx: number;
  ambience: number;
}

const KEY = 'aschenkrone.volumes.v1';
const VARIANTS = 3;
const MAX_VOICES = 24;

function loadVolumes(): Volumes {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (v && typeof v.master === 'number') return v;
  } catch {
    /* ignore */
  }
  return { master: 0.8, sfx: 0.9, ambience: 0.7 };
}

/** WebAudio mixer: master → compressor; buses for effects, ambience and a reverb send. */
export class AudioEngine {
  ctx: AudioContext | null = null;
  ready = false;
  volumes: Volumes = loadVolumes();
  private buffers = new Map<string, AudioBuffer[]>();
  private master!: GainNode;
  private sfx!: GainNode;
  private amb!: GainNode;
  private reverbIn!: GainNode;
  private voices = 0;
  private dropTimer = 0;
  private heartbeat = 0;

  async start(): Promise<void> {
    if (this.ctx) return;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    this.master = ctx.createGain();
    this.sfx = ctx.createGain();
    this.amb = ctx.createGain();
    this.reverbIn = ctx.createGain();
    const conv = ctx.createConvolver();
    conv.buffer = this.impulse(ctx, 2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    this.reverbIn.connect(conv).connect(wet).connect(this.master);
    this.sfx.connect(this.master);
    this.amb.connect(this.master);
    this.master.connect(comp).connect(ctx.destination);
    this.applyVolumes();
    await this.renderAll();
    this.startAmbience();
    this.ready = true;
  }

  private impulse(ctx: BaseAudioContext, dur: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * dur);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    const rnd = seededRandom(5);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    return b;
  }

  private async renderAll(): Promise<void> {
    const jobs: Promise<void>[] = [];
    let seed = 1;
    for (const [name, def] of Object.entries(SOUNDS)) {
      const list: AudioBuffer[] = [];
      this.buffers.set(name, list);
      for (let v = 0; v < VARIANTS; v++) {
        const rnd = seededRandom(seed++ * 7919);
        const off = new OfflineAudioContext(1, Math.ceil(44100 * def.dur), 44100);
        const out = off.createGain();
        out.gain.value = def.gain;
        out.connect(off.destination);
        def.recipe(off, out, rnd);
        jobs.push(
          off.startRendering().then((buf) => {
            list.push(buf);
          }),
        );
      }
    }
    await Promise.all(jobs);
  }

  /** Peak amplitude per sound (used by the smoke test to verify that synthesis works). */
  peaks(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [name, list] of this.buffers) {
      let peak = 0;
      for (const b of list) {
        const d = b.getChannelData(0);
        for (let i = 0; i < d.length; i += 4) peak = Math.max(peak, Math.abs(d[i]));
      }
      out[name] = peak;
    }
    return out;
  }

  /** Bus for cutscene music (goes through the master volume). */
  musicOut(): AudioNode | null {
    return this.ctx ? this.master : null;
  }

  /** Turn the in-game ambience down while a cutscene plays. */
  duckAmbience(on: boolean): void {
    if (!this.ctx) return;
    this.amb.gain.setTargetAtTime(on ? 0 : this.volumes.ambience, this.ctx.currentTime, 0.4);
  }

  setVolumes(v: Partial<Volumes>): void {
    this.volumes = { ...this.volumes, ...v };
    try {
      localStorage.setItem(KEY, JSON.stringify(this.volumes));
    } catch {
      /* ignore */
    }
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.volumes.master, t, 0.05);
    this.sfx.gain.setTargetAtTime(this.volumes.sfx, t, 0.05);
    this.amb.gain.setTargetAtTime(this.volumes.ambience, t, 0.05);
    this.reverbIn.gain.setTargetAtTime(this.volumes.sfx, t, 0.05);
  }

  /** Play a pre-rendered sound with slight pitch variation (±8 %). */
  play(name: string, o: { gain?: number; pitch?: number; pan?: number; wet?: number } = {}): void {
    const ctx = this.ctx;
    if (!ctx || !this.ready || this.voices >= MAX_VOICES) return;
    const list = this.buffers.get(name);
    if (!list || !list.length) return;
    const src = ctx.createBufferSource();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    src.playbackRate.value = (o.pitch ?? 1) * (0.92 + Math.random() * 0.16);
    const g = ctx.createGain();
    g.gain.value = o.gain ?? 1;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, o.pan ?? 0));
    src.connect(g).connect(p).connect(this.sfx);
    const wet = o.wet ?? SOUNDS[name]?.wet ?? 0.08;
    if (wet > 0) {
      const w = ctx.createGain();
      w.gain.value = wet * (o.gain ?? 1);
      p.connect(w).connect(this.reverbIn);
    }
    this.voices++;
    src.onended = () => {
      this.voices--;
      src.disconnect();
    };
    src.start();
  }

  // ---------------------------------------------------------------- ambience

  private startAmbience(): void {
    const ctx = this.ctx!;
    // drone: two slightly detuned saws through a slowly moving low-pass
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 210;
    lp.Q.value = 3;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 70;
    lfo.connect(lfoG).connect(lp.frequency);
    lfo.start();
    const droneG = ctx.createGain();
    droneG.gain.value = 0.09;
    for (const f of [55, 55.35, 82.4]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(lp);
      o.start();
    }
    lp.connect(droneG).connect(this.amb);
    // wind: looping noise through a wandering band-pass
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    const rnd = seededRandom(3);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.97 + (rnd() * 2 - 1) * 0.03;
      d[i] = last * 6;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 500;
    bp.Q.value = 0.7;
    const wl = ctx.createOscillator();
    wl.frequency.value = 0.05;
    const wg = ctx.createGain();
    wg.gain.value = 260;
    wl.connect(wg).connect(bp.frequency);
    wl.start();
    const windG = ctx.createGain();
    windG.gain.value = 0.22;
    src.connect(bp).connect(windG).connect(this.amb);
    src.start();
  }

  /** Called every frame: water drops in the distance and the heartbeat in the dark. */
  tick(dt: number, dark: boolean): void {
    if (!this.ready || !this.ctx) return;
    this.dropTimer -= dt;
    if (this.dropTimer <= 0) {
      this.dropTimer = 3 + Math.random() * 6;
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = 'sine';
      const f = 1700 + Math.random() * 900;
      o.frequency.setValueAtTime(f, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(f * 0.6, ctx.currentTime + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.15);
      const p = ctx.createStereoPanner();
      p.pan.value = Math.random() * 1.6 - 0.8;
      o.connect(g).connect(p);
      p.connect(this.amb);
      const w = ctx.createGain();
      w.gain.value = 0.8;
      p.connect(w).connect(this.reverbIn);
      o.start();
      o.stop(ctx.currentTime + 0.2);
    }
    if (dark) {
      this.heartbeat -= dt;
      if (this.heartbeat <= 0) {
        this.heartbeat = 1.05;
        this.play('heartbeat', { gain: 0.9, wet: 0 });
      }
    } else this.heartbeat = 0.3;
  }

  suspend(): void {
    this.ctx?.suspend();
  }

  resume(): void {
    this.ctx?.resume();
  }
}
