import { renderSounds } from './engine';
import { Music, type MusicMood } from './music';
import { SOUNDS } from './recipes';
import { impulseResponse } from './reverb';

/** A sound the game played while a film was recorded (seconds from the film's start). */
export interface FilmSound {
  t: number;
  name: string;
  gain: number;
  /** final playback rate, the random variation included */
  pitch: number;
  pan: number;
}

/** seconds of music rendered before the film starts, so pads and drums are already playing */
const LEAD = 3;

/**
 * A film's soundtrack, offline: the music of one mood (fading out from `fadeFrom`) and the recorded sounds,
 * through the game's mix (default volumes, shared reverb, compressor).
 */
export async function mixFilm(sounds: FilmSound[], mood: MusicMood, seconds: number, fadeFrom: number, rate = 44100): Promise<AudioBuffer> {
  const total = LEAD + seconds + 0.5;
  const ctx = new OfflineAudioContext(2, Math.ceil(total * rate), rate);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 6;
  comp.attack.value = 0.004;
  comp.release.value = 0.2;
  const master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(comp).connect(ctx.destination);
  const conv = ctx.createConvolver();
  conv.buffer = impulseResponse(ctx, 2.6);
  const wet = ctx.createGain();
  wet.gain.value = 0.55;
  conv.connect(wet).connect(master);
  const bus = (vol: number, out: AudioNode) => {
    const g = ctx.createGain();
    g.gain.value = vol;
    g.connect(out);
    return g;
  };
  // the music's dry and reverb share fade out together
  const fade = ctx.createGain();
  fade.gain.setValueAtTime(1, LEAD + fadeFrom);
  fade.gain.linearRampToValueAtTime(0, LEAD + seconds);
  fade.connect(master);
  const fadeWet = ctx.createGain();
  fadeWet.connect(conv);
  fadeWet.gain.setValueAtTime(1, LEAD + fadeFrom);
  fadeWet.gain.linearRampToValueAtTime(0, LEAD + seconds);
  const music = new Music(ctx, bus(0.7, fade), bus(0.7, fadeWet));
  music.setMood(mood, 0);
  music.pump(total);
  const sfx = bus(0.9, master);
  const send = bus(0.9, conv);
  const buffers = await renderSounds();
  for (const s of sounds) {
    const list = buffers.get(s.name);
    if (!list?.length) continue;
    const src = ctx.createBufferSource();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    src.playbackRate.value = s.pitch;
    const g = ctx.createGain();
    g.gain.value = s.gain;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, s.pan));
    src.connect(g).connect(p).connect(sfx);
    const w = SOUNDS[s.name]?.wet ?? 0.08;
    if (w > 0) p.connect(bus(w * s.gain, send));
    src.start(LEAD + Math.max(0, s.t));
  }
  const out = await ctx.startRendering();
  // drop the lead-in; a short fade in, the end already faded
  const n = Math.round(seconds * rate);
  const res = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: rate });
  const skip = LEAD * rate;
  const fadeIn = Math.round(0.08 * rate);
  for (let c = 0; c < 2; c++) {
    const d = out.getChannelData(c).slice(skip, skip + n);
    for (let i = 0; i < fadeIn; i++) d[i] *= i / fadeIn;
    res.copyToChannel(d, c);
  }
  return res;
}
