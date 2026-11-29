/* =====================================================================
 * gfx.js — 8-Bit-Renderer: NES-Palette, Sprite-Cache, Text, Fenster
 * ---------------------------------------------------------------------
 * Sprites sind 16×16-Pixel-Arrays aus Strings:
 *   '.' = transparent, '0'–'3' = Index in die 4-Farben-Palette
 * Figuren nutzen transparent + 3 Farben, Tiles 4 Farben (NES-Limit).
 * Jedes Sprite wird einmalig in ein Offscreen-Canvas gerendert; Varianten
 * (gespiegelt, grau, Treffer-Blitz, abgedunkelt) werden daraus erzeugt
 * und ebenfalls gecacht.
 * ===================================================================== */
(function (BF) {
  'use strict';

  /* NES-nahe Farbpalette */
  const P = {
    black: '#000000', white: '#FCFCFC', lgray: '#BCBCBC', gray: '#7C7C7C', dgray: '#404040', vdgray: '#242424',
    navy: '#0000A8', blue: '#0058F8', dblue: '#0000BC', sky: '#3CBCFC', ice: '#A4E4FC', periw: '#6888FC',
    purple: '#6844FC', dpurple: '#4428BC', violet: '#9878F8', lilac: '#D8B8F8', magenta: '#D800CC', pink: '#F878F8',
    dred: '#A81000', red: '#D82800', bred: '#F83800', salmon: '#F87858', rose: '#F8A4C0',
    dbrown: '#503000', brown: '#AC7C00', rust: '#881400', orange: '#E45C10', tan: '#FCA044', gold: '#F8B800',
    sand: '#F8D878', cream: '#FCE0A8', skin: '#F0C8A0', pale: '#F0D0B0',
    dgreen: '#005800', green: '#00A800', mgreen: '#00B800', lgreen: '#58D854', lime: '#B8F818', mint: '#B8F8B8',
    teal: '#008888', dteal: '#004058', aqua: '#00E8D8', sea: '#00A844'
  };

  const TILE = 16;
  const W = 256, H = 240;
  const defs = {};          // id → {rows, pal}
  const cache = {};         // "id|variant" → canvas

  const hasDOM = typeof document !== 'undefined';
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  /** Spiegelt halbe Zeilen (8 Zeichen) zu symmetrischen 16er-Zeilen */
  function sym(half) { return half.map(r => r + r.split('').reverse().join('')); }

  /** Sprite registrieren. rows: 16 Strings à 16 Zeichen, pal: [c0, c1, c2, c3] */
  function def(id, rows, pal) {
    if (rows.length && rows[0].length === 8) rows = sym(rows);
    defs[id] = { rows, pal };
    Object.keys(cache).forEach(k => { if (k.split('|')[0] === id) delete cache[k]; });
  }
  function has(id) { return !!defs[id]; }

  function renderBase(id) {
    const d = defs[id];
    if (!d) return null;
    const h = d.rows.length, w = d.rows[0].length;
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    for (let y = 0; y < h; y++) {
      const row = d.rows[y];
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = d.pal[ch.charCodeAt(0) - 48];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  function lum(r, g, b) { return 0.3 * r + 0.59 * g + 0.11 * b; }
  /* Grautöne auf vier Stufen quantisieren (bleibt "8-bittig") */
  const GRAY4 = [36, 88, 140, 200];
  function quantGray(v) {
    if (v < 40) return GRAY4[0];
    if (v < 100) return GRAY4[1];
    if (v < 170) return GRAY4[2];
    return GRAY4[3];
  }

  function variant(base, kind) {
    const w = base.width, h = base.height;
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    if (kind === 'flip') {
      g.translate(w, 0); g.scale(-1, 1); g.drawImage(base, 0, 0);
      return c;
    }
    g.drawImage(base, 0, 0);
    const img = g.getImageData(0, 0, w, h);
    const p = img.data;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] === 0) continue;
      const r = p[i], gg = p[i + 1], b = p[i + 2];
      if (kind === 'gray') { const v = quantGray(lum(r, gg, b)); p[i] = p[i + 1] = p[i + 2] = v; }
      else if (kind === 'dvision') { const v = quantGray(lum(r, gg, b)) * 0.8; p[i] = v * 0.85; p[i + 1] = v; p[i + 2] = v * 1.1; }
      else if (kind === 'white') { p[i] = p[i + 1] = p[i + 2] = 252; }
      else if (kind === 'red') { p[i] = Math.min(255, r * 0.6 + 140); p[i + 1] = gg * 0.4; p[i + 2] = b * 0.4; }
      else if (kind === 'dark') { p[i] = r * 0.35; p[i + 1] = gg * 0.35; p[i + 2] = b * 0.45; }
      else if (kind === 'night') { p[i] = r * 0.55; p[i + 1] = gg * 0.6; p[i + 2] = Math.min(255, b * 0.9 + 30); }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  /** Canvas eines Sprites (Variante: '', flip, gray, dvision, white, red, dark, night; kombinierbar mit '+') */
  function get(id, vkind) {
    const key = id + '|' + (vkind || '');
    if (cache[key]) return cache[key];
    let c;
    if (!vkind) c = renderBase(id);
    else {
      const parts = vkind.split('+');
      const last = parts.pop();
      const base = get(id, parts.join('+'));
      if (!base) return null;
      c = variant(base, last);
    }
    cache[key] = c;
    return c;
  }

  /**
   * Zeichnet ein Sprite. opts: { flip, scale, variant, alpha, rotate (90° liegend), dropout (0..1) }
   */
  function draw(ctx, id, x, y, opts) {
    opts = opts || {};
    let v = opts.variant || '';
    if (opts.flip) v = v ? 'flip+' + v : 'flip';
    const c = get(id, v);
    if (!c) return;
    const s = opts.scale || 1;
    const prevA = ctx.globalAlpha;
    if (opts.alpha !== undefined) ctx.globalAlpha = prevA * opts.alpha;
    if (opts.rotate) {
      ctx.save();
      ctx.translate(Math.round(x + c.height * s / 2), Math.round(y + c.width * s / 2));
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(c, -c.width * s / 2, -c.height * s / 2, c.width * s, c.height * s);
      ctx.restore();
    } else if (opts.dropout) {
      // Auflösungseffekt: zeilenweise mit zufälligem Versatz und Lücken
      const rows = c.height;
      for (let r = 0; r < rows; r++) {
        if (((r * 7 + Math.floor(opts.dropout * 13)) % 5) / 5 < opts.dropout) continue;
        const off = Math.round((((r * 37) % 11) - 5) * opts.dropout * 3);
        ctx.drawImage(c, 0, r, c.width, 1, Math.round(x + off * s), Math.round(y + r * s), c.width * s, s);
      }
    } else {
      ctx.drawImage(c, Math.round(x), Math.round(y), c.width * s, c.height * s);
    }
    ctx.globalAlpha = prevA;
  }

  /* ---------------- Text ---------------- */
  const fontCache = {};
  const FONT_CHARS = () => Object.keys(BF.Font.glyphs);
  function fontAtlas(color) {
    if (fontCache[color]) return fontCache[color];
    const chars = FONT_CHARS();
    const c = makeCanvas(chars.length * 6, 8);
    const g = c.getContext('2d');
    g.fillStyle = color;
    const index = {};
    chars.forEach((ch, i) => {
      index[ch] = i;
      const gl = BF.Font.glyphs[ch];
      for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) if (gl[y][x] === '#') g.fillRect(i * 6 + x, y, 1, 1);
    });
    fontCache[color] = { canvas: c, index };
    return fontCache[color];
  }

  function text(ctx, str, x, y, color, scale) {
    str = String(str);
    const s = scale || 1;
    const at = fontAtlas(color || P.white);
    const q = at.index['?'];
    for (let i = 0; i < str.length; i++) {
      const idx = at.index[str[i]];
      const k = idx === undefined ? q : idx;
      if (str[i] === ' ') continue;
      ctx.drawImage(at.canvas, k * 6, 0, 5, 8, Math.round(x + i * 6 * s), Math.round(y), 5 * s, 8 * s);
    }
  }
  function textShadow(ctx, str, x, y, color, scale, shadow) {
    text(ctx, str, x + (scale || 1), y + (scale || 1), shadow || P.black, scale);
    text(ctx, str, x, y, color, scale);
  }
  function textW(str, scale) { return String(str).length * 6 * (scale || 1) - (scale || 1); }
  function textCenter(ctx, str, cx, y, color, scale) { text(ctx, str, Math.round(cx - textW(str, scale) / 2), y, color, scale); }
  function textRight(ctx, str, rx, y, color) { text(ctx, str, rx - textW(str), y, color); }

  /** Zeilenumbruch nach Wortgrenzen für eine maximale Zeichenanzahl */
  function wrap(str, maxChars) {
    const out = [];
    String(str).split('\n').forEach(par => {
      let line = '';
      par.split(' ').forEach(word => {
        while (word.length > maxChars) {
          if (line) { out.push(line); line = ''; }
          out.push(word.slice(0, maxChars));
          word = word.slice(maxChars);
        }
        if (!line.length) line = word;
        else if ((line + ' ' + word).length <= maxChars) line += ' ' + word;
        else { out.push(line); line = word; }
      });
      out.push(line);
    });
    return out;
  }

  /* ---------------- Fenster (gerahmte Textboxen) ---------------- */
  function rect(ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

  /** Blaues Fenster mit weißem Doppelrahmen und abgerundeten Ecken */
  function window(ctx, x, y, w, h, opts) {
    opts = opts || {};
    const fill = opts.fill || P.navy;
    const border = opts.border || P.white;
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    rect(ctx, x + 1, y, w - 2, h, P.black);
    rect(ctx, x, y + 1, w, h - 2, P.black);
    rect(ctx, x + 2, y + 1, w - 4, h - 2, border);
    rect(ctx, x + 1, y + 2, w - 2, h - 4, border);
    rect(ctx, x + 3, y + 3, w - 6, h - 6, P.black);
    rect(ctx, x + 4, y + 4, w - 8, h - 8, fill);
    if (opts.title) {
      const tw = textW(opts.title) + 6;
      rect(ctx, x + 8, y, tw, 9, fill);
      text(ctx, opts.title, x + 11, y + 1, opts.titleColor || P.gold);
    }
  }

  /** Balken (z. B. TP/Fackel) */
  function bar(ctx, x, y, w, h, frac, color, bg) {
    rect(ctx, x, y, w, h, bg || P.vdgray);
    rect(ctx, x, y, Math.max(0, Math.round(w * Math.max(0, Math.min(1, frac)))), h, color);
  }

  /* ---------------- Prozedurale Texturen ---------------- */
  function hash(x, y, s) {
    let h = (x * 374761393 + y * 668265263 + (s || 0) * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0);
  }
  /** Leeres 16×16-Raster mit Füllzeichen */
  function blank(ch) { return Array.from({ length: 16 }, () => Array(16).fill(ch || '0')); }
  function toRows(g) { return g.map(r => r.join('')); }

  BF.PAL = P;
  BF.GFX = {
    P, TILE, W, H, hasDOM,
    sym, def, has, get, draw, text, textShadow, textW, textCenter, textRight, wrap,
    rect, window, bar, hash, blank, toRows, makeCanvas, defs
  };
})(globalThis.BF = globalThis.BF || {});
