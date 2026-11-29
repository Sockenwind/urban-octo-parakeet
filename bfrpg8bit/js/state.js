/* =====================================================================
 * state.js — Spielstand: Gruppe, Gepäck, Gold, Zeit, Licht, Vorräte,
 *            Kartenänderungen, Speichern/Laden (localStorage)
 * ---------------------------------------------------------------------
 * Vereinfachung: Das Gruppengepäck (Fackeln, Rationen, Tränke …) und
 * die Münzen werden für die Traglast gleichmäßig auf alle lebenden
 * Helden verteilt; Waffen/Rüstungen zählen beim jeweiligen Träger.
 * Geld wird intern in Kupfermünzen (1 GM = 100 KM) gespeichert, damit
 * Preise wie 0,16 GM (Fackel) exakt bleiben.
 * ===================================================================== */
(function (BF) {
  'use strict';
  const R = BF.Rules;
  const RNG = BF.RNG;
  const Dice = BF.Dice;
  const EXT = BF.EXT;

  const SAVE_KEY = 'bfrpg8bit_save_v1';
  const OPT_KEY = 'bfrpg8bit_options_v1';
  const RATION = 'Rations (7 days)';
  const WATERSKIN = 'Waterskin';

  const DEFAULT_OPTIONS = {
    music: true,
    sfx: true,
    xpMult: 5,          // Demo-Standard; 1 = BFRPG-Standard
    treasureXP: true,   // 1 GM Schatz = 1 EP (klassische Old-School-Regel, optional)
    showDice: false,    // Würfelwürfe im Kampf anzeigen
    textSpeed: 2,       // 1 langsam … 3 schnell
    autoTorch: true     // erloschene Fackel automatisch ersetzen
  };

  function storage() {
    try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
  }

  function fmtGold(cp) {
    const sign = cp < 0 ? '-' : '';
    cp = Math.abs(Math.round(cp));
    if (cp % 100 === 0) return `${sign}${cp / 100} GM`;
    return `${sign}${(cp / 100).toFixed(2).replace('.', ',')} GM`;
  }
  const toCp = gp => Math.round(gp * 100);

  const S = {
    data: null,
    options: Object.assign({}, DEFAULT_OPTIONS),

    /* ---------------- Neues Spiel ---------------- */
    newGame(party, opts) {
      opts = opts || {};
      this.data = {
        version: 1,
        party,
        pack: {},
        goldCp: toCp(opts.gold || 0),
        food: 0,
        water: 0,
        waterskins: 0,
        turns: 6 * 8 * 1,            // Tag 1, 08:00 Uhr
        stepAcc: 0,
        light: null,
        loc: { map: 'town', x: 0, y: 0 },
        mods: {},
        explored: {},
        flags: {},
        stats: { battles: 0, kills: 0, steps: 0 }
      };
      const pack = opts.pack || {};
      Object.keys(pack).forEach(k => this.add(k, pack[k]));
      return this.data;
    },

    get party() { return this.data ? this.data.party : []; },
    living() { return this.party.filter(R.isAlive); },
    flag(k, v) {
      if (v === undefined) return this.data.flags[k];
      this.data.flags[k] = v;
      return v;
    },

    /* ---------------- Geld ---------------- */
    gold() { return this.data.goldCp / 100; },
    goldText() { return fmtGold(this.data.goldCp); },
    fmtGold(gp) { return fmtGold(toCp(gp)); },
    canAfford(gp) { return this.data.goldCp >= toCp(gp); },
    spend(gp) {
      const c = toCp(gp);
      if (this.data.goldCp < c) return false;
      this.data.goldCp -= c;
      return true;
    },
    addGold(gp) { this.data.goldCp += toCp(gp); },

    /* ---------------- Gepäck ---------------- */
    count(name) {
      if (name === RATION) return Math.floor(this.data.food / 7);
      if (name === WATERSKIN) return this.data.waterskins;
      return this.data.pack[name] || 0;
    },
    has(name, n) { return this.count(name) >= (n || 1); },
    add(name, n) {
      n = n === undefined ? 1 : n;
      if (name === RATION) { this.data.food += 7 * n; return; }
      if (name === WATERSKIN) { this.data.waterskins += n; this.data.water += n; return; }
      this.data.pack[name] = (this.data.pack[name] || 0) + n;
    },
    remove(name, n) {
      n = n === undefined ? 1 : n;
      if (name === RATION) { if (this.data.food < 7 * n) return false; this.data.food -= 7 * n; return true; }
      if (name === WATERSKIN) {
        if (this.data.waterskins < n) return false;
        this.data.waterskins -= n;
        this.data.water = Math.min(this.data.water, this.data.waterskins);
        return true;
      }
      if ((this.data.pack[name] || 0) < n) return false;
      this.data.pack[name] -= n;
      if (this.data.pack[name] <= 0) delete this.data.pack[name];
      return true;
    },
    /** Gepäckliste: [{name, qty, def}] — alphabetisch nach deutschem Namen */
    packList() {
      return Object.keys(this.data.pack)
        .filter(k => this.data.pack[k] > 0)
        .map(k => ({ name: k, qty: this.data.pack[k], def: R.itemDef(k) }))
        .sort((a, b) => BF.tr('item', a.name).localeCompare(BF.tr('item', b.name)));
    },
    packWeight() {
      let w = 0;
      Object.keys(this.data.pack).forEach(k => {
        const d = R.itemDef(k);
        if (d) w += d.weight * this.data.pack[k];
      });
      w += this.data.food * 2;                // 14 Pfund je 7 Tage
      w += this.data.waterskins * 2;
      return Math.round(w * 10) / 10;
    },
    coinWeight() { return Math.round(this.gold() / EXT.coinsPerPound * 10) / 10; },
    packShare() {
      const n = Math.max(1, this.living().length);
      return (this.packWeight() + this.coinWeight()) / n;
    },
    enc(hero) { return R.encumbrance(hero, R.isAlive(hero) ? this.packShare() : 0); },
    partyMove() {
      const alive = this.living();
      if (!alive.length) return 0;
      return Math.min(...alive.map(h => this.enc(h).move));
    },
    /** Erkundung: 3 × Rundenbewegung pro Turn, 1 Feld = 10' */
    stepsPerTurn() { return Math.max(1, Math.floor(this.partyMove() * 3 / 10)); },

    /* ---------------- Zeit ---------------- */
    day() { return Math.floor(this.data.turns / EXT.turnsPerDay) + 1; },
    clock() {
      const t = this.data.turns % EXT.turnsPerDay;
      const h = Math.floor(t / 6), m = (t % 6) * 10;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    },
    isDaylight() {
      const h = Math.floor((this.data.turns % EXT.turnsPerDay) / 6);
      return h >= 6 && h < 20;
    },

    /**
     * Lässt n Turns vergehen. ctx: { dungeon: bool (Licht brennt),
     * inn: bool (Verpflegung inklusive), bedRest: bool (2 TP/Tag) }.
     * Liefert Meldungen (Licht erlischt, Hunger, Heilung …).
     */
    advanceTurns(n, ctx) {
      ctx = ctx || {};
      const msgs = [];
      const before = this.data.turns;
      this.data.turns += n;
      if (ctx.dungeon) this.burnLight(n, msgs);
      const daysPassed = Math.floor(this.data.turns / EXT.turnsPerDay) - Math.floor(before / EXT.turnsPerDay);
      for (let i = 0; i < daysPassed; i++) this.dayPasses(msgs, ctx);
      return msgs;
    },

    /** Ein voller Tag: Rationen & Wasser verbrauchen, natürliche Heilung */
    dayPasses(msgs, ctx) {
      ctx = ctx || {};
      const alive = this.living();
      if (!alive.length) return;
      const need = alive.length;
      let fed = true;
      if (!ctx.inn) {
        if (this.data.food >= need) this.data.food -= need;
        else { this.data.food = 0; fed = false; msgs.push('Die Rationen sind aufgebraucht!'); }
        if (this.data.water >= need) this.data.water -= need;
        else { this.data.water = 0; fed = false; msgs.push('Das Wasser ist ausgegangen!'); }
      }
      if (!fed) {
        alive.forEach(h => { if (h.hp > 1) h.hp -= 1; });
        msgs.push('Hunger und Durst: -1 TP, keine Heilung.');
        return;
      }
      const heal = ctx.bedRest ? 2 : 1;
      alive.forEach(h => {
        if (!h.status.diseased) h.hp = Math.min(h.maxHp, h.hp + heal);
      });
    },

    refillWater() { this.data.water = this.data.waterskins; },

    /* ---------------- Licht ---------------- */
    lightActive() { return !!(this.data.light && this.data.light.turns > 0); },
    lightText() {
      const l = this.data.light;
      if (!l || l.turns <= 0) return 'Kein Licht';
      const name = { torch: 'Fackel', lantern: 'Laterne', spell: 'Licht' }[l.kind];
      return `${name} ${l.turns}T`;
    },
    /** Entzündet eine Lichtquelle. Liefert Meldung oder null bei Fehlschlag. */
    lightSource(kind, level) {
      if (kind === 'torch') {
        if (!this.remove('Torch', 1)) return null;
        const t = Dice.rollDice('1d4+4');
        this.data.light = { kind, turns: t, max: t };
        return `Fackel entzündet (${t} Turns).`;
      }
      if (kind === 'lantern') {
        if (!this.has('Lantern') || !this.remove('Oil Flask', 1)) return null;
        const t = Dice.rollDice('18+1d6');
        this.data.light = { kind, turns: t, max: t };
        return `Laterne mit Öl gefüllt (${t} Turns).`;
      }
      if (kind === 'spell') {
        const t = Dice.rollDice('6+1/level', { level: level || 1 });
        this.data.light = { kind, turns: t, max: t };
        return `Magisches Licht erstrahlt (${t} Turns).`;
      }
      return null;
    },
    burnLight(n, msgs) {
      const l = this.data.light;
      if (!l || l.turns <= 0) return;
      l.turns -= n;
      if (l.turns > 0) return;
      const what = { torch: 'Die Fackel erlischt!', lantern: 'Das Öl der Laterne ist verbraucht!', spell: 'Das magische Licht verblasst.' }[l.kind];
      msgs.push(what);
      this.data.light = null;
      if (this.options.autoTorch) {
        let m = null;
        if (l.kind === 'lantern') m = this.lightSource('lantern');
        if (!m) m = this.lightSource('torch');
        if (m) msgs.push(m + ` (${this.count('Torch')} Fackeln übrig)`);
        else msgs.push('Keine Lichtquelle mehr! Es wird dunkel ...');
      }
    },

    /* ---------------- Kartenzustand ---------------- */
    tileMod(mapId, x, y) {
      const m = this.data.mods[mapId];
      return m ? m[x + ',' + y] : undefined;
    },
    setTileMod(mapId, x, y, ch) {
      (this.data.mods[mapId] = this.data.mods[mapId] || {})[x + ',' + y] = ch;
    },
    explored(mapId, w, h) {
      let e = this.data.explored[mapId];
      if (!e || e.length !== w * h) {
        e = this.data.explored[mapId] = new Array(w * h).fill(0);
      }
      return e;
    },

    /* ---------------- Speichern / Laden ---------------- */
    serialize() {
      return JSON.stringify(this.data, (k, v) => {
        if (k === 'cs' || k === 'cmd') return undefined;           // flüchtige Kampfdaten
        if (k === 'explored' && v && typeof v === 'object') {
          const out = {};
          Object.keys(v).forEach(id => { out[id] = v[id].join(''); });
          return out;
        }
        return v;
      });
    },
    deserialize(str) {
      const d = JSON.parse(str);
      if (!d || d.version !== 1) throw new Error('Inkompatibler Spielstand');
      Object.keys(d.explored || {}).forEach(id => {
        d.explored[id] = String(d.explored[id]).split('').map(Number);
      });
      d.party.forEach(h => { h.cs = {}; h.status = h.status || { dead: false }; });
      this.data = d;
      return d;
    },
    save() {
      const st = storage();
      if (!st || !this.data) return false;
      try { st.setItem(SAVE_KEY, this.serialize()); return true; } catch (e) { return false; }
    },
    hasSave() {
      const st = storage();
      return !!(st && st.getItem(SAVE_KEY));
    },
    load() {
      const st = storage();
      if (!st) return false;
      const raw = st.getItem(SAVE_KEY);
      if (!raw) return false;
      try { this.deserialize(raw); return true; } catch (e) { console.warn(e); return false; }
    },
    deleteSave() { const st = storage(); if (st) st.removeItem(SAVE_KEY); },
    loadOptions() {
      const st = storage();
      try {
        const o = st && JSON.parse(st.getItem(OPT_KEY) || 'null');
        if (o) this.options = Object.assign({}, DEFAULT_OPTIONS, o);
      } catch (e) { /* Standardwerte */ }
      return this.options;
    },
    saveOptions() {
      const st = storage();
      if (st) try { st.setItem(OPT_KEY, JSON.stringify(this.options)); } catch (e) { /* voll */ }
    },

    /* ---------------- Gruppenerstellung ---------------- */
    /**
     * Kauft vom Startgold (3W6×10 GM) eine passende Grundausrüstung.
     * Liefert { spent, bought: [Namen], items: {name: qty} }.
     */
    buyStarterKit(hero, gold) {
      const kits = {
        'Fighter':            { weapon: ['Longsword', 'Battle Axe', 'Shortsword', 'Hand Axe', 'Dagger'], armor: ['Chain Mail', 'Leather Armor'], shield: true },
        'Cleric':             { weapon: ['Mace', 'Warhammer', 'Sling'], armor: ['Chain Mail', 'Leather Armor'], shield: true },
        'Magic-User':         { weapon: ['Dagger', 'Walking Staff'], armor: [], shield: false },
        'Thief':              { weapon: ['Shortsword', 'Dagger'], armor: ['Leather Armor'], shield: false, items: ["Thieves' Picks"] },
        'Fighter/Magic-User': { weapon: ['Longsword', 'Shortsword', 'Dagger'], armor: ['Leather Armor'], shield: false },
        'Magic-User/Thief':   { weapon: ['Shortsword', 'Dagger'], armor: ['Leather Armor'], shield: false, items: ["Thieves' Picks"] }
      };
      const kit = kits[hero.cls];
      let left = gold;
      const bought = [];
      const items = {};
      const buy = (name, price) => {
        if (left + 1e-9 < price) return false;
        left = Math.round((left - price) * 100) / 100;
        bought.push(name);
        return true;
      };
      const wantsShield = kit.shield && R.canUseShield(hero, null).ok;
      const usable = kit.weapon.filter(w => R.canUseWeapon(hero, w).ok);
      const pref = wantsShield ? usable.filter(w => !R.isTwoHanded(hero, R.weapon(w))).concat(usable) : usable;
      for (const w of pref) { if (buy(w, R.weapon(w).price)) { hero.equip.weapon = w; break; } }
      for (const a of kit.armor) {
        if (R.canUseArmor(hero, a).ok && buy(a, R.armorDef(a).price)) { hero.equip.armor = a; break; }
      }
      if (wantsShield && R.canUseShield(hero).ok && buy('Shield', 7)) hero.equip.shield = true;
      (kit.items || []).forEach(n => { if (buy(n, R.itemDef(n).price)) items[n] = (items[n] || 0) + 1; });
      // Grundversorgung: 6 Fackeln, 1 Ration (7 Tage), 1 Wasserschlauch
      [['Torch', 6], [RATION, 1], [WATERSKIN, 1]].forEach(([n, q]) => {
        for (let i = 0; i < q; i++) if (buy(n, R.itemDef(n).price)) items[n] = (items[n] || 0) + 1;
      });
      return { spent: Math.round((gold - left) * 100) / 100, left, bought, items };
    },

    /** Vorgefertigte klassische Start-Gruppe */
    premadeParty() {
      const mk = (o, equip) => {
        const h = R.createHero(o);
        Object.assign(h.equip, equip);
        return h;
      };
      const party = [
        mk({ name: 'Darion', race: 'Human', cls: 'Fighter', hp: 9,
          abilities: { STR: 16, INT: 10, WIS: 9, DEX: 13, CON: 15, CHA: 12 } },
          { weapon: 'Longsword', armor: 'Chain Mail', shield: true }),
        mk({ name: 'Ilsa', race: 'Dwarf', cls: 'Cleric', hp: 7,
          abilities: { STR: 14, INT: 9, WIS: 16, DEX: 10, CON: 14, CHA: 11 } },
          { weapon: 'Warhammer', armor: 'Chain Mail', shield: true }),
        mk({ name: 'Pip', race: 'Halfling', cls: 'Thief', hp: 4,
          abilities: { STR: 10, INT: 12, WIS: 10, DEX: 17, CON: 12, CHA: 13 } },
          { weapon: 'Shortsword', armor: 'Leather Armor', shield: false }),
        mk({ name: 'Elandra', race: 'Elf', cls: 'Magic-User', hp: 4, firstSpell: 'Magic Missile',
          abilities: { STR: 9, INT: 17, WIS: 12, DEX: 14, CON: 11, CHA: 14 } },
          { weapon: 'Dagger', armor: 'No Armor', shield: false })
      ];
      return {
        party,
        gold: 60,
        pack: { 'Torch': 12, 'Lantern': 1, 'Oil Flask': 3, 'Potion of Healing': 2, 'Holy Water': 1,
          "Thieves' Picks": 1, [RATION]: 2, [WATERSKIN]: 4 }
      };
    }
  };

  S.RATION = RATION;
  S.WATERSKIN = WATERSKIN;
  S.DEFAULT_OPTIONS = DEFAULT_OPTIONS;
  BF.State = S;
})(globalThis.BF = globalThis.BF || {});
