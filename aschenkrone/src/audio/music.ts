import { seededRandom } from '../art/noise';
import { BELL_NOTES, BOSS_CLANKS, CHORDS, DRUMS, FIGURES, MUSIC, PULSE, TENSION, hz, inScale, type ChordId, type Drum, type MusicPlace } from '../data/music';
import { noiseBuffer } from './reverb';

export interface MusicMood {
  place: MusicPlace;
  /** 0..1: how many enemies hunt the hero (the drum layer) */
  tension: number;
  /** the lantern has gone dark: the music thins out */
  dark: boolean;
}

/** Notes are scheduled this far ahead of the audio clock. */
const LOOKAHEAD = 0.35;
/** chords overlap by this long (attack and release) */
const XFADE = 3;
const mod12 = (n: number) => ((n % 12) + 12) % 12;

interface Voice {
  gain: GainNode;
  oscs: OscillatorNode[];
  end: number;
}

/**
 * Generative music on a WebAudio clock: pads following the place's chord progression, bells above,
 * drums and a pulse when enemies hunt the hero. Works live (`update` every frame) and offline (`pump`).
 */
export class Music {
  private place: MusicPlace | null = null;
  private chordIdx = 0;
  private chord: ChordId = 'dm';
  private nextChord = 0;
  private nextBell = 0;
  private nextEighth = 0;
  private eighth = 0;
  private voices: Voice[] = [];
  private readonly padFilter: BiquadFilterNode;
  private readonly padBus: GainNode;
  private readonly wobble: GainNode;
  private readonly bellBus: GainNode;
  private readonly drumBus: GainNode;
  private readonly noise: AudioBuffer;
  private readonly rnd: () => number;
  private tension = 0;
  /** JS mirror of the drum bus level (to know whether drums must still be scheduled) */
  private drumLevel = 0;
  private dark = false;

  constructor(
    readonly ctx: BaseAudioContext,
    out: AudioNode,
    send: AudioNode | null,
    seed = 11,
  ) {
    this.rnd = seededRandom(seed);
    this.noise = noiseBuffer(ctx, 1, seed + 1);
    const bus = (send_: number) => {
      const g = ctx.createGain();
      g.connect(out);
      if (send) {
        const s = ctx.createGain();
        s.gain.value = send_;
        g.connect(s).connect(send);
      }
      return g;
    };
    this.padBus = bus(0.5);
    this.bellBus = bus(0.85);
    this.drumBus = bus(0.2);
    this.drumBus.gain.value = 0;
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.Q.value = 0.8;
    this.padFilter.frequency.value = 700;
    this.padFilter.connect(this.padBus);
    // the pads breathe: a very slow LFO on the cutoff
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.045;
    this.wobble = ctx.createGain();
    lfo.connect(this.wobble).connect(this.padFilter.frequency);
    lfo.start();
  }

  get currentPlace(): MusicPlace | null {
    return this.place;
  }

  get drums(): number {
    return this.drumLevel;
  }

  /** Change place (crossfade into the new progression), tension and darkness. */
  setMood(m: MusicMood, now = this.ctx.currentTime): void {
    if (m.place !== this.place) {
      const first = this.place === null;
      this.place = m.place;
      for (const v of this.voices) this.release(v, now, first ? 0.05 : 2.5);
      this.voices = [];
      this.chordIdx = 0;
      this.nextChord = now + (first ? 0.05 : 1.2);
      this.nextBell = this.nextChord + 2 + this.rnd() * 2;
      this.applyTone(now);
    }
    if (m.dark !== this.dark) {
      this.dark = m.dark;
      this.applyTone(now);
    }
    const want = this.place === 'boss' ? 1 : Math.max(0, Math.min(1, m.tension));
    if (Math.abs(want - this.tension) > 0.02 || (want === 0 && this.tension > 0)) {
      if (this.drumLevel < 0.01 && want > 0) {
        // drums start on a downbeat
        this.nextEighth = now + 0.05;
        this.eighth = 0;
      }
      this.tension = want;
      this.drumBus.gain.setTargetAtTime(want, now, (want > this.drumLevel ? TENSION.rise : TENSION.fall) / 3);
    }
  }

  private applyTone(now: number): void {
    const P = MUSIC[this.place!];
    const k = this.dark ? TENSION.darkCutoff : 1;
    this.padFilter.frequency.setTargetAtTime(P.cutoff * k, now, 1);
    this.wobble.gain.setTargetAtTime(P.wobble * k, now, 1);
    this.padBus.gain.setTargetAtTime(this.dark ? TENSION.darkPad : 1, now, 0.8);
  }

  /** Schedule what is due; call every frame with the audio clock. */
  update(now: number, dt: number): void {
    if (!this.place) return;
    // after a pause of the scheduler (inactive game, background tab) don't catch up on old notes
    if (this.nextChord < now - 1) this.nextChord = now;
    if (this.nextBell < now - 1) this.nextBell = now + 1;
    if (this.nextEighth < now - 1) this.nextEighth = now;
    const until = now + LOOKAHEAD;
    while (this.nextChord < until + 0.2) this.scheduleChord();
    while (this.nextBell < until) this.scheduleBell();
    const tau = (this.tension > this.drumLevel ? TENSION.rise : TENSION.fall) / 3;
    this.drumLevel += (this.tension - this.drumLevel) * (1 - Math.exp(-dt / tau));
    if (this.tension > 0 || this.drumLevel > 0.005) while (this.nextEighth < until) this.scheduleEighth();
    this.voices = this.voices.filter((v) => v.end > now);
  }

