/* =====================================================================
 * scene_combat.js — COMBAT_SCREEN (JRPG-Kampfbildschirm)
 * ---------------------------------------------------------------------
 * Layout: Gegner oben/links, Helden rechts, Befehlsmenü unten links,
 * Party-Statusfenster unten rechts, Kampftext oben.
 * Eingabephase: Befehl + Ziel für jeden handlungsfähigen Helden
 * (B = zurück zum vorherigen Helden). Ausführungsphase: die Kampf-
 * Engine liefert Ereignisse, die hier zeitlich abgespielt werden.
 * ===================================================================== */
(function (BF) {
  'use strict';
  const G = BF.GFX, P = BF.PAL, R = BF.Rules, S = BF.State, UI = BF.UI;
  const Game = BF.Game;
  const sfx = id => BF.Audio.sfx(id);

  const BACKDROP = {
    plains: ['t_grass', 't_grass'], forest: ['t_forest', 't_grass'], hills: ['t_hills', 't_grass'],
    swamp: ['t_swamp', 't_swamp'], desert: ['t_desert', 't_desert'], dungeon: ['t_dwall', 't_dfloor'],
    town: ['t_twall', 't_cobble'], arena: ['t_twall', 't_cobble'], overworld: ['t_grass', 't_grass']
  };
  const FX_COLORS = { fire: '#F87858', bolt: '#FCFCFC', light: '#F8D878', sleep: '#9878F8', buff: '#3CBCFC', missile: '#D8B8F8', heal: '#B8F8B8' };

  class Combat extends UI.Layered {
    constructor(enemies, env, onEnd) {
      super();
      this.mode = BF.MODES.COMBAT;
      this.enemies = enemies;
      this.env = env || {};
      this.onEnd = onEnd;
      this.party = S.party;
      this.engine = new BF.CombatEngine(this.party, enemies, Object.assign({
        xpMult: S.options.xpMult,
        treasureXP: S.options.treasureXP,
        showDice: S.options.showDice,
        partyMove: S.partyMove(),
        inventory: { has: n => S.has(n), remove: (n, q) => S.remove(n, q) }
      }, this.env));
      this.log = [];
      this.topMsg = '';
      this.phase = 'intro';
      this.evq = null;
      this.evWait = 0;
      this.fx = [];                         // laufende Effekte
      this.dispHp = new Map(this.party.map(h => [h, h.hp]));
      this.gone = new Map();                // Gegner → {how, t}
      this.blink = new Map();               // Kämpfer → ms
      this.flashTint = new Map();           // Held → {variant, ms}
      this.actor = null;
      this.inputIdx = -1;
      this.introT = 0;
      this.layoutEnemies();
    }

    enter() {
      BF.Audio.play(this.env.boss ? 'boss' : 'battle');
      sfx('encounter');
      Game.flash('#FCFCFC', 4);
    }

    /* ---------------- Layout ---------------- */
    scaleOf(m) { return (m.boss || m.info.large) ? 3 : 2; }
    layoutEnemies() {
      const rows = [];
      let cur = [], w = 0;
      this.enemies.forEach(m => {
        const sw = 16 * this.scaleOf(m) + 6;
        if (w + sw > 168 && cur.length) { rows.push(cur); cur = []; w = 0; }
        cur.push(m); w += sw;
      });
      if (cur.length) rows.push(cur);
      const rowH = rows.map(r => Math.max(...r.map(m => 16 * this.scaleOf(m))) + 4);
      const total = rowH.reduce((a, b) => a + b, 0);
      let y = 44 + Math.max(0, Math.floor((104 - total) / 2));
      rows.forEach((r, ri) => {
        const rw = r.reduce((s, m) => s + 16 * this.scaleOf(m) + 6, 0) - 6;
        let x = 4 + Math.floor((172 - rw) / 2);
        r.forEach(m => {
          const sz = 16 * this.scaleOf(m);
          m.pos = { x, y: y + rowH[ri] - 4 - sz, s: this.scaleOf(m), sz };
          x += sz + 6;
        });
        y += rowH[ri];
      });
    }
    heroPos(i) {
      const h = this.party[i];
      const active = (this.phase === 'input' && i === this.inputIdx) || this.actor === h;
      return { x: active ? 188 : 204, y: 50 + i * 24 };
    }

    /* ---------------- Ereignisse abspielen ---------------- */
    play(events, done) {
      this.evq = (events || []).slice();
      this.evDone = done;
      this.evWait = 0;
    }
    msgDelay() { return [0, 1000, 700, 450][S.options.textSpeed || 2] || 700; }
    pushLog(text) {
      this.log.push(text);
      if (this.log.length > 3) this.log.shift();
    }
    applyEvent(e) {
      switch (e.t) {
        case 'msg': this.pushLog(e.text); return this.msgDelay() * (e.dice ? 0.6 : 1);
        case 'sfx': sfx(e.id); return 0;
        case 'actor':
          this.actor = e.who;
          this.log = [];
          if (e.who.isMonster) this.blink.set(e.who, 180);
          return 120;
        case 'hitEnemy': this.blink.set(e.mon, 320); return 0;
        case 'hitHero': Game.shake(8); this.flashTint.set(e.hero, { variant: 'red', ms: 260 }); return 0;
        case 'heal': this.flashTint.set(e.who, { variant: 'white', ms: 300 }); return 0;
        case 'hp': this.dispHp.set(e.who, e.hp); return 0;
        case 'enemyGone': this.gone.set(e.mon, { how: e.how, t: 0 }); return 250;
        case 'heroDown': return 200;
        case 'fx': Game.flash(FX_COLORS[e.kind] || '#fff', e.kind === 'fire' ? 8 : 5); return 150;
      }
      return 0;
    }
    updateEvents(dt) {
      if (!this.evq) return;
      if (this.evWait > 0) {
        this.evWait -= dt * (BF.Input.held.a ? 3 : 1);
        return;
      }
      while (this.evq.length) {
        const wait = this.applyEvent(this.evq.shift());
        if (wait > 0) { this.evWait = wait; return; }
      }
      const cb = this.evDone;
      this.evq = null; this.evDone = null;
      if (cb) cb();
    }

    /* ---------------- Ablauf ---------------- */
    update(dt) {
      this.updateWidgets(dt);
      [this.blink, this.flashTint].forEach(map => map.forEach((v, k) => {
        if (typeof v === 'number') { if (v - dt <= 0) map.delete(k); else map.set(k, v - dt); }
        else { v.ms -= dt; if (v.ms <= 0) map.delete(k); }
      }));
      this.gone.forEach(g => { g.t += dt; });
      if (this.phase === 'intro') {
        this.introT += dt;
        if (this.introT > 450) {
          this.phase = 'start';
          const ev = this.engine.start();
          if (this.env.dark) ev.push({ t: 'msg', text: 'Dunkelheit! Ohne Dunkelsicht: -4 auf Angriffe.' });
          this.play(ev, () => this.afterStart());
        }
        return;
      }
      this.updateEvents(dt);
    }
    afterStart() {
      if (this.engine.result) { this.finish(); return; }
      if (this.engine.surprise.party) this.execRound();
      else this.beginInput();
    }
    beginInput() {
      this.phase = 'input';
      this.actor = null;
      this.party.forEach(h => { h.cmd = null; });
      this.nextInput(0);
    }
    nextInput(from) {
      this.clearWidgets();
      for (let i = from; i < this.party.length; i++) {
        if (this.engine.heroCanAct(this.party[i])) {
          this.inputIdx = i;
          this.openCommands();
          return;
        }
      }
      this.inputIdx = -1;
      this.execRound();
    }
    prevInput() {
      for (let i = this.inputIdx - 1; i >= 0; i--) {
        if (this.engine.heroCanAct(this.party[i])) {
          this.party[i].cmd = null;
          this.inputIdx = i;
          this.clearWidgets();
          this.openCommands();
          return;
        }
      }
      sfx('error');
      this.openCommands();
    }
    setCmd(cmd) {
      this.party[this.inputIdx].cmd = cmd;
      this.nextInput(this.inputIdx + 1);
    }

    openCommands() {
      const h = this.party[this.inputIdx];
      this.topMsg = `${h.name}: Was tun?`;
      const cmds = this.engine.commandsFor(h);
      const m = new UI.Menu({
        x: 0, y: 148, w: 100, h: 92, rows: 8, lineH: 10,
        items: cmds.map(c => ({ label: c.label, value: c.id, enabled: c.enabled !== false })),
        onSelect: it => this.command(it.value),
        onCancel: () => { this.clearWidgets(); this.prevInput(); }
      });
      this.push(m);
    }
    command(id) {
      const h = this.party[this.inputIdx];
      if (id === 'attack') {
        this.selectEnemy(t => t && this.setCmd({ type: 'attack', target: t }), {});
      } else if (id === 'magic') this.spellMenu(h);
      else if (id === 'item') this.itemMenu(h);
      else if (id === 'defend') this.setCmd({ type: 'defend' });
      else if (id === 'turn') this.setCmd({ type: 'turn' });
      else if (id === 'hide') this.setCmd({ type: 'hide' });
      else if (id === 'flee') this.setCmd({ type: 'flee' });
    }
    spellMenu(h) {
      const spells = this.engine.combatSpells(h);
      const slots = R.spellSlots(h);
      const m = new UI.Menu({
        x: 40, y: 92, w: 216, rows: Math.min(8, spells.length), title: 'Zauber',
        items: spells.map(s => ({
          label: BF.tr('spell', s.def.name), value: s,
          right: `${s.level}:${R.slotsLeft(h, s.level)}/${slots[s.level - 1] || 0}`,
          enabled: R.slotsLeft(h, s.level) > 0
        })),
        onCancel: () => this.pop(m),
        onSelect: it => {
          const sp = it.value;
          const tgt = BF.Spells.combatTarget(sp.def);
          const done = target => { if (target === null) return; this.setCmd({ type: 'spell', spell: sp, target }); };
          if (tgt === 'enemy') this.selectEnemy(t => t && done(t), {});
          else if (tgt === 'group') this.selectEnemy(t => t && done(t), { group: true });
          else if (tgt === 'ally') this.selectHero(t => t && done(t));
          else done(undefined);
        }
      });
      this.push(m);
    }
    itemMenu(h) {
      const items = this.engine.combatItems();
      const m = new UI.Menu({
        x: 64, y: 110, w: 192, rows: items.length, title: 'Gegenstand',
        items: items.map(i => ({ label: BF.tr('item', i.name), value: i, right: S.count(i.name) })),
        onCancel: () => this.pop(m),
        onSelect: it => {
          const itm = it.value;
          if (itm.target === 'ally') this.selectHero(t => t && this.setCmd({ type: 'item', item: itm.name, target: t }));
          else this.selectEnemy(t => t && this.setCmd({ type: 'item', item: itm.name, target: t }), {});
        }
      });
      this.push(m);
    }

    /** Zielauswahl Gegner (Cursor auf den Sprites) */
    selectEnemy(cb, opts) {
      const list = this.engine.activeEnemies().slice().sort((a, b) => (a.pos.y - b.pos.y) || (a.pos.x - b.pos.x));
      if (!list.length) return;
      let i = 0;
      const prevMsg = this.topMsg;
      const panel = new UI.Panel({
        isTarget: true,
        onKey: btn => {
          if (btn === 'left' || btn === 'up') { i = (i - 1 + list.length) % list.length; sfx('cursor'); }
          else if (btn === 'right' || btn === 'down') { i = (i + 1) % list.length; sfx('cursor'); }
          else if (btn === 'a') { sfx('confirm'); this.pop(panel); this.topMsg = prevMsg; cb(list[i]); }
          else if (btn === 'b') { sfx('cancel'); this.pop(panel); this.topMsg = prevMsg; cb(null); }
        },
        onDraw: (ctx, t) => {
          const sel = list[i];
          const group = opts.group ? list.filter(m => m.name === sel.name) : [sel];
          if (Math.floor(t / 200) % 2 === 0) {
            group.forEach(m => G.text(ctx, BF.Font.CURSOR, m.pos.x - 8, m.pos.y + m.pos.sz / 2 - 4, P.white));
          }
          this.topMsg = opts.group ? `Ziel: alle ${BF.T.monsterPl[sel.name] || sel.display}` : `Ziel: ${sel.label}`;
        }
      });
      this.push(panel);
    }
    /** Zielauswahl Held */
    selectHero(cb) {
      const list = this.party.filter(h => R.isAlive(h));
      let i = Math.max(0, list.indexOf(this.party[this.inputIdx]));
      const prevMsg = this.topMsg;
      const panel = new UI.Panel({
        onKey: btn => {
          if (btn === 'up' || btn === 'left') { i = (i - 1 + list.length) % list.length; sfx('cursor'); }
          else if (btn === 'down' || btn === 'right') { i = (i + 1) % list.length; sfx('cursor'); }
          else if (btn === 'a') { sfx('confirm'); this.pop(panel); this.topMsg = prevMsg; cb(list[i]); }
          else if (btn === 'b') { sfx('cancel'); this.pop(panel); this.topMsg = prevMsg; cb(null); }
        },
        onDraw: (ctx, t) => {
          const idx = this.party.indexOf(list[i]);
          const p = this.heroPos(idx);
          if (Math.floor(t / 200) % 2 === 0) G.text(ctx, BF.Font.CURSOR, p.x - 9, p.y + 4, P.white);
          this.topMsg = `Für ${list[i].name} (TP ${list[i].hp}/${list[i].maxHp})`;
        }
      });
      this.push(panel);
    }

    execRound() {
      this.clearWidgets();
      this.phase = 'exec';
      this.inputIdx = -1;
      this.topMsg = '';
      this.log = [];
      this.play(this.engine.beginRound(), () => this.stepLoop());
    }
    stepLoop() {
      const ev = this.engine.step();
      if (ev === null) { this.play(this.engine.endRound(), () => this.afterRound()); return; }
      this.play(ev, () => this.stepLoop());
    }
    afterRound() {
      this.actor = null;
      if (this.engine.result) this.finish();
      else this.beginInput();
    }

    finish() {
      this.phase = 'end';
      this.actor = null;
      const res = this.engine.result;
      if (res === 'victory') {
        BF.Audio.play('victory');
        const r = this.engine.rewards();
        S.addGold(r.gold);
        S.data.stats.kills += r.kills || 0;
        this.play(r.ev, () => {
          this.party.forEach(h => this.dispHp.set(h, h.hp));
          this.waitKey(() => this.end('victory'));
        });
      } else if (res === 'fled') {
        this.play([{ t: 'msg', text: 'Ihr seid entkommen.' }], () => this.end('fled'));
      } else {
        BF.Audio.stop();
        this.play([{ t: 'sfx', id: 'death' }, { t: 'msg', text: 'Die ganze Gruppe ist gefallen ...' }], () => this.waitKey(() => this.end('defeat')));
      }
    }
    waitKey(cb) {
      const panel = new UI.Panel({
        onKey: btn => { if (btn === 'a' || btn === 'b') { this.pop(panel); cb(); } },
        onDraw: (ctx, t) => { if (Math.floor(t / 300) % 2) G.text(ctx, BF.Font.ARROW_DOWN, 240, 33, P.white); }
      });
      this.push(panel);
    }
    end(result) {
      this.engine.cleanup();
      if (result === 'defeat') {
        Game.pop(this);
        if (this.onEnd) this.onEnd(result, { rounds: this.engine.round });
        return;
      }
      Game.fade(() => {
        Game.pop(this);
        if (this.onEnd) this.onEnd(result, { rounds: this.engine.round });
      }, 0.15);
    }

    key(btn, raw) {
      this.keyWidgets(btn, raw);
    }

    /* ---------------- Zeichnen ---------------- */
    draw(ctx, t) {
      G.rect(ctx, 0, 0, 256, 240, P.black);
      // Hintergrundstreifen
      const bd = BACKDROP[this.env.backdrop] || BACKDROP.plains;
      const isIn = this.env.backdrop === 'dungeon' || this.env.backdrop === 'arena' || this.env.backdrop === 'town';
      for (let x = 0; x < 256; x += 16) {
        if (!isIn) G.rect(ctx, x, 0, 16, 12, this.env.daylight === false && !this.env.dungeon ? '#000040' : '#3CBCFC');
        G.draw(ctx, bd[0], x, isIn ? 0 : 12, { variant: this.env.dark ? 'dark' : '' });
        if (isIn) G.draw(ctx, bd[0], x, 16, { variant: this.env.dark ? 'dark' : '' });
        G.draw(ctx, bd[1], x, isIn ? 32 : 28, { variant: 'dark' });
      }
      G.rect(ctx, 0, 40, 256, 2, P.dgray);
      const intro = this.phase === 'intro' ? Math.min(1, this.introT / 450) : 1;
      // Gegner
      this.enemies.forEach(m => {
        const g = this.gone.get(m);
        let alpha, dropout = 0, dx = 0;
        if (g) {
          if (g.how === 'flee') dx = -g.t * 0.4;
          else if (g.how === 'charm') { if (g.t > 600) return; alpha = 1 - g.t / 600; }
          else dropout = Math.min(1, g.t / 500);
          if (dropout >= 1 || dx < -200) return;
        } else if (!(m.hp > 0)) return;
        const bl = this.blink.get(m);
        const variant = bl && Math.floor(bl / 60) % 2 === 0 ? 'white' : (m.cs.charmed ? 'red' : '');
        const x = m.pos.x - (1 - intro) * 180 + dx;
        const opts = { scale: m.pos.s, variant, dropout, alpha };
        BF.Sprites.drawMonster(ctx, m, x, m.pos.y, opts);
        if (!g) {
          const tag = m.cs.asleep > 0 ? 'Zz' : m.cs.held > 0 ? 'Halt' : m.cs.webbed ? 'Netz' : m.cs.blinded ? 'Blind' : m.cs.burning ? 'Feuer' : '';
          if (tag) G.textShadow(ctx, tag, x + m.pos.sz / 2 - G.textW(tag) / 2, m.pos.y - 9, P.gold);
        }
      });
      // Helden
      this.party.forEach((h, i) => {
        const p = this.heroPos(i);
        const tint = this.flashTint.get(h);
        let variant = tint && Math.floor(tint.ms / 60) % 2 === 0 ? tint.variant : '';
        if (R.isAlive(h) && h.cs.paralyzed > 0) variant = 'gray';
        const alpha = h.cs.invisible ? 0.4 : (h.cs.hidden ? 0.6 : 1);
        BF.Sprites.drawHero(ctx, h, p.x, p.y, { flip: true, variant, alpha });
        if (h.cs.mirror > 0) G.text(ctx, '×' + h.cs.mirror, p.x + 16, p.y + 4, P.lilac);
      });
      // Kampftext oben
      if (this.log.length || this.topMsg) {
        G.window(ctx, 0, 0, 256, 44);
        const lines = this.log.length ? this.log : [this.topMsg];
        lines.forEach((l, i) => G.text(ctx, l.slice(0, 40), 8, 7 + i * 10, P.white));
      }
      // Unten links: Gegnerliste (außerhalb der Befehlseingabe)
      const menuOpen = this.widgets.some(w => w instanceof UI.Menu && w.x === 0);
      if (!menuOpen) {
        G.window(ctx, 0, 148, 100, 92);
        const groups = [];
        this.enemies.filter(m => this.engine.monActive(m)).forEach(m => {
          const g = groups.find(x => x.display === m.display);
          if (g) g.n++; else groups.push({ display: m.display, n: 1 });
        });
        groups.slice(0, 7).forEach((g, i) => {
          G.text(ctx, g.display.slice(0, 11), 8, 155 + i * 11, P.white);
          G.textRight(ctx, String(g.n), 92, 155 + i * 11, P.lgray);
        });
      }
      // Unten rechts: Party-Status
      G.window(ctx, 100, 148, 156, 92);
      this.party.forEach((h, i) => {
        const y = 155 + i * 21;
        const active = (this.phase === 'input' && i === this.inputIdx) || this.actor === h;
        const hp = this.dispHp.has(h) ? this.dispHp.get(h) : h.hp;
        const tmp = Object.assign({}, h, { hp });
        const col = UI.hpColor(tmp);
        G.text(ctx, h.name, 108, y, active ? P.gold : P.white);
        G.textRight(ctx, `${BF.T.clsShort[h.cls]}${h.level}`, 248, y, P.lgray);
        G.text(ctx, `TP${String(hp).padStart(3)}/${h.maxHp}`, 108, y + 9, col);
        G.bar(ctx, 186, y + 11, 30, 4, hp / h.maxHp, col === P.white ? P.lgreen : col);
        const tag = h.status.dead ? 'TOT' : h.cs.paralyzed > 0 ? 'GEL' : h.cs.hidden ? 'VER' : h.cs.blessed > 0 ? 'SEG' : '';
        if (tag) G.textRight(ctx, tag, 248, y + 9, h.status.dead ? P.bred : P.sky);
      });
      this.drawWidgets(ctx);
    }
  }

  BF.Scenes.Combat = Combat;
})(globalThis.BF = globalThis.BF || {});
