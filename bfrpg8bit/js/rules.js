/* =====================================================================
 * rules.js — Basic Fantasy RPG Regelkern
 * ---------------------------------------------------------------------
 * Attribute & Modifikatoren, Völker, Klassen (inkl. Elfen-Kombi-
 * klassen), Trefferpunkte, Angriffsbonus, Rüstungsklasse, Rettungs-
 * würfe, Diebesfertigkeiten, Zauberslots, Traglast, Erfahrung &
 * Stufenaufstieg, Untote vertreiben und Monster-Erzeugung.
 * Reine Logik ohne DOM — wird auch von den Node-Tests geladen.
 * ===================================================================== */
(function (BF) {
  'use strict';
  const DB = BF.GAME_DB;
  const EXT = BF.EXT;
  const RNG = BF.RNG;
  const Dice = BF.Dice;

  const STATS = ['STR', 'INT', 'WIS', 'DEX', 'CON', 'CHA'];
  const SAVE_TYPES = ['death_poison', 'wands', 'paralysis_petrify', 'dragon_breath', 'spells'];
  const MAX_LEVEL = DB.classes.Fighter.xp_table.length;      // 10

  /* ---------------- Attribute ---------------- */
  function abilityMod(score) {
    const s = Math.max(3, Math.min(18, Math.round(score)));
    return DB.meta.ability_modifiers[String(s)];
  }
  function fmtMod(m) { return m > 0 ? '+' + m : String(m); }

  /** 3W6 pro Attribut, in Reihenfolge (klassisch) */
  function rollAbilities() {
    const a = {};
    STATS.forEach(s => { a[s] = Dice.rollDice('3d6'); });
    return a;
  }

  /* ---------------- Klassen & Völker ---------------- */
  function baseClasses(cls) { return EXT.combos[cls] || [cls]; }
  function isCombo(cls) { return !!EXT.combos[cls]; }
  function hasClass(hero, c) { return baseClasses(hero.cls).includes(c); }
  function race(hero) { return EXT.races[hero.race]; }

  function raceCheck(raceName, ab) {
    const r = EXT.races[raceName];
    for (const k of Object.keys(r.min)) if (ab[k] < r.min[k]) return { ok: false, reason: `${k} min. ${r.min[k]}` };
    for (const k of Object.keys(r.max)) if (ab[k] > r.max[k]) return { ok: false, reason: `${k} max. ${r.max[k]}` };
    return { ok: true };
  }

  function classCheck(cls, raceName, ab) {
    if (!EXT.races[raceName].classes.includes(cls)) return { ok: false, reason: 'nicht für ' + BF.tr('race', raceName) };
    for (const c of baseClasses(cls)) {
      const pr = DB.classes[c].prime_req;
      if (ab[pr] < 9) return { ok: false, reason: `${pr} min. 9` };
    }
    return { ok: true };
  }

  /* ---------------- Trefferpunkte ---------------- */
  function hitDie(hero) {
    let die = Math.max(...baseClasses(hero.cls).map(c => DB.classes[c].hit_die));
    const cap = race(hero).maxHitDie;
    if (cap) die = Math.min(die, cap);
    return die;
  }
  function post9Hp(hero) { return Math.min(...baseClasses(hero.cls).map(c => DB.classes[c].post_9_hp)); }

  /** Ein Trefferwürfel inkl. CON-Modifikator, mindestens 1 TP */
  function rollHitDie(hero) {
    const die = hitDie(hero);
    const roll = RNG.die(die);
    return { die, roll, gain: Math.max(1, roll + abilityMod(hero.abilities.CON)) };
  }

  /* ---------------- Erfahrung ---------------- */
  /** Benötigte EP, um `level` zu erreichen (Kombiklassen: Summe beider Tabellen) */
  function xpForLevel(cls, level) {
    if (level <= 1) return 0;
    const idx = Math.min(level, MAX_LEVEL) - 1;
    return baseClasses(cls).reduce((s, c) => s + DB.classes[c].xp_table[idx], 0);
  }
  function nextLevelXp(hero) { return hero.level >= MAX_LEVEL ? Infinity : xpForLevel(hero.cls, hero.level + 1); }

  /**
   * EP gutschreiben: Menschen +10 %. BFRPG-Regel: Pro Vergabe höchstens
   * eine Stufe — überschüssige EP werden auf 1 unter der übernächsten
   * Stufe gekappt. Liefert die tatsächlich gutgeschriebenen EP.
   */
  function awardXP(hero, base) {
    let amt = Math.floor(base * (1 + (race(hero).xpBonus || 0)));
    if (hero.level + 2 <= MAX_LEVEL) {
      const cap = xpForLevel(hero.cls, hero.level + 2) - 1;
      if (hero.xp + amt > cap) amt = Math.max(0, cap - hero.xp);
    }
    hero.xp += amt;
    return amt;
  }

  /* ---------------- Angriff & Verteidigung ---------------- */
  /** attack_bonus_by_level ist nach Stufe indiziert (Index 0 = Stufe 0) */
  function attackBonus(hero) {
    const lv = Math.min(hero.level, MAX_LEVEL);
    return Math.max(...baseClasses(hero.cls).map(c => DB.classes[c].attack_bonus_by_level[lv]));
  }

  function parseMagic(name) {
    const m = /^(.*?) \+(\d+)$/.exec(String(name || ''));
    return m ? { base: m[1], bonus: parseInt(m[2], 10) } : { base: name, bonus: 0 };
  }

  function weapon(name) {
    if (!name) return null;
    const pm = parseMagic(name);
    const w = DB.equipment.weapons.find(x => x.name === pm.base);
    return w ? Object.assign({}, w, { fullName: name, magic: pm.bonus }) : null;
  }
  function heroWeapon(hero) { return weapon(hero.equip.weapon) || Object.assign({ fullName: 'Fists' }, EXT.unarmed); }

  function armorDef(name) {
    const pm = parseMagic(name || 'No Armor');
    const a = DB.equipment.armor.find(x => x.name === pm.base);
    return a ? Object.assign({}, a, { fullName: name, magic: pm.bonus }) : null;
  }

  function isBlunt(w) { return !!w && EXT.bluntWeapons.includes(w.name); }
  function isRanged(w) { return !!w && w.type === 'ranged'; }
  function isTwoHanded(hero, w) {
    if (!w) return false;
    if (EXT.twoHanded.includes(w.name)) return true;
    return !!(race(hero).mediumTwoHanded && w.size === 'M');
  }

  /** Item-Katalog: liefert {kind, def, name, price, weight} für jeden Namen */
  function itemDef(name) {
    const w = weapon(name);
    if (w) return { kind: 'weapon', def: w, name, price: w.price + w.magic * 500, weight: w.weight };
    if (parseMagic(name).base === 'Shield') {
      const s = DB.equipment.armor.find(x => x.name === 'Shield');
      return { kind: 'shield', def: s, name, price: s.price, weight: s.weight };
    }
    const a = armorDef(name);
    if (a && a.name !== 'No Armor') return { kind: 'armor', def: a, name, price: a.price, weight: a.weight };
    const it = DB.equipment.items.find(x => x.name === name);
    if (it) return { kind: 'item', def: it, name, price: it.price, weight: it.weight };
    const sc = EXT.scrolls[name];
    if (sc) return { kind: 'scroll', def: sc, name, price: sc.price, weight: sc.weight };
    return null;
  }

  function classWeaponsAllow(hero, wName) {
    return baseClasses(hero.cls).some(c => {
      const l = DB.classes[c].weapons;
      return l.includes('all') || l.includes(wName);
    });
  }
  function classArmorAllow(hero, aName) {
    return baseClasses(hero.cls).some(c => {
      const l = DB.classes[c].armor;
      return l.includes('all') || l.includes(aName);
    });
  }

  function canUseWeapon(hero, name) {
    const w = weapon(name);
    if (!w) return { ok: false, reason: 'keine Waffe' };
    if (!classWeaponsAllow(hero, w.name)) return { ok: false, reason: 'Klasse' };
    const r = race(hero);
    if (r.forbiddenWeapons && r.forbiddenWeapons.includes(w.name)) return { ok: false, reason: 'zu groß' };
    if (r.noLargeWeapons && w.size === 'L') return { ok: false, reason: 'zu groß' };
    return { ok: true };
  }
  function canUseArmor(hero, name) {
    const a = armorDef(name);
    if (!a) return { ok: false, reason: 'keine Rüstung' };
    if (a.name === 'No Armor') return { ok: true };
    if (!classArmorAllow(hero, a.name)) return { ok: false, reason: 'Klasse' };
    return { ok: true };
  }
  /** Schilde: nur Klassen mit "all" Rüstungen, nicht mit Zweihandwaffen */
  function canUseShield(hero, weaponName) {
    if (!baseClasses(hero.cls).some(c => DB.classes[c].armor.includes('all'))) return { ok: false, reason: 'Klasse' };
    const w = weapon(weaponName === undefined ? hero.equip.weapon : weaponName);
    if (w && isTwoHanded(hero, w)) return { ok: false, reason: 'Zweihandwaffe' };
    return { ok: true };
  }

  /** RK = Rüstung (11 ungeschützt) + Schild (+1) + DEX-Mod (+ magische Boni) */
  function armorClass(hero) {
    const a = armorDef(hero.equip.armor) || armorDef('No Armor');
    let ac = a.ac + (a.magic || 0);
    if (hero.equip.shield) ac += 1 + parseMagic(hero.equip.shield === true ? 'Shield' : hero.equip.shield).bonus;
    ac += abilityMod(hero.abilities.DEX);
    return ac;
  }

  /* ---------------- Rettungswürfe ---------------- */
  function saveTableFor(cls, level) {
    const t = DB.classes[cls].saves_by_level;
    let last = null, lastHi = 0;
    for (const key of Object.keys(t)) {
      const parts = key.split('-').map(Number);
      const lo = parts[0], hi = parts[1] || parts[0];
      if (level >= lo && level <= hi) return t[key];
      if (hi > lastHi) { lastHi = hi; last = t[key]; }
    }
    return last;                                   // Stufe 10+: letzte Zeile
  }
  /** Zielwerte (W20 ≥ Wert); Kombiklassen nehmen jeweils den besten Wert */
  function saveTargets(hero) {
    const res = {};
    SAVE_TYPES.forEach(st => {
      res[st] = Math.min(...baseClasses(hero.cls).map(c => saveTableFor(c, hero.level)[st]));
    });
    return res;
  }
  function saveBonus(hero, type) {
    let b = race(hero).saveBonus[type] || 0;
    if (hero.status && hero.status.cursed) b -= 2;
    if (hero.cs && hero.cs.protEvil) b += 2;
    return b;
  }
  function d20Save(target, bonus) {
    const roll = RNG.die(20);
    const success = roll === 20 || (roll !== 1 && roll + bonus >= target);
    return { success, roll, bonus, target };
  }
  function rollSave(hero, type, extra) {
    return d20Save(saveTargets(hero)[type], saveBonus(hero, type) + (extra || 0));
  }
  /** Monster retten wie Kämpfer mit Stufe = TW */
  function monsterSave(mon, type) {
    return d20Save(saveTableFor('Fighter', Math.max(1, Math.min(9, mon.saveLevel)))[type], 0);
  }

  /* ---------------- Diebesfertigkeiten ---------------- */
  function thiefSkills(hero) {
    if (!hasClass(hero, 'Thief')) return null;
    const tbl = DB.classes.Thief.thief_skills;
    const lv = Math.max(1, hero.level);
    const row = Object.assign({}, tbl[String(Math.min(5, lv))]);
    if (lv > 5) {
      Object.keys(row).forEach(k => {
        row[k] = Math.min(99, row[k] + (k === 'climb_walls' ? 1 : 5) * (lv - 5));
      });
    }
    return row;
  }

  /* ---------------- Zauber ---------------- */
  function casterType(hero) {
    if (hasClass(hero, 'Cleric')) return 'Cleric';
    if (hasClass(hero, 'Magic-User')) return 'Magic-User';
    return null;
  }
  function spellSlots(hero) {
    const ct = casterType(hero);
    if (!ct) return [];
    const tbl = DB.classes[ct].spell_slots;
    const lv = String(Math.min(hero.level, MAX_LEVEL));
    return (tbl[lv] || []).slice();
  }
  function slotsLeft(hero, spellLevel) {
    const s = spellSlots(hero)[spellLevel - 1] || 0;
    return Math.max(0, s - ((hero.slotsUsed || [])[spellLevel - 1] || 0));
  }
  function useSlot(hero, spellLevel) {
    if (slotsLeft(hero, spellLevel) <= 0) return false;
    hero.slotsUsed = hero.slotsUsed || [];
    hero.slotsUsed[spellLevel - 1] = (hero.slotsUsed[spellLevel - 1] || 0) + 1;
    return true;
  }
  function restoreSlots(hero) { hero.slotsUsed = []; }

  function spellsOf(caster, level) {
    const base = (DB.spells[caster] && DB.spells[caster][String(level)]) || [];
    const extra = (EXT.extraSpells[caster] && EXT.extraSpells[caster][String(level)]) || [];
    return extra.concat(base);
  }
  function findSpell(name) {
    for (const caster of ['Cleric', 'Magic-User']) {
      for (let lv = 1; lv <= 5; lv++) {
        const sp = spellsOf(caster, lv).find(s => s.name === name);
        if (sp) return { def: sp, caster, level: lv };
      }
    }
    return null;
  }
  /** Kleriker kennen alle Zauber ihrer Grade; Magier nur ihr Zauberbuch */
  function knownSpells(hero) {
    const ct = casterType(hero);
    if (!ct) return [];
    if (ct === 'Cleric') {
      const out = [];
      spellSlots(hero).forEach((n, i) => {
        if (n > 0) spellsOf('Cleric', i + 1).forEach(def => out.push({ def, caster: 'Cleric', level: i + 1 }));
      });
      return out;
    }
    return (hero.spellbook || []).map(findSpell).filter(Boolean)
      .sort((a, b) => a.level - b.level);
  }

  /* ---------------- Traglast ---------------- */
  function loadLimits(hero) {
    const tbl = hero.race === 'Halfling' ? EXT.encumbrance.halfling : EXT.encumbrance.normal;
    const s = hero.abilities.STR;
    for (const row of tbl) if (s <= row[0]) return { light: row[1], heavy: row[2] };
    const last = tbl[tbl.length - 1];
    return { light: last[1], heavy: last[2] };
  }
  function equipWeight(hero) {
    let w = 0;
    const wp = weapon(hero.equip.weapon);
    if (wp) w += wp.weight;
    const a = armorDef(hero.equip.armor);
    if (a) w += a.weight;
    if (hero.equip.shield) w += 5;
    return w;
  }
  /** extraWeight = Anteil am Gruppengepäck + Münzen */
  function encumbrance(hero, extraWeight) {
    const weight = Math.round((equipWeight(hero) + (extraWeight || 0)) * 10) / 10;
    const lim = loadLimits(hero);
    const a = armorDef(hero.equip.armor) || armorDef('No Armor');
    let state, move;
    if (weight <= lim.light) { state = 'light'; move = a.move_light; }
    else if (weight <= lim.heavy) { state = 'heavy'; move = a.move_heavy; }
    else { state = 'over'; move = 0; }
    return { weight, light: lim.light, heavy: lim.heavy, state, move };
  }

  /* ---------------- Stufenaufstieg ---------------- */
  function levelUp(hero) {
    const msgs = [];
    while (hero.level < MAX_LEVEL && hero.xp >= nextLevelXp(hero)) {
      const oldSlots = spellSlots(hero);
      hero.level++;
      let gain, detail;
      if (hero.level <= 9) {
        const r = rollHitDie(hero);
        hero.hdRolls = hero.hdRolls || [];
        hero.hdRolls.push(r.roll);
        gain = r.gain;
        detail = `(W${r.die}: ${r.roll}${fmtMod(abilityMod(hero.abilities.CON))})`;
      } else {
        gain = post9Hp(hero);
        detail = '(fest ab Stufe 10)';
      }
      hero.maxHp += gain;
      if (!hero.status.dead) hero.hp += gain;
      msgs.push(`${hero.name} erreicht Stufe ${hero.level}!`);
      msgs.push(`+${gain} TP ${detail}, AB +${attackBonus(hero)}`);

      const newSlots = spellSlots(hero);
      if (newSlots.join() !== oldSlots.join()) {
        msgs.push('Zauberslots: ' + newSlots.map((n, i) => `${i + 1}.:${n}`).filter((s, i) => newSlots[i] > 0).join(' '));
      }
      // Magier lernen bei jedem Aufstieg einen neuen Zauber ihres höchsten Grades
      if (casterType(hero) === 'Magic-User') {
        let maxLv = 0;
        newSlots.forEach((n, i) => { if (n > 0) maxLv = i + 1; });
        for (let lv = maxLv; lv >= 1; lv--) {
          const unknown = spellsOf('Magic-User', lv).filter(s => !hero.spellbook.includes(s.name));
          if (unknown.length) {
            const sp = RNG.pick(unknown);
            hero.spellbook.push(sp.name);
            msgs.push(`Neuer Zauber: ${BF.tr('spell', sp.name)}!`);
            break;
          }
        }
      }
      if (hasClass(hero, 'Thief')) msgs.push('Diebesfertigkeiten verbessert!');
    }
    return msgs;
  }

  /* ---------------- Untote vertreiben ---------------- */
  function turnUndeadTarget(level, undeadType) {
    const tbl = DB.classes.Cleric.turn_undead;
    const row = tbl[String(Math.max(1, Math.min(5, level)))];
    const v = row[undeadType];
    return v === undefined ? null : v;
  }

  /* ---------------- Monster ---------------- */
  /** "1d4hp" → <1 TW; "1-1" → 1W8-1; "3+1" → 3W8+1 */
  function parseHD(hd) {
    const s = String(hd).trim();
    if (/hp$/i.test(s)) return { hdNum: 0.5, mod: 0, hpExpr: s.replace(/hp$/i, ''), level: 1 };
    const m = /^(\d+)\s*([+-]\s*\d+)?$/.exec(s);
    if (!m) throw new Error('Ungültige Trefferwürfel: ' + hd);
    const n = parseInt(m[1], 10);
    const mod = m[2] ? parseInt(m[2].replace(/\s/g, ''), 10) : 0;
    return { hdNum: n, mod, hpExpr: `${n}d8${mod > 0 ? '+' + mod : mod < 0 ? mod : ''}`, level: Math.max(1, n) };
  }

  function monsterDef(name) { return DB.monsters.find(m => m.name === name); }

  function createMonster(name, ov) {
    ov = ov || {};
    const def = monsterDef(name);
    if (!def) throw new Error('Unbekanntes Monster: ' + name);
    const hd = parseHD(def.hd);
    const hp = ov.hp || Math.max(1, Dice.rollDice(hd.hpExpr));
    const special = String(def.special || '').split(',').map(s => s.trim()).filter(Boolean);
    return {
      isMonster: true,
      name,
      display: ov.display || BF.tr('monster', name),
      ac: ov.ac || def.ac,
      ab: ov.ab !== undefined ? ov.ab : def.ab,
      attacks: (ov.attacks || def.attacks).slice(),
      hp, maxHp: hp,
      hd: hd.hdNum,
      saveLevel: hd.level,
      morale: ov.morale !== undefined ? ov.morale : def.morale,
      xp: Math.round(def.xp * (ov.xpMult || 1)),
      move: def.move,
      special,
      info: Object.assign({}, EXT.monsterInfo[name] || {}, ov.info || {}),
      boss: !!ov.boss,
      cs: {}
    };
  }
  function monHas(mon, flag) { return mon.special.some(s => s === flag || s.startsWith(flag)); }

  /* ---------------- Helden ---------------- */
  const NAMES = ['Darion', 'Ilsa', 'Pip', 'Elandra', 'Brom', 'Mira', 'Thorek', 'Lysa', 'Kael', 'Wenna',
    'Garrick', 'Fenna', 'Orin', 'Sela', 'Bartok', 'Nim', 'Rurik', 'Aveline', 'Jorn', 'Tilda'];
  function randomName() { return RNG.pick(NAMES); }

  let heroCounter = 0;
  function createHero(opt) {
    const h = {
      id: 'h' + (++heroCounter) + '_' + Math.floor(RNG.random() * 1e6),
      name: opt.name || randomName(),
      race: opt.race,
      cls: opt.cls,
      level: 1,
      xp: 0,
      abilities: Object.assign({}, opt.abilities),
      hp: 0, maxHp: 0, hdRolls: [],
      equip: { weapon: null, armor: 'No Armor', shield: false },
      spellbook: [],
      slotsUsed: [],
      status: { dead: false, diseased: false, cursed: false },
      cs: {}
    };
    const r = rollHitDie(h);
    h.hdRolls.push(r.roll);
    h.maxHp = h.hp = r.gain;
    if (opt.hp) h.maxHp = h.hp = opt.hp;
    if (hasClass(h, 'Magic-User')) {
      const first = opt.firstSpell || RNG.pick(DB.spells['Magic-User']['1']).name;
      h.spellbook = ['Read Magic', first];
    }
    return h;
  }

  function isAlive(h) { return !!h && !h.status.dead && h.hp > 0; }
  function darkvision(h) { return race(h).darkvision || 0; }

  BF.Rules = {
    STATS, SAVE_TYPES, MAX_LEVEL, NAMES,
    abilityMod, fmtMod, rollAbilities,
    baseClasses, isCombo, hasClass, race, raceCheck, classCheck,
    hitDie, post9Hp, rollHitDie,
    xpForLevel, nextLevelXp, awardXP, levelUp,
    attackBonus, parseMagic, weapon, heroWeapon, armorDef, itemDef,
    isBlunt, isRanged, isTwoHanded, canUseWeapon, canUseArmor, canUseShield, armorClass,
    saveTableFor, saveTargets, saveBonus, rollSave, monsterSave,
    thiefSkills,
    casterType, spellSlots, slotsLeft, useSlot, restoreSlots, spellsOf, findSpell, knownSpells,
    loadLimits, equipWeight, encumbrance,
    turnUndeadTarget,
    parseHD, monsterDef, createMonster, monHas,
    randomName, createHero, isAlive, darkvision
  };
})(globalThis.BF = globalThis.BF || {});
