/* =====================================================================
 * dice.js — Zufallsgenerator & Würfelparser
 * ---------------------------------------------------------------------
 * rollDice("2d6+1") wertet alle Würfelnotationen der GAME_DB aus:
 *   "1d8", "2d4", "1d6+1", "1d4+4", "18+1d6", "10d8", "d%"
 *   "1d4hp"                  Monster-TP direkt statt Trefferwürfel
 *   "1d6/level"              pro Stufe: Stufe × 1W6 (Stufe 5 → 5d6)
 *   "6+1/level", "5/level"   konstante Werte pro Stufe
 *   "1 + floor((level-1)/3)" beliebige Ausdrücke mit Klammern
 * Unterstützt: + - * /, Klammern, floor/ceil/round/min/max/abs und
 * Variablen aus einem Kontextobjekt (z. B. { level: 3 }).
 * Ergebnisse werden (wie bei Pen&Paper üblich) abgerundet.
 * ===================================================================== */
(function (BF) {
  'use strict';

  /* ---------- Seedbarer Zufallsgenerator (mulberry32) ---------------
   * Alle Zufallswürfe des Spiels laufen über RNG.random(), damit Tests
   * mit RNG.seed(n) reproduzierbar sind oder RNG.random gezielt
   * ersetzen können. */
  let seedState = (Date.now() ^ 0x9E3779B9) >>> 0;
  const RNG = {
    seed(n) { seedState = (n >>> 0) || 1; },
    random() {
      seedState = (seedState + 0x6D2B79F5) >>> 0;
      let t = seedState;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) { return min + Math.floor(RNG.random() * (max - min + 1)); },
    die(sides) { return 1 + Math.floor(RNG.random() * sides); },
    pick(arr) { return arr[Math.floor(RNG.random() * arr.length)]; },
    /** true mit `pct` Prozent Wahrscheinlichkeit */
    chance(pct) { return RNG.random() * 100 < pct; },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(RNG.random() * (i + 1));
        const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    }
  };

  /* ---------- Tokenizer ------------------------------------------- */
  const isDigit = c => c >= '0' && c <= '9';
  const isAlpha = c => (c >= 'a' && c <= 'z') || c === '_';

  function tokenize(src) {
    let s = String(src).toLowerCase().replace(/\s+/g, '');
    s = s.replace(/hp$/, '');                       // "1d4hp" → "1d4"
    if (!s.length) throw new Error('Leerer Würfelausdruck');
    const out = [];
    let i = 0;
    const diceAhead = j => s[j] === 'd' && (isDigit(s[j + 1]) || s[j + 1] === '%');
    while (i < s.length) {
      const c = s[i];
      if (isDigit(c) || c === '.' || diceAhead(i)) {
        let num = '';
        while (i < s.length && (isDigit(s[i]) || s[i] === '.')) num += s[i++];
        if (diceAhead(i)) {
          i++;                                        // 'd'
          let sides;
          if (s[i] === '%') { sides = 100; i++; }
          else {
            let n2 = '';
            while (i < s.length && isDigit(s[i])) n2 += s[i++];
            sides = parseInt(n2, 10);
          }
          const count = num === '' ? 1 : parseInt(num, 10);
          if (!(sides > 0) || !(count >= 0)) throw new Error(`Ungültige Würfelangabe in "${src}"`);
          out.push({ t: 'dice', count, sides });
        } else {
          const v = parseFloat(num);
          if (Number.isNaN(v)) throw new Error(`Ungültige Zahl in "${src}"`);
          out.push({ t: 'num', v });
        }
      } else if (isAlpha(c)) {
        let id = '';
        while (i < s.length && (isAlpha(s[i]) || isDigit(s[i]))) id += s[i++];
        out.push({ t: 'id', v: id });
      } else if ('+-*/(),'.includes(c)) {
        out.push({ t: 'op', v: c });
        i++;
      } else {
        throw new Error(`Ungültiges Zeichen '${c}' in Würfelausdruck "${src}"`);
      }
    }
    return out;
  }

  /* ---------- Parser (rekursiver Abstieg) → AST ---------------------
   *   expr    := term (('+'|'-') term)*
   *   term    := unary (('*'|'/') unary | '/level')*
   *   unary   := '-' unary | primary
   *   primary := zahl | würfel | name | name '(' args ')' | '(' expr ')'
   * Sonderfall "/level": bedeutet "pro Stufe" (Multiplikation). Steht
   * links davon ein Würfel, wird die Würfelanzahl vervielfacht.      */
  function parse(src) {
    const toks = tokenize(src);
    let p = 0;
    const isOp = v => toks[p] && toks[p].t === 'op' && toks[p].v === v;
    const expectOp = v => {
      if (!isOp(v)) throw new Error(`'${v}' erwartet in "${src}"`);
      p++;
    };

    function expr() {
      let node = term();
      while (isOp('+') || isOp('-')) {
        const op = toks[p++].v;
        node = { k: 'bin', op, a: node, b: term() };
      }
      return node;
    }
    function term() {
      let node = unary();
      while (isOp('*') || isOp('/')) {
        const op = toks[p++].v;
        const nx = toks[p];
        const after = toks[p + 1];
        if (op === '/' && nx && nx.t === 'id' && nx.v === 'level' && !(after && after.t === 'op' && after.v === '(')) {
          p++;
          node = { k: 'perlevel', a: node };
        } else {
          node = { k: 'bin', op, a: node, b: unary() };
        }
      }
      return node;
    }
    function unary() {
      if (isOp('-')) { p++; return { k: 'neg', a: unary() }; }
      if (isOp('+')) { p++; return unary(); }
      return primary();
    }
    function primary() {
      const t = toks[p++];
      if (!t) throw new Error(`Unerwartetes Ende in "${src}"`);
      if (t.t === 'num') return { k: 'num', v: t.v };
      if (t.t === 'dice') return { k: 'dice', n: t.count, s: t.sides };
      if (t.t === 'id') {
        if (isOp('(')) {
          p++;
          const args = [];
          if (!isOp(')')) {
            args.push(expr());
            while (isOp(',')) { p++; args.push(expr()); }
          }
          expectOp(')');
          return { k: 'fn', name: t.v, args };
        }
        return { k: 'var', name: t.v };
      }
      if (t.t === 'op' && t.v === '(') {
        const e = expr();
        expectOp(')');
        return e;
      }
      throw new Error(`Unerwartetes Symbol '${t.v}' in "${src}"`);
    }

    const ast = expr();
    if (p < toks.length) throw new Error(`Überzählige Zeichen in "${src}"`);
    return ast;
  }

  /* ---------- Auswertung ------------------------------------------- */
  const FNS = { floor: Math.floor, ceil: Math.ceil, round: Math.round, min: Math.min, max: Math.max, abs: Math.abs };

  function getVar(ctx, name) {
    const v = ctx[name];
    if (typeof v !== 'number') throw new Error(`Unbekannte Variable "${name}"`);
    return v;
  }

  function rollPool(count, sides, rolls, mode) {
    const res = [];
    for (let i = 0; i < count; i++) {
      res.push(mode === 'avg' ? (sides + 1) / 2 : BF.RNG.die(sides));
    }
    rolls.push({ sides, results: res });
    return res.reduce((a, b) => a + b, 0);
  }

  function evalNode(n, ctx, rolls, mode) {
    switch (n.k) {
      case 'num': return n.v;
      case 'var': return getVar(ctx, n.name);
      case 'dice': return rollPool(n.n, n.s, rolls, mode);
      case 'perlevel': {
        const lv = getVar(ctx, 'level');
        if (n.a.k === 'dice') return rollPool(n.a.n * lv, n.a.s, rolls, mode);
        return evalNode(n.a, ctx, rolls, mode) * lv;
      }
      case 'neg': return -evalNode(n.a, ctx, rolls, mode);
      case 'bin': {
        const a = evalNode(n.a, ctx, rolls, mode);
        const b = evalNode(n.b, ctx, rolls, mode);
        switch (n.op) {
          case '+': return a + b;
          case '-': return a - b;
          case '*': return a * b;
          case '/': if (b === 0) throw new Error('Division durch 0'); return a / b;
        }
        break;
      }
      case 'fn': {
        const f = FNS[n.name];
        if (!f) throw new Error(`Unbekannte Funktion "${n.name}"`);
        return f(...n.args.map(x => evalNode(x, ctx, rolls, mode)));
      }
    }
    throw new Error('Ungültiger Ausdruck');
  }

  /* Intervall-Arithmetik für exakte Minimum/Maximum-Werte */
  function evalRange(n, ctx) {
    switch (n.k) {
      case 'num': return [n.v, n.v];
      case 'var': { const v = getVar(ctx, n.name); return [v, v]; }
      case 'dice': return [n.n, n.n * n.s];
      case 'perlevel': {
        const lv = getVar(ctx, 'level');
        if (n.a.k === 'dice') return [n.a.n * lv, n.a.n * lv * n.a.s];
        const r = evalRange(n.a, ctx);
        return [Math.min(r[0] * lv, r[1] * lv), Math.max(r[0] * lv, r[1] * lv)];
      }
      case 'neg': { const r = evalRange(n.a, ctx); return [-r[1], -r[0]]; }
      case 'bin': {
        const a = evalRange(n.a, ctx), b = evalRange(n.b, ctx);
        if (n.op === '+') return [a[0] + b[0], a[1] + b[1]];
        if (n.op === '-') return [a[0] - b[1], a[1] - b[0]];
        const c = n.op === '*'
          ? [a[0] * b[0], a[0] * b[1], a[1] * b[0], a[1] * b[1]]
          : [a[0] / b[0], a[0] / b[1], a[1] / b[0], a[1] / b[1]];
        return [Math.min(...c), Math.max(...c)];
      }
      case 'fn': {
        const rs = n.args.map(x => evalRange(x, ctx));
        if (n.name === 'min') return [Math.min(...rs.map(r => r[0])), Math.min(...rs.map(r => r[1]))];
        if (n.name === 'max') return [Math.max(...rs.map(r => r[0])), Math.max(...rs.map(r => r[1]))];
        if (n.name === 'abs') {
          const r = rs[0];
          if (r[0] >= 0) return r;
          if (r[1] <= 0) return [-r[1], -r[0]];
          return [0, Math.max(-r[0], r[1])];
        }
        const f = FNS[n.name];
        if (!f) throw new Error(`Unbekannte Funktion "${n.name}"`);
        return [f(rs[0][0]), f(rs[0][1])];
      }
    }
    throw new Error('Ungültiger Ausdruck');
  }

  /* ---------- Öffentliche API --------------------------------------- */
  const cache = new Map();
  function compile(expr) {
    const key = String(expr);
    let ast = cache.get(key);
    if (!ast) { ast = parse(key); cache.set(key, ast); }
    return ast;
  }

  /** Würfelt und liefert Details: { total, rolls:[{sides, results}], text } */
  function roll(expr, ctx) {
    ctx = ctx || {};
    if (typeof expr === 'number') return { total: Math.floor(expr), rolls: [], text: String(expr) };
    const rolls = [];
    const total = Math.floor(evalNode(compile(expr), ctx, rolls, 'roll'));
    const detail = rolls.map(r => `W${r.sides}[${r.results.join(',')}]`).join(' ');
    return { total, rolls, text: `${expr}${detail ? ': ' + detail : ''} = ${total}` };
  }

  /** rollDice("2d6+1") → Zahl */
  function rollDice(expr, ctx) { return roll(expr, ctx).total; }

  /** Exakter Wertebereich { min, max } eines Ausdrucks */
  function range(expr, ctx) {
    const r = evalRange(compile(expr), ctx || {});
    return { min: Math.floor(r[0]), max: Math.floor(r[1]) };
  }

  /** Erwartungswert (ohne Abrundung) */
  function average(expr, ctx) { return evalNode(compile(expr), ctx || {}, [], 'avg'); }

  function isValid(expr, ctx) {
    try { evalRange(compile(expr), ctx || { level: 1 }); return true; } catch (e) { return false; }
  }

  /** Erstes Würfelmuster aus einem Effekt-String wie "heal_1d6+1" ziehen */
  function extract(str) {
    const m = /(\d*d\d+(?:[+-]\d+)?)/i.exec(String(str));
    return m ? m[1] : null;
  }

  BF.RNG = RNG;
  BF.Dice = { tokenize, parse: compile, roll, rollDice, range, average, isValid, extract };
  BF.rollDice = rollDice;
  if (typeof window !== 'undefined') window.rollDice = rollDice;
})(globalThis.BF = globalThis.BF || {});
