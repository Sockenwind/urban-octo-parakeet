/* =====================================================================
 * main.js — Spielschleife & Zustandsmaschine
 * ---------------------------------------------------------------------
 * Szenen liegen auf einem Stapel. Die oberste Szene erhält Eingaben;
 * gezeichnet wird ab der obersten undurchsichtigen Szene aufwärts
 * (so liegt z. B. MENU_OVERLAY über der Erkundung).
 * Spielmodi (Game.mode):
 *   TITLE_SCREEN, OVERWORLD_MAP, TOWN_EXPLORATION, DUNGEON_EXPLORATION,
 *   COMBAT_SCREEN, MENU_OVERLAY
 * ===================================================================== */
(function (BF) {
  'use strict';
  const MODES = {
    TITLE: 'TITLE_SCREEN', OVERWORLD: 'OVERWORLD_MAP', TOWN: 'TOWN_EXPLORATION',
    DUNGEON: 'DUNGEON_EXPLORATION', COMBAT: 'COMBAT_SCREEN', MENU: 'MENU_OVERLAY'
  };

  const Game = {
    MODES,
    scenes: [],
    canvas: null, ctx: null,
    time: 0, last: 0,
    fadeState: null,          // {phase: 'out'|'in', a, cb}
    shakeT: 0, flashT: 0, flashColor: '#fff',

    get top() { return this.scenes[this.scenes.length - 1]; },
    get mode() { return this.top ? this.top.mode : null; },

    init() {
      this.canvas = document.getElementById('screen');
      this.ctx = this.canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
      BF.State.loadOptions();
      BF.Audio.musicOn = BF.State.options.music;
      BF.Audio.sfxOn = BF.State.options.sfx;
      BF.Input.init();
      this.resize();
      window.addEventListener('resize', () => this.resize());
      this.push(new BF.Scenes.Title());
      requestAnimationFrame(ts => this.loop(ts));
    },

    resize() {
      const touch = document.body.classList.contains('touch');
      const availH = window.innerHeight - (touch ? 170 : 16);
      const s = Math.max(1, Math.floor(Math.min((window.innerWidth - 8) / 256, availH / 240)));
      const scale = window.innerWidth < 256 * 2 ? Math.min((window.innerWidth - 4) / 256, availH / 240) : s;
      this.canvas.style.width = Math.floor(256 * scale) + 'px';
      this.canvas.style.height = Math.floor(240 * scale) + 'px';
    },

    /* ---------- Szenenstapel ---------- */
    push(scene) {
      this.scenes.push(scene);
      if (scene.enter) scene.enter();
      this.updateModeLabel();
    },
    pop(scene) {
      if (scene && !this.scenes.includes(scene)) return;
      const s = scene ? this.scenes.splice(this.scenes.indexOf(scene), 1)[0] : this.scenes.pop();
      if (s && s.exit) s.exit();
      if (this.top && this.top.resume) this.top.resume();
      this.updateModeLabel();
    },
    replace(scene) {
      while (this.scenes.length) { const s = this.scenes.pop(); if (s.exit) s.exit(); }
      this.push(scene);
    },
    updateModeLabel() {
      const el = document.getElementById('mode');
      if (el) el.textContent = this.mode || '';
    },

    /* ---------- Effekte ---------- */
    fade(cb, speed) {
      // Verschachtelte Aufrufe (aus einem Fade-Callback) starten beim aktuellen Schwarzwert
      const a = this.fadeState ? this.fadeState.a : 0;
      this.fadeState = { phase: 'out', a, cb, speed: speed || 0.12 };
    },
    shake(frames) { this.shakeT = Math.max(this.shakeT, frames || 10); },
    flash(color, frames) { this.flashColor = color || '#fff'; this.flashT = frames || 6; },

    /* ---------- Hauptschleife ---------- */
    loop(ts) {
      const dt = Math.min(50, ts - (this.last || ts));
      this.last = ts;
      this.time += dt;
      try {
        this.tick(dt);
      } catch (e) {
        console.error(e);
        this.crash = e;
      }
      requestAnimationFrame(t => this.loop(t));
    },

    tick(dt) {
      const events = BF.Input.take();
      const top = this.top;
      for (const ev of events) {
        if (ev.btn === 'mute' && !(top && top.wantsRawKeys)) {
          BF.State.options.music = !BF.State.options.music;
          BF.Audio.setMusic(BF.State.options.music);
          BF.State.saveOptions();
          continue;
        }
        if (this.fadeState) continue;
        if (top && top.key) top.key(ev.btn, ev.raw, ev);
      }
      if (this.fadeState) {
        const f = this.fadeState;
        if (f.phase === 'out') {
          f.a = Math.min(1, f.a + f.speed);
          if (f.a >= 1) { f.phase = 'in'; if (f.cb) f.cb(); }
        } else {
          f.a = Math.max(0, f.a - f.speed);
          if (f.a <= 0) this.fadeState = null;
        }
      }
      if (this.top && this.top.update) this.top.update(dt);
      this.draw();
    },

    draw() {
      const ctx = this.ctx;
      ctx.save();
      if (this.shakeT > 0) {
        this.shakeT--;
        ctx.translate(Math.round((Math.random() - 0.5) * 6), Math.round((Math.random() - 0.5) * 4));
      }
      ctx.fillStyle = '#000';
      ctx.fillRect(-8, -8, 272, 256);
      let start = this.scenes.length - 1;
      while (start > 0 && this.scenes[start].transparent) start--;
      for (let i = Math.max(0, start); i < this.scenes.length; i++) this.scenes[i].draw(ctx, this.time);
      ctx.restore();
      if (this.flashT > 0) {
        this.flashT--;
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, 256, 240);
        ctx.globalAlpha = 1;
      }
      if (this.fadeState) {
        ctx.globalAlpha = this.fadeState.a;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, 256, 240);
        ctx.globalAlpha = 1;
      }
      if (this.crash) {
        BF.GFX.window(ctx, 8, 80, 240, 60, { fill: '#A81000' });
        BF.GFX.wrap('Fehler: ' + this.crash.message, 36).slice(0, 4).forEach((l, i) => BF.GFX.text(ctx, l, 16, 88 + i * 10));
      }
    }
  };

  /* ---------- Debug-Hilfen (Konsole: BF.debug.…) ---------- */
  BF.debug = {
    battle(...names) {
      const ex = Game.scenes.find(s => s instanceof BF.Scenes.Explore);
      if (ex) ex.startBattle(names.map(n => ({ monster: n })));
    },
    goto(map, x, y) {
      const ex = Game.scenes.find(s => s instanceof BF.Scenes.Explore);
      if (ex) ex.loadMap(map, x, y);
    },
    give(item, n) { BF.State.add(item, n || 1); },
    gold(n) { BF.State.addGold(n || 100); },
    xp(n) { BF.State.living().forEach(h => { BF.Rules.awardXP(h, n || 1000); console.log(BF.Rules.levelUp(h).join(' | ')); }); },
    heal() { BF.State.party.forEach(h => { h.status.dead = false; h.hp = h.maxHp; BF.Rules.restoreSlots(h); }); }
  };

  BF.MODES = MODES;
  BF.Game = Game;
  BF.Scenes = BF.Scenes || {};
})(globalThis.BF = globalThis.BF || {});
