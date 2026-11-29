/* =====================================================================
 * audio.js — Chiptune-Synthesizer (Web Audio API)
 * ---------------------------------------------------------------------
 * NES-ähnliche Kanäle: 2× Puls (12,5 % / 25 % / 50 % Tastgrad),
 * Dreieck (Bass) und Rauschen (Schlagzeug). Musik wird aus kompakten
 * Notenstrings sequenziert ("A4:2" = Note A4, Dauer 2 Sechzehntel,
 * "r:4" = Pause, Schlagzeug: k = Kick, s = Snare, h = Hi-Hat).
 * Alle Melodien sind Eigenkompositionen für dieses Projekt.
 * ===================================================================== */
(function (BF) {
  'use strict';

  const NOTE_IDX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(name) {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
    if (!m) return null;
    let n = NOTE_IDX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return n + (parseInt(m[3], 10) + 1) * 12;
  }
  const freq = n => 440 * Math.pow(2, (n - 69) / 12);

  function parseTrack(str) {
    const ev = [];
    let t = 0;
    str.replace(/\|/g, ' ').trim().split(/\s+/).forEach(tok => {
      const [name, d] = tok.split(':');
      const dur = parseFloat(d || '1');
      if (name !== 'r') ev.push({ t, dur, note: name.length === 1 ? name : midi(name) });
      t += dur;
    });
    return { ev, len: t };
  }
  /** Basslinie: Grundtöne im Oktavwechsel (Achtel) */
  function bass(parts) {
    return parts.map(([root, len]) => {
      const n = midi(root), hi = n + 12;
      const out = [];
      for (let i = 0; i < len / 2; i++) out.push(`${i % 2 ? noteName(hi) : root}:2`);
      return out.join(' ');
    }).join(' ');
  }
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  function noteName(n) { return NAMES[n % 12] + (Math.floor(n / 12) - 1); }
  const rep = (s, n) => Array(n).fill(s).join(' ');

  /* ---------------- Musikstücke ---------------- */
  const SONGS = {
    title: {
      bpm: 100, loop: true,
      tracks: [
        { wave: 'p25', vol: 0.16, notes: 'E4:4 A4:4 B4:2 C5:2 D5:4 | E5:6 D5:2 C5:4 B4:4 | A4:4 C5:4 E5:4 A5:4 | G5:8 E5:8 | F5:4 E5:2 D5:2 C5:4 A4:4 | B4:4 C5:2 D5:2 E5:8 | A5:4 G5:2 F5:2 E5:4 D5:4 | C5:2 B4:2 A4:4 A4:8' },
        { wave: 'p12', vol: 0.07, notes: 'C4:16 B3:16 C4:16 G4:16 A4:16 B4:16 A4:16 G#4:8 E4:8' },
        { wave: 'tri', vol: 0.22, notes: bass([['A2', 16], ['G2', 16], ['A2', 16], ['C3', 16], ['F2', 16], ['G2', 16], ['D2', 16], ['E2', 8], ['A2', 8]]) },
        { wave: 'noise', vol: 0.05, notes: rep('k:4 h:4 s:4 h:4', 8) }
      ]
    },
    town: {
      bpm: 118, loop: true,
      tracks: [
        { wave: 'p50', vol: 0.12, notes: 'F4:2 A4:2 C5:4 A4:2 C5:2 F5:4 | E5:4 D5:2 C5:2 A4:4 C5:4 | Bb4:2 D5:2 F5:4 E5:2 D5:2 C5:4 | A4:4 G4:4 F4:8 | C5:2 C5:2 D5:2 C5:2 A4:4 F4:4 | G4:2 A4:2 Bb4:4 A4:4 G4:4 | F4:2 A4:2 C5:2 F5:2 E5:4 G5:4 | F5:12 r:4' },
        { wave: 'p12', vol: 0.06, notes: 'A3:8 C4:8 | G3:8 E3:8 | D4:8 F3:8 | C4:8 A3:8 | A3:8 C4:8 | E4:8 C4:8 | A3:8 C4:8 | A3:16' },
        { wave: 'tri', vol: 0.22, notes: rep('F2:4 C3:4', 2) + ' ' + rep('C3:4 G2:4', 2) + ' ' + rep('Bb2:4 F2:4', 2) + ' F2:4 C3:4 F2:8 ' + rep('F2:4 C3:4', 2) + ' ' + rep('C3:4 G2:4', 2) + ' F2:4 C3:4 C3:4 G2:4 F2:16' },
        { wave: 'noise', vol: 0.04, notes: rep('k:4 h:4 s:4 h:4', 8) }
      ]
    },
    overworld: {
      bpm: 132, loop: true,
      tracks: [
        { wave: 'p25', vol: 0.14, notes: 'D4:4 A4:4 D5:6 E5:2 | F#5:4 E5:2 D5:2 E5:4 A4:4 | B4:4 C#5:2 D5:2 E5:4 G5:4 | F#5:8 E5:4 r:4 | D5:4 F#5:4 A5:6 G5:2 | F#5:4 E5:2 D5:2 B4:4 D5:4 | E5:4 D5:2 C#5:2 B4:4 C#5:4 | D5:12 r:4' },
        { wave: 'p12', vol: 0.06, notes: 'F#4:8 A4:8 | A4:8 E4:8 | G4:8 B4:8 | A4:16 | A4:8 D5:8 | D5:8 F#4:8 | G4:8 E4:8 | F#4:16' },
        { wave: 'tri', vol: 0.22, notes: bass([['D3', 16], ['D3', 8], ['A2', 8], ['G2', 16], ['A2', 16], ['D3', 16], ['B2', 16], ['G2', 8], ['A2', 8], ['D3', 16]]) },
        { wave: 'noise', vol: 0.05, notes: rep('k:2 h:2 s:2 h:2', 16) }
      ]
    },
    dungeon: {
      bpm: 84, loop: true,
      tracks: [
        { wave: 'p12', vol: 0.10, notes: 'E4:6 F4:2 E4:8 | r:4 G4:2 F4:2 E4:8 | B3:6 C4:2 B3:4 A3:4 | B3:16 | E4:4 G4:4 B4:6 A4:2 | G4:4 F4:4 E4:8 | C4:4 D4:4 F4:4 E4:4 | E4:16' },
        { wave: 'tri', vol: 0.24, notes: 'E2:8 E2:8 | F2:8 E2:8 | C2:8 B1:8 | B1:16 | E2:16 | E2:8 F2:8 | A1:8 B1:8 | E2:16' },
        { wave: 'noise', vol: 0.03, notes: rep('k:8 r:4 h:4', 8) }
      ]
    },
    battle: {
      bpm: 152, loop: true,
      tracks: [
        { wave: 'p25', vol: 0.13, notes: 'A4:2 C5:2 E5:2 A5:2 G5:2 E5:2 C5:2 E5:2 | F5:2 E5:2 D5:2 C5:2 B4:4 E5:4 | A4:2 C5:2 E5:2 A5:2 B5:2 A5:2 G5:2 E5:2 | F5:4 G5:4 A5:8 | D5:4 F5:4 E5:4 C5:4 | D5:2 E5:2 F5:2 G5:2 E5:8 | C5:4 E5:4 D5:4 B4:4 | C5:2 D5:2 E5:2 G#5:2 A5:8' },
        { wave: 'p12', vol: 0.05, notes: 'E4:8 C4:8 | A3:8 G#3:8 | E4:8 C4:8 | D4:4 E4:4 E4:8 | A3:8 F4:8 | G3:8 C4:8 | A3:8 G3:8 | E4:8 E4:8' },
        { wave: 'tri', vol: 0.24, notes: bass([['A2', 16], ['F2', 8], ['E2', 8], ['A2', 16], ['F2', 4], ['G2', 4], ['A2', 8], ['D2', 16], ['C3', 16], ['G2', 8], ['E2', 8], ['E2', 8], ['A2', 8]]) },
        { wave: 'noise', vol: 0.06, notes: rep('k:2 h:2 s:2 h:2', 16) }
      ]
    },
    boss: {
      bpm: 160, loop: true,
      tracks: [
        { wave: 'p25', vol: 0.13, notes: 'E4:2 E4:2 F4:2 E4:2 G4:2 E4:2 Bb4:2 A4:2 | E4:2 E4:2 F4:2 E4:2 B4:4 A4:4 | C5:2 B4:2 Bb4:2 A4:2 G#4:4 E4:4 | F4:2 G4:2 G#4:2 B4:2 E5:8' },
        { wave: 'p50', vol: 0.05, notes: 'B3:16 | C4:16 | E4:8 D4:8 | D4:8 G#3:8' },
        { wave: 'tri', vol: 0.25, notes: bass([['E2', 16], ['E2', 16], ['F2', 8], ['E2', 8], ['D2', 8], ['E2', 8]]) },
        { wave: 'noise', vol: 0.07, notes: rep('k:2 s:2 k:2 s:2', 8) }
      ]
    },
    victory: {
      bpm: 140, loop: false,
      tracks: [
        { wave: 'p25', vol: 0.15, notes: 'G4:2 C5:2 E5:2 G5:6 E5:2 G5:2 C6:12' },
        { wave: 'p12', vol: 0.07, notes: 'E4:2 G4:2 C5:2 E5:6 C5:2 E5:2 G5:12' },
        { wave: 'tri', vol: 0.22, notes: 'C3:4 E3:4 G3:4 C3:16' }
      ]
    },
    gameover: {
      bpm: 70, loop: false,
      tracks: [
        { wave: 'p50', vol: 0.12, notes: 'E4:4 D4:4 C4:4 B3:4 A3:16' },
        { wave: 'tri', vol: 0.22, notes: 'A2:16 A1:16' }
      ]
    }
  };
  Object.values(SONGS).forEach(s => s.tracks.forEach(t => { t.parsed = parseTrack(t.notes); }));

  /* ---------------- Engine ---------------- */
  const A = {
    ctx: null, master: null, musicBus: null, sfxBus: null,
    waves: {}, noiseBuf: null,
    musicOn: true, sfxOn: true,
    current: null, songId: null, timer: null,

    /** Muss nach einer Nutzerinteraktion aufgerufen werden (Autoplay-Regeln) */
    unlock() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.9;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp); comp.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain(); this.musicBus.connect(this.master);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
      this.applyVolumes();
      // Pulswellen mit Tastgrad über Fourier-Reihe
      [['p12', 0.125], ['p25', 0.25], ['p50', 0.5]].forEach(([id, d]) => {
        const n = 32, re = new Float32Array(n), im = new Float32Array(n);
        for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * d);
        this.waves[id] = this.ctx.createPeriodicWave(re, im);
      });
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      let lfsr = 1;                                     // NES-artiges LFSR-Rauschen
      for (let i = 0; i < len; i++) {
        if (i % 4 === 0) { const bit = (lfsr ^ (lfsr >> 1)) & 1; lfsr = (lfsr >> 1) | (bit << 14); }
        data[i] = (lfsr & 1) ? 0.8 : -0.8;
      }
      if (this.pending) { const p = this.pending; this.pending = null; this.play(p); }
    },
    applyVolumes() {
      if (!this.ctx) return;
      this.musicBus.gain.value = this.musicOn ? 0.8 : 0;
      this.sfxBus.gain.value = this.sfxOn ? 0.9 : 0;
    },
    setMusic(on) { this.musicOn = on; this.applyVolumes(); },
    setSfx(on) { this.sfxOn = on; this.applyVolumes(); },

    /** Einzelton. o: {wave, f, f2 (Slide), t, dur, vol, bus, attack, release} */
    tone(o) {
      const c = this.ctx;
      if (!c) return;
      const t = o.t || c.currentTime;
      const g = c.createGain();
      const vol = o.vol || 0.1;
      const atk = o.attack || 0.004, rel = Math.min(o.release || 0.04, o.dur * 0.5);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + atk);
      g.gain.setValueAtTime(vol * (o.sustain || 0.8), t + Math.max(atk, o.dur - rel));
      g.gain.linearRampToValueAtTime(0, t + o.dur);
      g.connect(o.bus || this.sfxBus);
      let src;
      if (o.wave === 'noise') {
        src = c.createBufferSource();
        src.buffer = this.noiseBuf;
        src.loop = true;
        src.playbackRate.value = o.rate || 1;
        if (o.filter) {
          const f = c.createBiquadFilter();
          f.type = o.filter; f.frequency.value = o.cutoff || 1000;
          src.connect(f); f.connect(g);
        } else src.connect(g);
      } else {
        src = c.createOscillator();
        if (o.wave === 'tri') src.type = 'triangle';
        else src.setPeriodicWave(this.waves[o.wave] || this.waves.p50);
        src.frequency.setValueAtTime(o.f, t);
        if (o.f2) src.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
        src.connect(g);
      }
      src.start(t);
      src.stop(t + o.dur + 0.02);
    },

    /* ---------- Musik-Sequenzer ---------- */
    play(id) {
      if (this.songId === id) return;
      this.stop();
      this.songId = id;
      if (!this.ctx) { this.pending = id; return; }
      const song = SONGS[id];
      if (!song) return;
      const sixteenth = 60 / song.bpm / 4;
      const start = this.ctx.currentTime + 0.08;
      this.current = { song, sixteenth, start, ptr: song.tracks.map(() => ({ i: 0, loop: 0 })) };
      this.timer = setInterval(() => this.schedule(), 30);
      this.schedule();
    },
    stop() {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      this.current = null;
      this.songId = null;
      this.pending = null;
    },
    schedule() {
      const cur = this.current;
      if (!cur || !this.ctx) return;
      const horizon = this.ctx.currentTime + 0.2;
      cur.song.tracks.forEach((tr, ti) => {
        const p = cur.ptr[ti];
        const { ev, len } = tr.parsed;
        for (;;) {
          if (p.i >= ev.length) {
            if (!cur.song.loop) return;
            p.i = 0; p.loop++;
          }
          const e = ev[p.i];
          const t = cur.start + (p.loop * len + e.t) * cur.sixteenth;
          if (t > horizon) break;
          p.i++;
          if (t < this.ctx.currentTime - 0.05) continue;
          this.playMusicEvent(tr, e, t, cur.sixteenth);
        }
      });
    },
    playMusicEvent(tr, e, t, six) {
      const dur = e.dur * six;
      const bus = this.musicBus;
      if (tr.wave === 'noise') {
        if (e.note === 'k') this.tone({ wave: 'tri', f: 150, f2: 40, t, dur: 0.12, vol: tr.vol * 3, bus });
        else if (e.note === 's') this.tone({ wave: 'noise', t, dur: 0.1, vol: tr.vol * 1.6, bus, filter: 'bandpass', cutoff: 1800 });
        else if (e.note === 'h') this.tone({ wave: 'noise', t, dur: 0.04, vol: tr.vol, bus, filter: 'highpass', cutoff: 7000 });
        return;
      }
      if (e.note === null) return;
      this.tone({ wave: tr.wave, f: freq(e.note), t, dur: dur * 0.92, vol: tr.vol, bus, release: 0.05, sustain: tr.wave === 'tri' ? 1 : 0.7 });
    },

    /* ---------- Soundeffekte ---------- */
    sfx(id) {
      if (!this.ctx || !this.sfxOn) return;
      const t = this.ctx.currentTime;
      const T = (o) => this.tone(Object.assign({ t }, o));
      const arp = (notes, step, wave, vol) => notes.forEach((n, i) => T({ wave: wave || 'p25', f: freq(midi(n)), t: t + i * step, dur: step * 1.1, vol: vol || 0.12 }));
      switch (id) {
        case 'cursor': T({ wave: 'p12', f: 1320, dur: 0.03, vol: 0.08 }); break;
        case 'confirm': arp(['E6', 'B6'], 0.04, 'p25', 0.09); break;
        case 'cancel': arp(['B5', 'E5'], 0.04, 'p25', 0.08); break;
        case 'bump': T({ wave: 'tri', f: 110, f2: 70, dur: 0.07, vol: 0.25 }); break;
        case 'step': T({ wave: 'noise', dur: 0.02, vol: 0.03, filter: 'highpass', cutoff: 3000 }); break;
        case 'door': T({ wave: 'noise', dur: 0.15, vol: 0.12, filter: 'lowpass', cutoff: 600 }); T({ wave: 'tri', f: 180, f2: 90, dur: 0.15, vol: 0.2 }); break;
        case 'stairs': arp(['C5', 'G4', 'E4', 'C4', 'G3'], 0.06, 'p50', 0.1); break;
        case 'chest': arp(['C5', 'E5', 'G5', 'C6', 'E6'], 0.06, 'p25', 0.11); break;
        case 'buy': arp(['B5', 'E6'], 0.06, 'p50', 0.1); break;
        case 'save': arp(['G5', 'C6', 'E6', 'G6'], 0.08, 'p12', 0.1); break;
        case 'swing': T({ wave: 'noise', dur: 0.08, vol: 0.08, filter: 'highpass', cutoff: 2500, rate: 1.5 }); break;
        case 'hit': T({ wave: 'noise', dur: 0.1, vol: 0.22, filter: 'lowpass', cutoff: 2200 }); T({ wave: 'p50', f: 300, f2: 80, dur: 0.1, vol: 0.12 }); break;
        case 'miss': T({ wave: 'p12', f: 600, f2: 300, dur: 0.08, vol: 0.06 }); break;
        case 'kill': T({ wave: 'noise', dur: 0.35, vol: 0.18, filter: 'lowpass', cutoff: 1200 }); T({ wave: 'p25', f: 500, f2: 60, dur: 0.35, vol: 0.1 }); break;
        case 'enemyAttack': T({ wave: 'noise', dur: 0.06, vol: 0.1, filter: 'bandpass', cutoff: 900 }); break;
        case 'hurt': T({ wave: 'p50', f: 220, f2: 90, dur: 0.15, vol: 0.14 }); T({ wave: 'noise', dur: 0.12, vol: 0.15, filter: 'lowpass', cutoff: 800 }); break;
        case 'death': arp(['E4', 'D#4', 'D4', 'C#4', 'C4'], 0.1, 'p50', 0.12); break;
        case 'spell': T({ wave: 'p25', f: 400, f2: 1600, dur: 0.25, vol: 0.08 }); T({ wave: 'p12', f: 800, f2: 3200, t: t + 0.05, dur: 0.25, vol: 0.05 }); break;
        case 'heal': arp(['C5', 'E5', 'G5', 'C6'], 0.07, 'tri', 0.3); break;
        case 'holy': arp(['A5', 'E6', 'A6', 'E6', 'A6'], 0.05, 'p12', 0.08); break;
        case 'fire': T({ wave: 'noise', dur: 0.5, vol: 0.22, filter: 'lowpass', cutoff: 700, rate: 0.6 }); break;
        case 'bolt': T({ wave: 'noise', dur: 0.3, vol: 0.2, filter: 'highpass', cutoff: 1500 }); T({ wave: 'p12', f: 2000, f2: 200, dur: 0.3, vol: 0.08 }); break;
        case 'flee': arp(['G5', 'E5', 'C5', 'G4'], 0.04, 'p25', 0.08); break;
        case 'levelup': arp(['C5', 'E5', 'G5', 'C6', 'G5', 'C6', 'E6'], 0.08, 'p25', 0.12); break;
        case 'encounter':
          for (let i = 0; i < 6; i++) T({ wave: 'p25', f: 200 + i * 120, f2: 400 + i * 160, t: t + i * 0.05, dur: 0.06, vol: 0.09 });
          T({ wave: 'noise', dur: 0.35, vol: 0.12, filter: 'highpass', cutoff: 1200 });
          break;
        case 'trap': T({ wave: 'noise', dur: 0.25, vol: 0.2, filter: 'lowpass', cutoff: 900 }); T({ wave: 'tri', f: 90, f2: 40, dur: 0.3, vol: 0.3 }); break;
        case 'error': T({ wave: 'p50', f: 110, dur: 0.15, vol: 0.1 }); break;
        case 'search': arp(['C5', 'D5', 'C5'], 0.06, 'p12', 0.06); break;
        case 'secret': arp(['G5', 'A5', 'B5', 'C6', 'D6', 'E6'], 0.07, 'p25', 0.1); break;
        case 'torch': T({ wave: 'noise', dur: 0.2, vol: 0.08, filter: 'bandpass', cutoff: 2500 }); break;
      }
    }
  };

  BF.Audio = A;
  BF.SONGS = SONGS;
})(globalThis.BF = globalThis.BF || {});
