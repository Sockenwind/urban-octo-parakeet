/* =====================================================================
 * input.js — Tastatur & Touch → virtuelle NES-Tasten
 * ---------------------------------------------------------------------
 *  Steuerkreuz : Pfeiltasten / WASD
 *  A (OK)      : Enter / Leertaste / Z
 *  B (Zurück)  : Esc / Backspace / X   (in der Erkundung: Menü)
 *  M           : Musik an/aus
 * Rohe Tastendrücke werden zusätzlich weitergereicht (Namenseingabe).
 * ===================================================================== */
(function (BF) {
  'use strict';
  const KEYMAP = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', W: 'up', s: 'down', S: 'down', a: 'left', A: 'left', d: 'right', D: 'right',
    Enter: 'a', ' ': 'a', z: 'a', Z: 'a', y: 'a', Y: 'a',
    Escape: 'b', Backspace: 'b', x: 'b', X: 'b',
    m: 'mute', M: 'mute'
  };
  const DIRS = ['up', 'down', 'left', 'right'];

  const Input = {
    held: { up: false, down: false, left: false, right: false, a: false, b: false },
    order: [],                 // Reihenfolge gedrückter Richtungen (zuletzt gedrückt gewinnt)
    queue: [],
    init() {
      window.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const btn = KEYMAP[e.key] || null;
        if (btn || e.key.length === 1 || e.key === 'Backspace') e.preventDefault();
        BF.Audio.unlock();
        if (btn && DIRS.includes(btn)) this.setHeld(btn, true);
        if (btn === 'a' || btn === 'b') this.held[btn] = true;
        this.queue.push({ btn, raw: e.key, repeat: e.repeat });
      });
      window.addEventListener('keyup', e => {
        const btn = KEYMAP[e.key];
        if (btn && DIRS.includes(btn)) this.setHeld(btn, false);
        if (btn === 'a' || btn === 'b') this.held[btn] = false;
      });
      window.addEventListener('blur', () => {
        DIRS.forEach(d => this.setHeld(d, false));
        this.held.a = this.held.b = false;
      });
    },
    setHeld(dir, on) {
      this.held[dir] = on;
      this.order = this.order.filter(d => d !== dir);
      if (on) this.order.push(dir);
    },
    /** Aktuell gehaltene Richtung (zuletzt gedrückte) oder null */
    dir() { return this.order.length ? this.order[this.order.length - 1] : null; },
    /** Virtuelle Tasten (Touch-Steuerung) */
    press(btn) {
      BF.Audio.unlock();
      if (DIRS.includes(btn)) this.setHeld(btn, true);
      else this.held[btn] = true;
      this.queue.push({ btn, raw: null, repeat: false });
    },
    release(btn) {
      if (DIRS.includes(btn)) this.setHeld(btn, false);
      else this.held[btn] = false;
    },
    take() { const q = this.queue; this.queue = []; return q; }
  };

  BF.Input = Input;
})(globalThis.BF = globalThis.BF || {});