  /** Offline rendering: schedule everything up to `seconds`. */
  pump(seconds: number): void {
    for (let t = 0; t < seconds; t += 0.1) this.update(t, 0.1);
  }

  // ---------------------------------------------------------------- layers

  private scheduleChord(): void {
    const P = MUSIC[this.place!];
    const [base, dur] = P.progression[this.chordIdx % P.progression.length];
    this.chordIdx++;
    let id = base;
    for (const [a, b] of P.swaps) if (id === a && this.rnd() < 0.35) id = b;
    this.chord = id;
    const t = this.nextChord;
    this.nextChord = t + dur;
    const ctx = this.ctx;
    const end = t + dur + XFADE;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(P.pad, t + XFADE);
    g.gain.setValueAtTime(P.pad, t + dur);
    g.gain.linearRampToValueAtTime(0.0001, end);
    g.connect(this.padFilter);
    const oscs: OscillatorNode[] = [];
    CHORDS[id].forEach((semi, i) => {
      const f = hz(semi);
      // the bass note is softer (triangle), the chord gets two slightly detuned voices
      const kinds: [OscillatorType, number, number][] = i === 0 ? [['triangle', 1, 1.6]] : [['sawtooth', 0.998, 1], ['triangle', 1.004, 0.9]];
      for (const [type, det, amp] of kinds) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = f * det;
        const a = ctx.createGain();
        a.gain.value = amp;
        o.connect(a).connect(g);
        o.start(t);
        o.stop(end + 0.1);
        oscs.push(o);
      }
    });
    this.voices.push({ gain: g, oscs, end });
  }

  private release(v: Voice, now: number, fade: number): void {
    const p = v.gain.gain;
    p.cancelScheduledValues(now);
    p.setValueAtTime(Math.max(0.0001, p.value), now);
    p.linearRampToValueAtTime(0.0001, now + fade);
    for (const o of v.oscs) {
      try {
        o.stop(now + fade + 0.05);
      } catch {
        /* already stopped */
      }
    }
  }

  private scheduleBell(): void {
    const P = MUSIC[this.place!];
    const t = this.nextBell;
    this.nextBell = t + P.bells[0] + this.rnd() * (P.bells[1] - P.bells[0]);
    const pcs = CHORDS[this.chord].map(mod12);
    const tones = BELL_NOTES.filter((n) => pcs.includes(mod12(n)));
    const pool = this.rnd() < 0.7 && tones.length ? tones : BELL_NOTES;
    const note = pool[Math.floor(this.rnd() * pool.length)];
    this.bell(t, note, P.bell);
    if (this.rnd() < P.figure) {
      const fig = FIGURES[Math.floor(this.rnd() * FIGURES.length)];
      fig.forEach((step, i) => {
        let n = note + step;
        if (!inScale(n)) n -= 1;
        this.bell(t + 0.6 * (i + 1), n, P.bell * 0.65);
      });
    }
  }

  private bell(t: number, semi: number, peak: number): void {
    const ctx = this.ctx;
    const f = hz(semi);
    for (const [ratio, amp] of [
      [1, 1],
      [2.76, 0.4],
      [5.4, 0.16],
      [8.93, 0.06],
    ]) {
      const decay = 5 / (ratio * 0.5 + 0.5);
      const o = ctx.createOscillator();
      o.frequency.value = f * ratio;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak * amp, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(g).connect(this.bellBus);
      o.start(t);
      o.stop(t + decay + 0.05);
    }
  }

  private scheduleEighth(): void {
    const P = MUSIC[this.place!];
    const dur = 60 / P.bpm / 2;
    const t = this.nextEighth;
    const i = this.eighth % 16;
    this.eighth++;
    this.nextEighth = t + dur;
    for (const [e, drum, vel] of DRUMS) if (e === i) this.drum(t, drum, vel);
    const boss = this.place === 'boss';
    if (boss && BOSS_CLANKS.includes(i)) this.drum(t, 'clank', 0.7);
    if (boss || i % 2 === 0) this.pulse(t, PULSE[i], dur * (boss ? 0.8 : 1.7));
  }

  private drum(t: number, kind: Drum, vel: number): void {
    const ctx = this.ctx;
    if (kind === 'clank') {
      for (const f of [430, 1130, 1870]) {
        const o = ctx.createOscillator();
        o.frequency.value = f * (0.98 + this.rnd() * 0.04);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vel * 0.08, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g).connect(this.drumBus);
        o.start(t);
        o.stop(t + 0.4);
      }
      return;
    }
    const low = kind === 'low';
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(low ? 72 : 115, t);
    o.frequency.exponentialRampToValueAtTime(low ? 40 : 68, t + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel * (low ? 0.8 : 0.55), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (low ? 0.5 : 0.32));
    o.connect(g).connect(this.drumBus);
    o.start(t);
    o.stop(t + 0.55);
    // the skin: a short burst of dark noise
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = low ? 450 : 900;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(vel * 0.45, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    n.connect(f).connect(ng).connect(this.drumBus);
    n.start(t, this.rnd() * 0.8);
    n.stop(t + 0.14);
  }

  private pulse(t: number, semi: number, dur: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = hz(semi);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(420, t);
    f.frequency.exponentialRampToValueAtTime(140, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(this.drumBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}
