#!/usr/bin/env node
/* =====================================================================
 * Logik-Tests (ohne Browser):  node bfrpg8bit/tests/run_tests.js
 * Prüft Würfelparser, Regelkern, Spielstand, Kampf-Engine und Karten.
 * ===================================================================== */
'use strict';
const path = require('path');
const assert = require('assert');

const JS = path.join(__dirname, '..', 'js');
['db.js', 'dice.js', 'rules.js', 'state.js', 'combat.js', 'maps.js', 'font.js', 'gfx.js', 'sprites.js'].forEach(f => {
  try { require(path.join(JS, f)); } catch (e) {
    if (e.code === 'MODULE_NOT_FOUND' && f === 'maps.js') return;   // Karten optional
    throw e;
  }
});
const BF = globalThis.BF;
const { Dice, RNG, Rules: R, State: S, CombatEngine, GAME_DB: DB } = BF;

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e)); }
}
const many = (n, fn) => { for (let i = 0; i < n; i++) fn(i); };

/* -------------------------------------------------------------------
 * 1. Würfelparser
 * ------------------------------------------------------------------- */
console.log('Würfelparser');
RNG.seed(12345);

test('rollDice("2d6+1") liegt in 3..13 und trifft alle Werte', () => {
  const seen = new Set();
  many(4000, () => {
    const v = BF.rollDice('2d6+1');
    assert(v >= 3 && v <= 13, v);
    seen.add(v);
  });
  assert.strictEqual(seen.size, 11);
});

test('Durchschnitt 2d6+1 ≈ 8', () => {
  let s = 0; many(20000, () => { s += BF.rollDice('2d6+1'); });
  assert(Math.abs(s / 20000 - 8) < 0.1, s / 20000);
});

test('alle Würfelnotationen der GAME_DB sind auswertbar', () => {
  const exprs = new Set();
  DB.equipment.weapons.forEach(w => exprs.add(w.damage));
  DB.equipment.items.forEach(i => { if (i.duration_turns) exprs.add(i.duration_turns); });
  DB.monsters.forEach(m => { m.attacks.forEach(a => exprs.add(a)); });
  Object.values(DB.spells).forEach(byLv => Object.values(byLv).forEach(list => list.forEach(sp => {
    ['dice', 'missiles', 'duration_turns', 'duration_rounds', 'max_targets'].forEach(k => { if (sp[k]) exprs.add(sp[k]); });
  })));
  ['1d4hp', '18+1d6', '1d6/level', '6+1/level', '5+1/level', '1 + floor((level-1)/3)', 'd%', '10d8', '2d8'].forEach(e => exprs.add(e));
  for (const e of exprs) {
    for (const level of [1, 3, 7, 10]) {
      const r = Dice.range(e, { level });
      many(30, () => {
        const v = BF.rollDice(e, { level });
        assert(Number.isInteger(v), `${e} → ${v}`);
        assert(v >= r.min && v <= r.max, `${e} (Stufe ${level}) → ${v} nicht in [${r.min}, ${r.max}]`);
      });
    }
  }
  assert(exprs.size > 15);
});

test('"/level" multipliziert Würfelanzahl (Feuerball)', () => {
  assert.deepStrictEqual(Dice.range('1d6/level', { level: 5 }), { min: 5, max: 30 });
  assert.deepStrictEqual(Dice.range('6+1/level', { level: 3 }), { min: 9, max: 9 });
  assert.deepStrictEqual(Dice.range('5/level', { level: 2 }), { min: 10, max: 10 });
  assert.strictEqual(BF.rollDice('2/level', { level: 4 }), 8);
});

test('Magisches Geschoss: 1 + floor((level-1)/3)', () => {
  const m = lv => BF.rollDice('1 + floor((level-1)/3)', { level: lv });
  assert.deepStrictEqual([1, 3, 4, 6, 7, 10].map(m), [1, 1, 2, 2, 3, 4]);
});

