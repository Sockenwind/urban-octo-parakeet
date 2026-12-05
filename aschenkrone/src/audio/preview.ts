import { Ambience } from './ambience';
import { Music, type MusicMood } from './music';
import { impulseResponse } from './reverb';

/** The moods the smoke test checks and the listening samples use. */
export const PREVIEWS: Record<string, MusicMood> = {
  hub: { place: 'hub', tension: 0, dark: false },
  mine: { place: 'mine', tension: 0, dark: false },
  combat: { place: 'mine', tension: 1, dark: false },
  boss: { place: 'boss', tension: 1, dark: false },
};

/**
 * Music – optionally with the place's ambience beds (wind, drone, the fire at 60 %) – rendered offline
 * through the same mix as in the game (default volumes, shared reverb, compressor).
 */
export async function renderPreview(mood: MusicMood, seconds: number, ambience = false, sampleRate = 44100): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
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
  const music = new Music(ctx, bus(0.7, master), bus(0.7, conv));
  music.setMood(mood, 0);
  if (ambience) {
    const amb = new Ambience(ctx, bus(0.7, master), bus(0.7, conv), () => {});
    amb.setPlace(mood.place === 'hub' ? 'hub' : 'mine');
    amb.setFire(mood.place === 'hub' ? 0.6 : 0);
  }
  music.pump(seconds);
  return ctx.startRendering();
}

/** Peak and RMS of the first channel. */
export function levels(b: AudioBuffer): { peak: number; rms: number } {
  const d = b.getChannelData(0);
  let peak = 0;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    peak = Math.max(peak, Math.abs(d[i]));
    sum += d[i] * d[i];
  }
  return { peak, rms: Math.sqrt(sum / d.length) };
}

/** 16-bit stereo WAV as base64 (listening samples from the browser tests). */
export function wavBase64(b: AudioBuffer): string {
  const n = b.length;
  const ch = Math.min(2, b.numberOfChannels);
  const data = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const str = (o: number, s: string) => [...s].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  data.setUint32(4, 36 + n * ch * 2, true);
  str(8, 'WAVEfmt ');
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, ch, true);
  data.setUint32(24, b.sampleRate, true);
  data.setUint32(28, b.sampleRate * ch * 2, true);
  data.setUint16(32, ch * 2, true);
  data.setUint16(34, 16, true);
  str(36, 'data');
  data.setUint32(40, n * ch * 2, true);
  const chans = Array.from({ length: ch }, (_, c) => b.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++)
    for (let c = 0; c < ch; c++) {
      data.setInt16(o, Math.max(-1, Math.min(1, chans[c][i])) * 32767, true);
      o += 2;
    }
  const bytes = new Uint8Array(data.buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
