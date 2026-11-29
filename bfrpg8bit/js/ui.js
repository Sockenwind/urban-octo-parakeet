/* =====================================================================
 * ui.js — Menüs, Textboxen und Szenen-Basis
 * ---------------------------------------------------------------------
 * Layered: Basisklasse für Szenen mit einem Stapel von Widgets
 *          (Menüs, Textboxen, Panels). Tasten gehen an das oberste
 *          Widget; ist der Stapel leer, an die Szene selbst.
 * Menu:    Listenmenü mit Cursor ▶, Scrollen, deaktivierten Einträgen
 * MessageBox: Schreibmaschinen-Text, seitenweise, A = weiter
 * ===================================================================== */
(function (BF) {
  'use strict';
  const G = BF.GFX;
  const P = BF.PAL;
  const sfx = id => BF.Audio.sfx(id);

  /* ---------------- Listenmenü ---------------- */
  class Menu {
    constructor(o) {
      this.x = o.x; this.y = o.y; this.w = o.w;
      this.items = o.items || [];
      this.title = o.title || null;
      this.lineH = o.lineH || 10;
      this.cols = o.cols || 1;
      const maxRows = o.rows || Math.ceil(this.items.length / this.cols);
      this.visRows = Math.max(1, maxRows);
      this.top = this.title ? 11 : 7;               // Platz für den Fenstertitel
      this.h = o.h || this.visRows * this.lineH + 5 + this.top;
      this.index = Math.min(o.index || 0, Math.max(0, this.items.length - 1));
      this.scroll = 0;
      this.onSelect = o.onSelect || null;
      this.onCancel = o.onCancel || null;
      this.onChange = o.onChange || null;
      this.cancelable = o.cancelable !== false;
      this.active = true;
      this.colW = o.colW || Math.floor((this.w - 12) / this.cols);
      this.fill = o.fill;
      this.ensureVisible();
    }
    get item() { return this.items[this.index]; }
    ensureVisible() {
      const row = Math.floor(this.index / this.cols);
      if (row < this.scroll) this.scroll = row;
      if (row >= this.scroll + this.visRows) this.scroll = row - this.visRows + 1;
    }
    move(d) {
      if (!this.items.length) return;
      const n = this.items.length;
      this.index = (this.index + d + n) % n;
      this.ensureVisible();
      sfx('cursor');
      if (this.onChange) this.onChange(this.item, this.index);
    }
    key(btn) {
      if (btn === 'up') this.move(-this.cols);
      else if (btn === 'down') this.move(this.cols);
      else if (btn === 'left' && this.cols > 1) this.move(-1);
      else if (btn === 'right' && this.cols > 1) this.move(1);
      else if (btn === 'a') {
        const it = this.item;
        if (!it) return;
        if (it.enabled === false) { sfx('error'); return; }
        sfx('confirm');
        if (this.onSelect) this.onSelect(it, this.index);
      } else if (btn === 'b' && this.cancelable) {
        sfx('cancel');
        if (this.onCancel) this.onCancel();
      }
    }
    draw(ctx, t) {
      G.window(ctx, this.x, this.y, this.w, this.h, { title: this.title, fill: this.fill });
      const start = this.scroll * this.cols;
      const end = Math.min(this.items.length, start + this.visRows * this.cols);
      for (let i = start; i < end; i++) {
        const it = this.items[i];
        const r = Math.floor(i / this.cols) - this.scroll, c = i % this.cols;
        const ix = this.x + 8 + c * this.colW, iy = this.y + this.top + r * this.lineH;
        const col = it.enabled === false ? P.gray : (it.color || P.white);
        G.text(ctx, it.label, ix + 8, iy, col);
        if (it.right !== undefined && it.right !== null) G.textRight(ctx, String(it.right), this.x + this.w - 8, iy, it.enabled === false ? P.gray : (it.rightColor || P.white));
        if (i === this.index) {
          const blink = !this.active || Math.floor((t || 0) / 250) % 2 === 0;
          if (blink) G.text(ctx, BF.Font.CURSOR, ix, iy, this.active ? P.white : P.gray);
        }
      }
      if (this.scroll > 0) G.text(ctx, BF.Font.ARROW_UP, this.x + this.w - 12, this.y + 2, P.gold);
      if (end < this.items.length) G.text(ctx, BF.Font.ARROW_DOWN, this.x + this.w - 12, this.y + this.h - 9, P.gold);
    }
  }

  /* ---------------- Textbox ---------------- */
  class MessageBox {
    constructor(text, o) {
      o = o || {};
      this.x = o.x !== undefined ? o.x : 8;
      this.w = o.w || 240;
      this.maxLines = o.lines || 4;
      this.h = o.h || this.maxLines * 10 + 12;
      this.y = o.y !== undefined ? o.y : 240 - this.h - 8;
      const chars = Math.floor((this.w - 16) / 6);
      const paras = Array.isArray(text) ? text : [text];
      this.pages = [];
      paras.forEach(p => {
        const lines = G.wrap(p, chars);
        for (let i = 0; i < lines.length; i += this.maxLines) this.pages.push(lines.slice(i, i + this.maxLines));
      });
      if (!this.pages.length) this.pages = [['']];
      this.page = 0;
      this.shown = 0;
      this.onDone = o.onDone || null;
      this.color = o.color || P.white;
      this.speed = [0, 1, 2, 4][(BF.State.options && BF.State.options.textSpeed) || 2] || 2;
      this.instant = !!o.instant;
      if (this.instant) this.shown = this.pageText().length;
    }
    pageText() { return this.pages[this.page].join('\n'); }
    update() {
      const total = this.pageText().length;
      if (this.instant) this.shown = total;
      else if (this.shown < total) this.shown = Math.min(total, this.shown + this.speed);
    }
    key(btn) {
      if (btn !== 'a' && btn !== 'b') return;
      const total = this.pageText().length;
      if (this.shown < total) { this.shown = total; return; }
      if (this.page < this.pages.length - 1) { this.page++; this.shown = 0; sfx('cursor'); return; }
      if (this.onDone) this.onDone();
    }
    draw(ctx, t) {
      G.window(ctx, this.x, this.y, this.w, this.h);
      let left = this.shown;
      this.pages[this.page].forEach((line, i) => {
        const part = line.slice(0, Math.max(0, left));
        left -= line.length + 1;
        G.text(ctx, part, this.x + 8, this.y + 7 + i * 10, this.color);
      });
      const done = this.shown >= this.pageText().length;
      if (done && Math.floor(t / 300) % 2 === 0) G.text(ctx, BF.Font.ARROW_DOWN, this.x + this.w - 14, this.y + this.h - 10, P.white);
    }
  }

  /* ---------------- Freies Panel ---------------- */
  class Panel {
    constructor(o) { Object.assign(this, o); }
    key(btn, raw) { if (this.onKey) this.onKey(btn, raw); }
    update(dt) { if (this.onUpdate) this.onUpdate(dt); }
    draw(ctx, t) { if (this.onDraw) this.onDraw(ctx, t); }
  }

  /* ---------------- Szene mit Widget-Stapel ---------------- */
  class Layered {
    constructor() { this.widgets = []; this.t = 0; }
    get busy() { return this.widgets.length > 0; }
    push(w) {
      const top = this.widgets[this.widgets.length - 1];
      if (top && top instanceof Menu) top.active = false;
      this.widgets.push(w);
      return w;
    }
    pop(w) {
      if (w) this.widgets = this.widgets.filter(x => x !== w);
      else this.widgets.pop();
      const top = this.widgets[this.widgets.length - 1];
      if (top && top instanceof Menu) top.active = true;
    }
    clearWidgets() { this.widgets = []; }
    /** Textbox anzeigen; cb nach Bestätigung */
    say(text, cb, opts) {
      const box = new MessageBox(text, Object.assign({}, opts, {
        onDone: () => { this.pop(box); if (cb) cb(); }
      }));
      return this.push(box);
    }
    /** Auswahlfrage: options = [{label, value, enabled}] */
    ask(question, options, cb, opts) {
      opts = opts || {};
      const box = question ? new MessageBox(question, { instant: true, lines: opts.qLines || 2, y: opts.qY }) : null;
      if (box) this.push(box);
      const w = opts.w || Math.max(...options.map(o => G.textW(o.label) + (o.right ? G.textW(String(o.right)) + 10 : 0))) + 30;
      const m = new Menu({
        x: opts.x !== undefined ? opts.x : 256 - w - 8,
        y: opts.y !== undefined ? opts.y : (box ? box.y - (options.length * 10 + 12) - 2 : 100),
        w, items: options, title: opts.title,
        onSelect: (it) => { this.pop(m); if (box) this.pop(box); cb(it.value, it); },
        onCancel: opts.noCancel ? null : () => { this.pop(m); if (box) this.pop(box); cb(null); },
        cancelable: !opts.noCancel
      });
      return this.push(m);
    }
    confirm(question, cb) {
      this.ask(question, [{ label: 'Ja', value: true }, { label: 'Nein', value: false }], v => cb(!!v));
    }
    updateWidgets(dt) {
      this.t += dt;
      const top = this.widgets[this.widgets.length - 1];
      this.widgets.forEach(w => { if (w.update && (w === top || w.alwaysUpdate)) w.update(dt); });
    }
    keyWidgets(btn, raw) {
      const top = this.widgets[this.widgets.length - 1];
      if (top) { top.key(btn, raw); return true; }
      return false;
    }
    drawWidgets(ctx) { this.widgets.forEach(w => w.draw(ctx, this.t)); }
  }

  /* ---------------- Hilfsfunktionen ---------------- */
  const UI = {
    Menu, MessageBox, Panel, Layered,
    /** Kurzer Status eines Helden für Listen */
    hpColor(h) {
      if (h.status.dead) return P.gray;
      if (h.hp >= h.maxHp) return P.white;
      if (h.hp <= Math.max(1, Math.floor(h.maxHp / 4))) return P.bred;
      if (h.hp <= Math.floor(h.maxHp / 2)) return P.gold;
      return P.white;
    },
    statusTag(h) {
      if (h.status.dead) return 'TOT';
      if (h.cs && h.cs.paralyzed > 0) return 'GEL';
      if (h.status.diseased) return 'KRK';
      if (h.status.cursed) return 'FLU';
      return '';
    },
    /** Kompakte Gruppenübersicht (Name, Stufe, TP) */
    drawPartyBox(ctx, x, y, w, party, opts) {
      opts = opts || {};
      const h = opts.h || party.length * 20 + 12;
      G.window(ctx, x, y, w, h);
      party.forEach((hero, i) => {
        const yy = y + 7 + i * 20;
        const col = UI.hpColor(hero);
        G.text(ctx, hero.name, x + 8, yy, hero === opts.highlight ? P.gold : P.white);
        G.textRight(ctx, `${BF.T.clsShort[hero.cls]}${hero.level}`, x + w - 8, yy, P.lgray);
        const tag = UI.statusTag(hero);
        G.text(ctx, `TP${String(hero.hp).padStart(3)}/${hero.maxHp}`, x + 8, yy + 9, col);
        if (tag) G.textRight(ctx, tag, x + w - 8, yy + 9, P.bred);
      });
    }
  };
  BF.UI = UI;
})(globalThis.BF = globalThis.BF || {});