test('Sonderformen: 1d4hp, d%, Leerzeichen, Großschrift', () => {
  assert.deepStrictEqual(Dice.range('1d4hp'), { min: 1, max: 4 });
  assert.deepStrictEqual(Dice.range('d%'), { min: 1, max: 100 });
  assert.deepStrictEqual(Dice.range(' 2D4 + 2 '), { min: 4, max: 10 });
  assert.deepStrictEqual(Dice.range('10-1d4'), { min: 6, max: 9 });
  assert.strictEqual(BF.rollDice(7), 7);
});

test('ungültige Ausdrücke werfen Fehler', () => {
  ['', '2d', '1d6+', 'foo(1)', '1d6/0', '((1)', 'level'].forEach(e => {
    assert.throws(() => BF.rollDice(e), `"${e}" sollte fehlschlagen`);
  });
});

test('Seed macht Würfe reproduzierbar', () => {
  RNG.seed(99); const a = [1, 2, 3, 4, 5].map(() => BF.rollDice('3d6'));
  RNG.seed(99); const b = [1, 2, 3, 4, 5].map(() => BF.rollDice('3d6'));
  assert.deepStrictEqual(a, b);
});

test('Dice.extract zieht Würfel aus Effekt-Strings', () => {
  assert.strictEqual(Dice.extract('heal_1d6+1'), '1d6+1');
  assert.strictEqual(Dice.extract('undead_damage_1d8'), '1d8');
  assert.strictEqual(Dice.extract('decoys_1d4+1'), '1d4+1');
});

/* -------------------------------------------------------------------
 * 2. Regelkern
 * ------------------------------------------------------------------- */
console.log('Regeln');
const hero = (o) => Object.assign(R.createHero(Object.assign({
  name: 'Test', race: 'Human', cls: 'Fighter',
  abilities: { STR: 10, INT: 10, WIS: 10, DEX: 10, CON: 10, CHA: 10 }
}, o)), o && o.extra || {});

test('Attributsmodifikatoren laut Tabelle', () => {
  const exp = { 3: -3, 4: -2, 5: -2, 6: -1, 8: -1, 9: 0, 12: 0, 13: 1, 15: 1, 16: 2, 17: 2, 18: 3 };
  Object.keys(exp).forEach(k => assert.strictEqual(R.abilityMod(+k), exp[k], 'Wert ' + k));
});

test('3d6-Attribute im Bereich 3–18', () => {
  many(500, () => { const a = R.rollAbilities(); R.STATS.forEach(s => assert(a[s] >= 3 && a[s] <= 18)); });
});

test('Volksbedingungen (Zwerg CON≥9/CHA≤17, Elf INT≥9/CON≤17, Halbling DEX≥9/STR≤17)', () => {
  const base = { STR: 10, INT: 10, WIS: 10, DEX: 10, CON: 10, CHA: 10 };
  assert(R.raceCheck('Dwarf', base).ok);
  assert(!R.raceCheck('Dwarf', Object.assign({}, base, { CON: 8 })).ok);
  assert(!R.raceCheck('Dwarf', Object.assign({}, base, { CHA: 18 })).ok);
  assert(!R.raceCheck('Elf', Object.assign({}, base, { INT: 8 })).ok);
  assert(!R.raceCheck('Elf', Object.assign({}, base, { CON: 18 })).ok);
  assert(!R.raceCheck('Halfling', Object.assign({}, base, { DEX: 8 })).ok);
  assert(!R.raceCheck('Halfling', Object.assign({}, base, { STR: 18 })).ok);
  assert(R.raceCheck('Human', Object.assign({}, base, { STR: 3, CON: 3 })).ok);
});

test('Klassenbedingungen: Primärattribut ≥ 9, Volk erlaubt', () => {
  const ab = { STR: 8, INT: 12, WIS: 9, DEX: 9, CON: 10, CHA: 10 };
  assert(!R.classCheck('Fighter', 'Human', ab).ok);
  assert(R.classCheck('Cleric', 'Human', ab).ok);
  assert(!R.classCheck('Magic-User', 'Dwarf', ab).ok);
  assert(!R.classCheck('Magic-User', 'Halfling', ab).ok);
  assert(R.classCheck('Magic-User/Thief', 'Elf', ab).ok);
  assert(!R.classCheck('Fighter/Magic-User', 'Elf', ab).ok);        // STR 8
  assert(!R.classCheck('Fighter/Magic-User', 'Human', Object.assign({}, ab, { STR: 12 })).ok);
});

