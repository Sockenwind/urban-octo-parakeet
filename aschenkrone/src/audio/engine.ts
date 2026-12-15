import { seededRandom } from '../art/noise';
import { SOUNDS } from './recipes';
import { Ambience, type AmbiencePlace } from './ambience';
import { Music, type MusicMood } from './music';
import { levels, PREVIEWS, renderPreview, wavBase64 } from './preview';
import { impulseResponse } from './reverb';
import { KEYS, readJson, writeJson } from '../platform/storage';

export interface Volumes {
  master: number;
  sfx: number;
  ambience: number;
  music: number;
}

const VARIANTS = 3;
const MAX_VOICES = 24;

/** Every recipe pre-rendered in a few variants (fixed seeds: the same sounds in the game and the trailer). */
export async function renderSounds(): Promise<Map<string, AudioBuffer[]>> {
  const buffers = new Map<string, AudioBuffer[]>();
  const jobs: Promise<void>[] = [];
  let seed = 1;
  for (const [name, def] of Object.entries(SOUNDS)) {
    const list: AudioBuffer[] = [];
    buffers.set(name, list);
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
  return buffers;
}

function loadVolumes(): Volumes {
  const d: Volumes = { master: 0.8, sfx: 0.9, ambience: 0.7, music: 0.7 };
  const v = readJson<Partial<Volumes>>(KEYS.volumes);
  if (!v || typeof v !== 'object') return d;
  // settings from before V6 have no music volume yet
  for (const k of Object.keys(d) as (keyof Volumes)[]) if (typeof v[k] === 'number' && v[k] >= 0 && v[k] <= 1) d[k] = v[k];
  return d;
}

/** WebAudio mixer: master → compressor; buses for effects, ambience and music, each with a reverb send. */
export class AudioEngine {
  ctx: AudioContext | null = null;
  ready = false;
  volumes: Volumes = loadVolumes();
  private buffers = new Map<string, AudioBuffer[]>();
  private master!: GainNode;
  private sfx!: GainNode;
  private amb!: GainNode;
  private musicVol!: GainNode;
  /** fades the music in and out (title, intro, game) under the music volume */
  private musicBus!: GainNode;
  private musicWet!: GainNode;
  private sendSfx!: GainNode;
  private sendAmb!: GainNode;
  private sendMusic!: GainNode;
  private music!: Music;
  private ambience!: Ambience;
  private musicOn = false;
  private voices = 0;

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
    this.musicVol = ctx.createGain();
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0;
    // one reverb for everything; each bus sends through its own volume
    const conv = ctx.createConvolver();
    conv.buffer = impulseResponse(ctx, 2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    conv.connect(wet).connect(this.master);
    this.sendSfx = ctx.createGain();
    this.sendAmb = ctx.createGain();
    this.sendMusic = ctx.createGain();
    for (const s of [this.sendSfx, this.sendAmb, this.sendMusic]) s.connect(conv);
    this.sfx.connect(this.master);
    this.amb.connect(this.master);
    this.musicBus.connect(this.musicVol).connect(this.master);
    this.master.connect(comp).connect(ctx.destination);
    this.applyVolumes();
    this.buffers = await renderSounds();
    this.ambience = new Ambience(ctx, this.amb, this.sendAmb, (n, o) => this.play(n, o));
    // the music's reverb share is faded together with its dry signal
    this.musicWet = ctx.createGain();
    this.musicWet.gain.value = 0;
    this.musicWet.connect(this.sendMusic);
    this.music = new Music(ctx, this.musicBus, this.musicWet);
    this.ready = true;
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

  /** Turn the in-game ambience (and music) down while a cutscene plays. */
  duckAmbience(on: boolean): void {
    if (!this.ctx) return;
    this.amb.gain.setTargetAtTime(on ? 0 : this.volumes.ambience, this.ctx.currentTime, 0.4);
    this.musicVol.gain.setTargetAtTime(on ? 0 : this.volumes.music, this.ctx.currentTime, 0.4);
  }

  setVolumes(v: Partial<Volumes>): void {
    this.volumes = { ...this.volumes, ...v };
    writeJson(KEYS.volumes, this.volumes);
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.volumes.master, t, 0.05);
    this.sfx.gain.setTargetAtTime(this.volumes.sfx, t, 0.05);
    this.amb.gain.setTargetAtTime(this.volumes.ambience, t, 0.05);
    this.musicVol.gain.setTargetAtTime(this.volumes.music, t, 0.05);
    this.sendSfx.gain.setTargetAtTime(this.volumes.sfx, t, 0.05);
    this.sendAmb.gain.setTargetAtTime(this.volumes.ambience, t, 0.05);
    this.sendMusic.gain.setTargetAtTime(this.volumes.music, t, 0.05);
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
      p.connect(w).connect(this.sendSfx);
    }
    this.voices++;
    src.onended = () => {
      this.voices--;
      src.disconnect();
    };
    src.start();
  }

  // ---------------------------------------------------------------- music & ambience

  /** What plays: place and tension for the music, the fire's distance for the ambience. `active` false = no music (title, intro). */
  setScene(m: MusicMood & { active: boolean; fireNear: number; ambience: AmbiencePlace }): void {
    if (!this.ready || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (m.active !== this.musicOn) {
      this.musicOn = m.active;
      for (const g of [this.musicBus, this.musicWet]) g.gain.setTargetAtTime(m.active ? 1 : 0, now, m.active ? 1.2 : 0.6);
    }
    if (m.active) this.music.setMood(m, now);
    this.ambience.setPlace(m.ambience);
    this.ambience.setFire(m.place === 'hub' ? m.fireNear : 0);
  }

  /** The music's state (tests, debug overlay). */
  get musicState(): { place: string | null; drums: number; on: boolean } {
    return { place: this.music?.currentPlace ?? null, drums: this.music?.drums ?? 0, on: this.musicOn };
  }

  /** Called every frame: schedules music, water drops and the heartbeat in the dark. */
  tick(dt: number, dark: boolean): void {
    if (!this.ready || !this.ctx) return;
    this.ambience.tick(dt, dark);
    this.music.update(this.ctx.currentTime, dt);
  }

  /** Peak and RMS of a few seconds of each musical mood, rendered offline (browser test). */
  async musicLevels(seconds = 8): Promise<Record<string, { peak: number; rms: number }>> {
    const out: Record<string, { peak: number; rms: number }> = {};
    for (const [k, m] of Object.entries(PREVIEWS)) out[k] = levels(await renderPreview(m, seconds));
    return out;
  }

  /** A listening sample (music and ambience of a mood) as base64 WAV (`node e2e/music.mjs --samples`). */
  async sample(mood: string, seconds: number, ambience = true): Promise<string> {
    return wavBase64(await renderPreview(PREVIEWS[mood], seconds, ambience));
  }

  suspend(): void {
    this.ctx?.suspend();
  }

  resume(): void {
    this.ctx?.resume();
  }
}