test('Trefferwürfel: Elf/Halbling max. W6, Kombiklassen', () => {
  assert.strictEqual(R.hitDie(hero({ cls: 'Fighter' })), 8);
  assert.strictEqual(R.hitDie(hero({ cls: 'Fighter', race: 'Elf' })), 6);
  assert.strictEqual(R.hitDie(hero({ cls: 'Fighter', race: 'Halfling', abilities: { STR: 10, INT: 10, WIS: 10, DEX: 10, CON: 10, CHA: 10 } })), 6);
  assert.strictEqual(R.hitDie(hero({ cls: 'Fighter/Magic-User', race: 'Elf' })), 6);
  assert.strictEqual(R.hitDie(hero({ cls: 'Magic-User/Thief', race: 'Elf' })), 4);
  assert.strictEqual(R.hitDie(hero({ cls: 'Cleric' })), 6);
});

test('TP Stufe 1: Trefferwürfel + CON-Mod, mindestens 1', () => {
  many(300, () => {
    const h = hero({ cls: 'Magic-User', abilities: { STR: 10, INT: 12, WIS: 10, DEX: 10, CON: 3, CHA: 10 } });
    assert(h.hp >= 1 && h.hp <= 1, h.hp);           // W4 − 3 → immer 1
    const f = hero({ cls: 'Fighter', abilities: { STR: 12, INT: 10, WIS: 10, DEX: 10, CON: 18, CHA: 10 } });
    assert(f.hp >= 4 && f.hp <= 11, f.hp);
  });
});

test('Angriffsbonus nach Stufe (Index = Stufe)', () => {
  const f = hero({ cls: 'Fighter' });
  const exp = { 1: 1, 2: 2, 3: 2, 4: 3, 5: 4, 8: 6, 10: 6 };
  Object.keys(exp).forEach(lv => { f.level = +lv; assert.strictEqual(R.attackBonus(f), exp[lv], 'Stufe ' + lv); });
  const m = hero({ cls: 'Magic-User' }); m.level = 1;
  assert.strictEqual(R.attackBonus(m), 1);
  const fm = hero({ cls: 'Fighter/Magic-User', race: 'Elf' }); fm.level = 4;
  assert.strictEqual(R.attackBonus(fm), 3);                       // bester Wert (Kämpfer)
});

test('Rüstungsklasse = Rüstung + Schild + DEX', () => {
  const h = hero({ abilities: { STR: 10, INT: 10, WIS: 10, DEX: 16, CON: 10, CHA: 10 } });
  assert.strictEqual(R.armorClass(h), 13);                        // 11 + 2
  h.equip.armor = 'Chain Mail'; h.equip.shield = true;
  assert.strictEqual(R.armorClass(h), 18);                        // 15 + 1 + 2
  h.equip.armor = 'Plate Mail'; h.abilities.DEX = 3;
  assert.strictEqual(R.armorClass(h), 15);                        // 17 + 1 − 3
});

test('Rettungswürfe nach Stufenbereich + Volksboni', () => {
  const f = hero({ cls: 'Fighter' });
  assert.strictEqual(R.saveTargets(f).spells, 17);
  f.level = 3; assert.strictEqual(R.saveTargets(f).spells, 16);
  f.level = 10; assert.strictEqual(R.saveTargets(f).spells, 14);  // letzte Zeile
  const d = hero({ race: 'Dwarf' });
  assert.strictEqual(R.saveBonus(d, 'death_poison'), 4);
  assert.strictEqual(R.saveBonus(d, 'dragon_breath'), 3);
  const e = hero({ race: 'Elf' });
  assert.strictEqual(R.saveBonus(e, 'spells'), 2);
  assert.strictEqual(R.saveBonus(e, 'paralysis_petrify'), 1);
  const mt = hero({ cls: 'Magic-User/Thief', race: 'Elf' });
  assert.strictEqual(R.saveTargets(mt).paralysis_petrify, 13);
});

test('Waffen- und Rüstungsbeschränkungen', () => {
  const c = hero({ cls: 'Cleric' });
  assert(R.canUseWeapon(c, 'Mace').ok);
  assert(!R.canUseWeapon(c, 'Longsword').ok);
  const mu = hero({ cls: 'Magic-User' });
  assert(R.canUseWeapon(mu, 'Dagger').ok && !R.canUseWeapon(mu, 'Shortsword').ok);
  assert(!R.canUseArmor(mu, 'Leather Armor').ok && !R.canUseShield(mu).ok);
  const t = hero({ cls: 'Thief' });
  assert(R.canUseArmor(t, 'Leather Armor').ok && !R.canUseArmor(t, 'Chain Mail').ok && !R.canUseShield(t).ok);
  const dw = hero({ race: 'Dwarf' });
  assert(!R.canUseWeapon(dw, 'Two-Handed Sword').ok && !R.canUseWeapon(dw, 'Longbow').ok && R.canUseWeapon(dw, 'Battle Axe').ok);
  const hf = hero({ race: 'Halfling' });
  assert(!R.canUseWeapon(hf, 'Great Axe').ok && R.canUseWeapon(hf, 'Longsword').ok);
  hf.equip.weapon = 'Longsword';
  assert(!R.canUseShield(hf).ok, 'mittlere Waffe ist für Halblinge zweihändig');
  const f = hero({}); f.equip.weapon = 'Two-Handed Sword';
  assert(!R.canUseShield(f).ok);
  assert(R.canUseWeapon(hero({ cls: 'Fighter/Magic-User', race: 'Elf' }), 'Longsword').ok);
});

test('Diebesfertigkeiten und Zauberslots', () => {
  const t = hero({ cls: 'Thief' });
  assert.strictEqual(R.thiefSkills(t).open_locks, 25);
  t.level = 5; assert.strictEqual(R.thiefSkills(t).hide, 30);
  const c = hero({ cls: 'Cleric' });
  assert.deepStrictEqual(R.spellSlots(c), [0, 0, 0]);
  assert.strictEqual(R.knownSpells(c).length, 0);
  c.level = 2; assert.strictEqual(R.knownSpells(c).length, 4);
  const m = hero({ cls: 'Magic-User', firstSpell: 'Sleep' });
  assert.deepStrictEqual(m.spellbook, ['Read Magic', 'Sleep']);
  assert(R.useSlot(m, 1) && !R.useSlot(m, 1));
  R.restoreSlots(m); assert.strictEqual(R.slotsLeft(m, 1), 1);
});

test('EP: Menschen +10 %, max. eine Stufe pro Vergabe, Stufenaufstieg', () => {
  RNG.seed(7);
  const f = hero({ cls: 'Fighter', race: 'Human' });
  assert.strictEqual(R.awardXP(f, 1000), 1100);
  const hp0 = f.maxHp;
  const got = R.awardXP(f, 100000);
  assert.strictEqual(f.xp, 3999, 'gekappt auf 1 unter Stufe 3');
  assert(got < 100000);
  const msgs = R.levelUp(f);
  assert.strictEqual(f.level, 2);
  assert(f.maxHp > hp0 && msgs.some(m => /Stufe 2/.test(m)));
  const d = hero({ cls: 'Fighter', race: 'Dwarf' });
  assert.strictEqual(R.awardXP(d, 1000), 1000);
});

test('Kombiklasse: EP = Summe beider Tabellen', () => {
  const e = hero({ cls: 'Fighter/Magic-User', race: 'Elf' });
  assert.strictEqual(R.nextLevelXp(e), 2000 + 2500);
});

test('Magier lernt beim Aufstieg neue Zauber, Kleriker erhält Slots', () => {
  RNG.seed(3);
  const c = hero({ cls: 'Cleric' }); c.xp = 1500;
  const msgs = R.levelUp(c);
  assert.strictEqual(c.level, 2);
  assert(msgs.some(m => m.startsWith('Zauberslots')));
  const m = hero({ cls: 'Magic-User' }); m.xp = 2500;
  R.levelUp(m);
  assert.strictEqual(m.spellbook.length, 3);
});

test('Untote vertreiben: Tabelle, null, Stufe > 5', () => {
  assert.strictEqual(R.turnUndeadTarget(1, 'Skeleton'), 13);
  assert.strictEqual(R.turnUndeadTarget(1, 'Wight'), null);
  assert.strictEqual(R.turnUndeadTarget(9, 'Ghoul'), 13);
});

test('Monster-TW: 1d4hp, 1-1, 3+1, 6+3', () => {
  assert.deepStrictEqual(R.parseHD('1d4hp'), { hdNum: 0.5, mod: 0, hpExpr: '1d4', level: 1 });
  assert.strictEqual(R.parseHD('1-1').hpExpr, '1d8-1');
  assert.strictEqual(R.parseHD('3+1').hpExpr, '3d8+1');
  assert.strictEqual(R.parseHD('6+3').hdNum, 6);
  DB.monsters.forEach(def => {
    many(20, () => {
      const m = R.createMonster(def.name);
      assert(m.hp >= 1 && m.ac === def.ac && m.attacks.length === def.attacks.length);
    });
  });
  assert(R.monHas(R.createMonster('Skeleton'), 'undead'));
  assert(R.monHas(R.createMonster('Troll'), 'regenerate'));
});

test('Traglast: Grenzwerte und Bewegung', () => {
  const f = hero({ abilities: { STR: 16, INT: 10, WIS: 10, DEX: 10, CON: 10, CHA: 10 } });
  f.equip.armor = 'Chain Mail';
  let e = R.encumbrance(f, 0);
  assert.strictEqual(e.state, 'light'); assert.strictEqual(e.move, 20);
  e = R.encumbrance(f, 100); assert.strictEqual(e.state, 'heavy'); assert.strictEqual(e.move, 10);
  e = R.encumbrance(f, 200); assert.strictEqual(e.state, 'over'); assert.strictEqual(e.move, 0);
  const h = hero({ race: 'Halfling' });
  assert.deepStrictEqual(R.loadLimits(h), { light: 50, heavy: 100 });
});

/* -------------------------------------------------------------------
 * 3. Spielstand
 * ------------------------------------------------------------------- */
console.log('Spielstand');

test('Vorgefertigte Gruppe ist regelkonform', () => {
  const p = S.premadeParty();
  assert.strictEqual(p.party.length, 4);
  p.party.forEach(h => {
    assert(R.raceCheck(h.race, h.abilities).ok, h.name + ' Volk');
    assert(R.classCheck(h.cls, h.race, h.abilities).ok, h.name + ' Klasse');
    if (h.equip.weapon) assert(R.canUseWeapon(h, h.equip.weapon).ok, h.name + ' Waffe');
    assert(R.canUseArmor(h, h.equip.armor).ok, h.name + ' Rüstung');
    if (h.equip.shield) assert(R.canUseShield(h).ok, h.name + ' Schild');
  });
  S.newGame(p.party, p);
  assert(S.partyMove() >= 20, 'Startgruppe darf nicht überladen sein: ' + S.partyMove());
  assert.strictEqual(S.stepsPerTurn(), 6);
  assert.strictEqual(S.count('Torch'), 12);
  assert.strictEqual(S.data.food, 14);
});

test('Gold in Kupfer exakt (Fackel 0,16 GM)', () => {
  S.newGame([], { gold: 1 });
  for (let i = 0; i < 6; i++) assert(S.spend(0.16));
  assert.strictEqual(S.goldText(), '0,04 GM');
  assert(!S.spend(0.05));
});

test('Startausrüstung wird regelkonform gekauft', () => {
  RNG.seed(5);
  ['Fighter', 'Cleric', 'Magic-User', 'Thief'].forEach(cls => {
    ['Human', 'Dwarf', 'Halfling', 'Elf'].forEach(race => {
      if (!BF.EXT.races[race].classes.includes(cls)) return;
      const h = hero({ cls, race, abilities: { STR: 12, INT: 12, WIS: 12, DEX: 12, CON: 12, CHA: 12 } });
      const kit = S.buyStarterKit(h, 120);
      assert(kit.left >= 0);
      if (h.equip.weapon) assert(R.canUseWeapon(h, h.equip.weapon).ok, `${race} ${cls} ${h.equip.weapon}`);
      if (h.equip.shield) assert(R.canUseShield(h).ok, `${race} ${cls} Schild`);
      assert(R.canUseArmor(h, h.equip.armor).ok);
    });
  });
});

test('Zeit: Licht brennt im Dungeon ab, Fackel wird ersetzt', () => {
  const p = S.premadeParty();
  S.newGame(p.party, p);
  S.options.autoTorch = true;
  assert(S.lightSource('torch'));
  assert.strictEqual(S.count('Torch'), 11);
  const t = S.data.light.turns;
  const msgs = S.advanceTurns(t, { dungeon: true });
  assert(msgs.some(m => /erlischt/.test(m)));
  assert.strictEqual(S.count('Torch'), 10);
  assert(S.lightActive());
});

test('Tageswechsel verbraucht Vorräte und heilt; ohne Vorräte −1 TP', () => {
  const p = S.premadeParty();
  S.newGame(p.party, p);
  p.party[0].hp = 3;
  S.advanceTurns(144, {});
  assert.strictEqual(p.party[0].hp, 4);
  assert.strictEqual(S.data.food, 10);
  S.data.food = 0;
  S.advanceTurns(144, {});
  assert.strictEqual(p.party[0].hp, 3);
});

test('Serialisierung: Speichern und Laden ergibt denselben Stand', () => {
  const p = S.premadeParty();
  S.newGame(p.party, p);
  S.setTileMod('dungeon1', 3, 4, '/');
  S.explored('dungeon1', 4, 3)[5] = 1;
  const str = S.serialize();
  const before = JSON.parse(str);
  S.deserialize(str);
  assert.strictEqual(S.tileMod('dungeon1', 3, 4), '/');
  assert.strictEqual(S.explored('dungeon1', 4, 3)[5], 1);
  assert.deepStrictEqual(JSON.parse(S.serialize()), before);
});

/* -------------------------------------------------------------------
 * 4. Kampf-Engine
 * ------------------------------------------------------------------- */
console.log('Kampf');
function freshParty() {
  const p = S.premadeParty();
  S.newGame(p.party, p);
  return p.party;
}
const inv = { has: n => S.has(n), remove: (n, q) => S.remove(n, q) };

test('Automatische Kämpfe gegen alle Monster enden korrekt', () => {
  RNG.seed(2024);
  let wins = 0, losses = 0, fled = 0;
  DB.monsters.forEach(def => {
    many(15, () => {
      const party = freshParty();
      party.forEach(h => { h.level = 5; h.maxHp = h.hp = 30; });
      const n = def.xp > 200 ? 1 : 3;
      const enemies = Array.from({ length: n }, () => R.createMonster(def.name));
      const eng = new CombatEngine(party, enemies, { inventory: inv, showDice: true, xpMult: 1 });
      const log = eng.runAuto(60);
      assert(eng.result, 'Kampf ohne Ergebnis gegen ' + def.name);
      assert(log.length > 0);
      if (eng.result === 'victory') {
        wins++;
        const r = eng.rewards();
        assert(r.xp >= 0 && r.gold >= 0);
      } else if (eng.result === 'defeat') losses++;
      else fled++;
      party.forEach(h => { assert(h.hp >= 0 && h.hp <= h.maxHp); });
    });
  });
  assert(wins > 0 && losses > 0, `Siege ${wins}, Niederlagen ${losses}`);
});

test('Nat. 1 verfehlt immer, nat. 20 trifft immer', () => {
  const party = freshParty();
  const dragon = R.createMonster('Red Dragon');
  const eng = new CombatEngine(party, [dragon], { inventory: inv });
  const orig = RNG.random;
  try {
    RNG.random = () => 0.999;                       // W20 = 20
    assert.strictEqual(eng.heroAttack(party[3], dragon, []), true);
    const rat = R.createMonster('Giant Rat', { hp: 50 });
    RNG.random = () => 0;                            // W20 = 1
    const ev = [];
    party[0].level = 10;
    assert.strictEqual(eng.heroAttack(party[0], rat, ev), false);
  } finally { RNG.random = orig; }
});

test('Skelette nehmen von Klingenwaffen halben Schaden', () => {
  const party = freshParty();
  const sk = R.createMonster('Skeleton', { hp: 100 });
  const eng = new CombatEngine(party, [sk], { inventory: inv });
  const orig = RNG.random;
  try {
    RNG.random = () => 0.999;                          // Höchstwürfe
    eng.heroAttack(party[0], sk, []);                  // Langschwert 8 + STR 2 = 10 → 5
    assert.strictEqual(sk.hp, 95);
    eng.heroAttack(party[1], sk, []);                  // Kriegshammer 6 + STR 1 = 7 (stumpf)
    assert.strictEqual(sk.hp, 88);
  } finally { RNG.random = orig; }
});

test('Schlaf, Vertreiben, Heilzauber, Weihwasser', () => {
  RNG.seed(11);
  const party = freshParty();
  const gob = [R.createMonster('Goblin'), R.createMonster('Goblin')];
  const eng = new CombatEngine(party, gob, { inventory: inv, noSurprise: true });
  const mu = party[3];
  const sleep = R.findSpell('Sleep');
  mu.spellbook.push('Sleep');
  const ev = [];
  eng.castSpell(mu, { type: 'spell', spell: sleep, target: gob[0] }, ev);
  assert(ev.some(e => e.t === 'msg' && /schläft|widersteht/.test(e.text)));
  assert.strictEqual(R.slotsLeft(mu, 1), 0);

  const sk = [R.createMonster('Skeleton'), R.createMonster('Skeleton')];
  const eng2 = new CombatEngine(party, sk, { inventory: inv, noSurprise: true });
  const orig = RNG.random;
  try {
    RNG.random = () => 0.999;
    const ev2 = [];
    eng2.turnUndead(party[1], ev2);
    assert(sk.every(m => m.cs.turned), 'W20=20 vertreibt Skelette');
  } finally { RNG.random = orig; }

  party[1].level = 2;
  party[0].hp = 1;
  const cure = R.findSpell('Cure Light Wounds');
  const ev3 = [];
  eng.castSpell(party[1], { type: 'spell', spell: cure, target: party[0] }, ev3);
  assert(party[0].hp >= 3);

  const z = R.createMonster('Zombie', { hp: 40 });
  const eng4 = new CombatEngine(party, [z], { inventory: inv });
  const before = S.count('Holy Water');
  try {
    RNG.random = () => 0.999;
    eng4.useItem(party[2], { type: 'item', item: 'Holy Water', target: z }, []);
  } finally { RNG.random = orig; }
  assert.strictEqual(S.count('Holy Water'), before - 1);
  assert(z.hp < 40);
});

test('Initiative: Zombies handeln immer zuletzt', () => {
  RNG.seed(4);
  const party = freshParty();
  const z = [R.createMonster('Zombie'), R.createMonster('Zombie')];
  const eng = new CombatEngine(party, z, { inventory: inv, noSurprise: true });
  eng.autoCommands();
  eng.beginRound();
  const kinds = eng.queue.map(a => a.kind);
  assert.deepStrictEqual(kinds.slice(-2), ['mon', 'mon']);
});

test('Moral: Gegner mit Moral 12 fliehen nie, schwache Gegner manchmal', () => {
  RNG.seed(8);
  let koboldFled = 0;
  many(200, () => {
    const party = freshParty();
    const eng = new CombatEngine(party, [R.createMonster('Kobold')], { inventory: inv, noSurprise: true });
    eng.start();
    if (eng.enemies[0].cs.fled) koboldFled++;
    const eng2 = new CombatEngine(party, [R.createMonster('Skeleton')], { inventory: inv, noSurprise: true });
    eng2.start();
    assert(!eng2.enemies[0].cs.fled);
  });
  assert(koboldFled > 100 && koboldFled < 200, 'Kobold (Moral 6, Unterzahl) flieht bei 2W6 > 6: ' + koboldFled);
});

/* -------------------------------------------------------------------
 * 5. Karten
 * ------------------------------------------------------------------- */
if (BF.Maps) {
  console.log('Karten');
  Object.keys(BF.Maps.defs).forEach(id => {
    const m = BF.Maps.defs[id];
    test(`Karte "${id}": rechteckig, nur bekannte Zeichen`, () => {
      const w = m.rows[0].length;
      m.rows.forEach((r, y) => assert.strictEqual(r.length, w, `Zeile ${y} hat ${r.length} statt ${w} Zeichen`));
      const legend = BF.Maps.legend[m.type];
      m.rows.forEach((r, y) => r.split('').forEach((c, x) => assert(legend[c], `Unbekanntes Zeichen '${c}' bei ${x},${y}`)));
    });
  });
  test('Alle wichtigen Orte sind erreichbar (ohne Geheimtüren)', () => {
    const res = BF.Maps.validate();
    assert.deepStrictEqual(res.errors, []);
  });
}

/* -------------------------------------------------------------------
 * 6. Grafikdaten (ohne DOM prüfbar)
 * ------------------------------------------------------------------- */
if (BF.GFX) {
  console.log('Grafik');
  test('Alle Sprites: 16×16, gültige Zeichen, Palette vorhanden, max. 4 Farben', () => {
    const ids = Object.keys(BF.GFX.defs);
    assert(ids.length > 60, 'zu wenige Sprites: ' + ids.length);
    ids.forEach(id => {
      const d = BF.GFX.defs[id];
      assert.strictEqual(d.rows.length, 16, id + ': Zeilen');
      d.rows.forEach((r, y) => {
        assert.strictEqual(r.length, 16, `${id}: Zeile ${y} hat ${r.length} Zeichen`);
        assert(/^[.0-3]+$/.test(r), `${id}: ungültiges Zeichen in Zeile ${y}`);
        r.split('').forEach(c => { if (c !== '.') assert(d.pal[+c], `${id}: Farbe ${c} fehlt`); });
      });
      assert(d.pal.length <= 4, id + ': mehr als 4 Farben');
    });
  });
  test('Jedes Tile der Kartenlegenden und jedes Monster hat ein Sprite', () => {
    Object.values(BF.Maps.legend).forEach(L => Object.values(L).forEach(t => assert(BF.GFX.has(t.sprite) || BF.GFX.has(t.sprite + '_tl'), t.sprite)));
    DB.monsters.forEach(m => assert(BF.GFX.has(BF.EXT.monsterInfo[m.name].sprite), m.name));
    BF.Maps.defs.town.npcs.forEach(n => assert(BF.GFX.has(n.sprite), n.sprite));
  });
  test('Font: alle Glyphen 5×8, Texte der Datenbank darstellbar', () => {
    Object.keys(BF.Font.glyphs).forEach(ch => {
      const g = BF.Font.glyphs[ch];
      assert.strictEqual(g.length, 8, ch);
      g.forEach(r => assert(/^[#.]{5}$/.test(r), ch + ': ' + r));
    });
    const texts = [].concat(...['cls', 'race', 'item', 'monster', 'monsterPl', 'spell', 'save', 'skill'].map(k => Object.values(BF.T[k])));
    texts.forEach(t => t.split('').forEach(c => assert(BF.Font.glyphs[c], `Glyphe '${c}' fehlt (${t})`)));
  });
  test('Alle Sonderzeichen in Spieltexten existieren im Pixelfont', () => {
    const fs = require('fs');
    fs.readdirSync(JS).filter(f => f.endsWith('.js') && f !== 'font.js').forEach(f => {
      const src = fs.readFileSync(path.join(JS, f), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')            // Blockkommentare
        .split('\n').map(l => l.replace(/\s\/\/.*$/, '')).join('\n');   // Zeilenkommentare
      const missing = new Set();
      for (const ch of src) if (ch.charCodeAt(0) > 127 && !BF.Font.glyphs[ch]) missing.add(ch);
      assert.deepStrictEqual([...missing], [], f + ': fehlende Glyphen');
    });
  });
  test('Musik: alle Spuren eines Stücks sind gleich lang', () => {
    require(path.join(JS, 'audio.js'));
    Object.keys(BF.SONGS).forEach(id => {
      const lens = BF.SONGS[id].tracks.map(t => t.parsed.len);
      assert(lens.every(l => l === lens[0]), id + ': ' + lens.join('/'));
      BF.SONGS[id].tracks.forEach(t => t.parsed.ev.forEach(e => assert(e.note !== null || t.wave === 'noise', id + ': ungültige Note')));
    });
  });
}

console.log(`\n${passed} bestanden, ${failed} fehlgeschlagen`);
process.exit(failed ? 1 : 0);
