/* =====================================================================
 * scene_town.js — Stadtdienste in Eichenfurt
 * ---------------------------------------------------------------------
 * Waffenschmied (Waffen, Rüstungen, Schilde), Krämer (Ausrüstung),
 * Gasthaus (Übernachten / Bettruhe, Speichern), Tempel (Heilung,
 * Wiederbeleben, Fluch brechen, Krankheit heilen, Weihwasser).
 * Alle Dialoge laufen über den Widget-Stapel der Erkundungsszene.
 * ===================================================================== */
(function (BF) {
  'use strict';
  const R = BF.Rules, S = BF.State, DB = BF.GAME_DB, UI = BF.UI;
  const sfx = id => BF.Audio.sfx(id);
  const fmt = gp => S.fmtGold(gp);

  /* ---------------- Waffenschmied ---------------- */
  function weaponShop(sc, npc) {
    sc.ask(`${npc.name}: Was darf's sein? (Gold: ${S.goldText()})`, [
      { label: 'Kaufen', value: 'buy' }, { label: 'Verkaufen', value: 'sell' }, { label: 'Tschüss', value: null }
    ], v => {
      if (v === 'buy') buyGear(sc, () => weaponShop(sc, npc));
      else if (v === 'sell') sell(sc, () => weaponShop(sc, npc));
      else sc.say(`${npc.name}: Möge eure Klinge scharf bleiben!`);
    });
  }
  function buyGear(sc, back) {
    const stock = DB.equipment.weapons.map(w => ({ name: w.name, price: w.price, info: w.damage.replace('d', 'W') }))
      .concat(DB.equipment.armor.filter(a => a.name !== 'No Armor').map(a => ({ name: a.name, price: a.price, info: a.ac_bonus ? 'RK+1' : 'RK' + a.ac })));
    const m = new UI.Menu({
      x: 8, y: 8, w: 240, rows: 12, title: `Waffen & Rüstungen (${S.goldText()})`,
      items: stock.map(s => ({ label: `${BF.tr('item', s.name)} ${s.info}`, value: s, right: fmt(s.price), enabled: S.canAfford(s.price) })),
      onCancel: () => { sc.pop(m); back(); },
      onSelect: it => {
        const s = it.value;
        const d = R.itemDef(s.name);
        BF.chooseHero(sc, 'Für wen?', h => {
          if (!h) return;
          const ok = d.kind === 'weapon' ? R.canUseWeapon(h, s.name) : d.kind === 'armor' ? R.canUseArmor(h, s.name) : R.canUseShield(h);
          if (!ok.ok) { sfx('error'); sc.say(`${h.name} kann das nicht benutzen (${ok.reason}).`); return; }
          if (d.kind === 'shield' && h.equip.shield) { sc.say(`${h.name} trägt bereits einen Schild.`); return; }
          const cmp = compare(h, d);
          sc.confirm(`${BF.tr('item', s.name)} für ${fmt(s.price)} kaufen? ${cmp}`, yes => {
            if (!yes) return;
            if (!S.spend(s.price)) { sfx('error'); sc.say('Nicht genug Gold!'); return; }
            const old = equip(h, d, s.name);
            sfx('buy');
            refresh();
            sc.say(`${h.name} rüstet ${BF.tr('item', s.name)} aus.` + (old.length ? ` (${old.map(o => BF.tr('item', o)).join(', ')} ins Gepäck - verkaufen?)` : ''));
          });
        }, {
          x: 104, y: 120,
          right: h => {
            const ok = d.kind === 'weapon' ? R.canUseWeapon(h, s.name) : d.kind === 'armor' ? R.canUseArmor(h, s.name) : R.canUseShield(h);
            return ok.ok ? 'OK' : '--';
          }
        });
      }
    });
    function refresh() {
      m.title = `Waffen & Rüstungen (${S.goldText()})`;
      m.items.forEach(x => { x.enabled = S.canAfford(x.value.price); });
    }
    sc.push(m);
  }
  function compare(h, d) {
    if (d.kind === 'weapon') {
      const cur = R.heroWeapon(h);
      return `(Schaden ${cur.damage.replace('d', 'W')} → ${d.def.damage.replace('d', 'W')})`;
    }
    if (d.kind === 'armor') {
      const tmp = Object.assign({}, h, { equip: Object.assign({}, h.equip, { armor: d.name }) });
      return `(RK ${R.armorClass(h)} → ${R.armorClass(tmp)})`;
    }
    return `(RK ${R.armorClass(h)} → ${R.armorClass(h) + 1})`;
  }
  /** Rüstet aus; alte Ausrüstung kommt ins Gepäck. Liefert Liste der abgelegten Teile. */
  function equip(h, d, name) {
    const old = [];
    if (d.kind === 'weapon') {
      if (h.equip.weapon) { S.add(h.equip.weapon, 1); old.push(h.equip.weapon); }
      h.equip.weapon = name;
      if (h.equip.shield && !R.canUseShield(h).ok) { h.equip.shield = false; S.add('Shield', 1); old.push('Shield'); }
    } else if (d.kind === 'armor') {
      if (h.equip.armor && h.equip.armor !== 'No Armor') { S.add(h.equip.armor, 1); old.push(h.equip.armor); }
      h.equip.armor = name;
    } else {
      h.equip.shield = true;
    }
    return old;
  }
  function sell(sc, back) {
    const build = () => S.packList().filter(e => e.def).map(e => ({
      label: BF.tr('item', e.name), value: e.name, right: `${e.qty}× ${fmt(e.def.price / 2)}`
    }));
    const items = build();
    if (!items.length) { sc.say('Ihr habt nichts zu verkaufen.', back); return; }
    const m = new UI.Menu({
      x: 8, y: 8, w: 240, rows: 10, title: `Verkaufen - halber Preis (${S.goldText()})`, items,
      onCancel: () => { sc.pop(m); back(); },
      onSelect: it => {
        const d = R.itemDef(it.value);
        S.remove(it.value, 1);
        S.addGold(d.price / 2);
        sfx('buy');
        m.items = build();
        m.title = `Verkaufen - halber Preis (${S.goldText()})`;
        if (!m.items.length) { sc.pop(m); back(); }
        else m.index = Math.min(m.index, m.items.length - 1);
      }
    });
    sc.push(m);
  }

  /* ---------------- Krämer ---------------- */
  function itemShop(sc, npc) {
    sc.ask(`${npc.name}: Womit kann ich dienen? (Gold: ${S.goldText()})`, [
      { label: 'Kaufen', value: 'buy' }, { label: 'Verkaufen', value: 'sell' }, { label: 'Tschüss', value: null }
    ], v => {
      if (v === 'buy') buyItems(sc, () => itemShop(sc, npc));
      else if (v === 'sell') sell(sc, () => itemShop(sc, npc));
      else sc.say(`${npc.name}: Gute Reise, und vergesst die Fackeln nicht!`);
    });
  }
  function buyItems(sc, back) {
    const stock = DB.equipment.items.filter(i => i.name !== 'Holy Water');
    const m = new UI.Menu({
      x: 8, y: 8, w: 240, rows: stock.length, title: `Krämerladen (${S.goldText()})`,
      items: stock.map(i => ({ label: BF.tr('item', i.name), value: i, right: fmt(i.price) })),
      onCancel: () => { sc.pop(m); back(); },
      onSelect: it => quantity(sc, it.value, () => { m.title = `Krämerladen (${S.goldText()})`; })
    });
    sc.push(m);
  }
  /** Mengenauswahl mit ◀ ▶ (±1) und ▲ ▼ (±5) */
  function quantity(sc, item, done) {
    let n = 1;
    const max = () => Math.max(1, Math.floor(S.gold() / item.price + 1e-9));
    const panel = new UI.Panel({
      onKey: btn => {
        if (btn === 'left') n = Math.max(1, n - 1);
        else if (btn === 'right') n = Math.min(99, n + 1);
        else if (btn === 'up') n = Math.min(99, n + 5);
        else if (btn === 'down') n = Math.max(1, n - 5);
        else if (btn === 'b') { sfx('cancel'); sc.pop(panel); done(); return; }
        else if (btn === 'a') {
          const cost = Math.round(item.price * n * 100) / 100;
          if (!S.spend(cost)) { sfx('error'); n = Math.min(n, max()); return; }
          S.add(item.name, n);
          sfx('buy');
          sc.pop(panel);
          done();
          sc.say(`Gekauft: ${n}× ${BF.tr('item', item.name)} für ${fmt(cost)}.`);
          return;
        }
        sfx('cursor');
      },
      onDraw: ctx => {
        const G = BF.GFX, P = BF.PAL;
        G.window(ctx, 40, 150, 176, 56, { title: 'Menge' });
        G.text(ctx, `${BF.tr('item', item.name)}`, 50, 162, P.white);
        G.text(ctx, `< ${n} >  = ${fmt(Math.round(item.price * n * 100) / 100)}`, 50, 174, S.canAfford(item.price * n) ? P.gold : P.bred);
        G.text(ctx, '</>: 1   \x12/\x11: 5', 50, 186, P.gray);
      }
    });
    sc.push(panel);
  }

  /* ---------------- Gasthaus ---------------- */
  function inn(sc, npc) {
    const n = S.living().length;
    const night = n * 1, week = n * 10;
    sc.ask(`${npc.name}: Ein Zimmer für die Nacht? (Gold: ${S.goldText()})`, [
      { label: 'Übernachten (+1 TP, Zauber)', value: 'night', right: fmt(night), enabled: S.canAfford(night) },
      { label: 'Bettruhe 1 Woche (+14 TP)', value: 'week', right: fmt(week), enabled: S.canAfford(week) },
      { label: 'Gästebuch (Speichern)', value: 'save' },
      { label: 'Tschüss', value: null }
    ], v => {
      if (v === 'night' || v === 'week') {
        S.spend(v === 'night' ? night : week);
        BF.Game.fade(() => {
          const msgs = [];
          if (v === 'night') {
            // bis zum nächsten Morgen (08:00) schlafen
            const day = BF.EXT.turnsPerDay;
            const t = S.data.turns % day;
            const toMorning = (t < 48 ? 48 - t : day - t + 48);
            msgs.push(...S.advanceTurns(toMorning, { inn: true }));
          } else {
            msgs.push(...S.advanceTurns(BF.EXT.turnsPerDay * 7, { inn: true, bedRest: true }));
          }
          S.living().forEach(h => R.restoreSlots(h));
          S.refillWater();
          sfx('heal');
          sc.say([v === 'night' ? 'Ihr schlaft tief und fest. Ein neuer Morgen bricht an!' : 'Eine Woche Bettruhe tut gut. Alle sind erholt!',
            S.living().map(h => `${h.name} ${h.hp}/${h.maxHp}`).join(', ')].concat(msgs));
        });
      } else if (v === 'save') {
        if (S.save()) { sfx('save'); sc.say(`${npc.name}: Euer Abenteuer ist im Gästebuch verzeichnet.`); }
      } else sc.say(`${npc.name}: Bis bald im Hinkenden Greif!`);
    });
  }

  /* ---------------- Tempel ---------------- */
  function temple(sc, npc) {
    const anyDead = S.party.some(h => h.status.dead);
    const anyCursed = S.party.some(h => h.status.cursed);
    const anySick = S.party.some(h => h.status.diseased);
    sc.ask(`${npc.name}: Wie kann der Tempel helfen? (Gold: ${S.goldText()})`, [
      { label: 'Heilung (1W6+1 TP)', value: 'heal', right: fmt(10) },
      { label: 'Wiederbeleben', value: 'raise', right: '100/Stufe', enabled: anyDead },
      { label: 'Fluch brechen', value: 'curse', right: fmt(50), enabled: anyCursed },
      { label: 'Krankheit heilen', value: 'sick', right: fmt(30), enabled: anySick },
      { label: 'Weihwasser kaufen', value: 'water', right: fmt(10) },
      { label: 'Tschüss', value: null }
    ], v => {
      const back = () => temple(sc, npc);
      const pay = (gp, fn) => {
        if (!S.spend(gp)) { sfx('error'); sc.say('Der Tempel braucht eine angemessene Spende. (Nicht genug Gold)', back); return; }
        fn();
      };
      if (v === 'heal') {
        BF.chooseHero(sc, 'Wen heilen?', h => {
          if (!h) return back();
          pay(10, () => {
            const amt = BF.rollDice('1d6+1');
            h.hp = Math.min(h.maxHp, h.hp + amt);
            sfx('heal');
            sc.say(`${npc.name} wirkt Leichte Wunden heilen: ${h.name} +${amt} TP.`, back);
          });
        }, { ok: h => R.isAlive(h) && h.hp < h.maxHp, x: 104, y: 120 });
      } else if (v === 'raise') {
        BF.chooseHero(sc, 'Wen erwecken?', h => {
          if (!h) return back();
          pay(100 * h.level, () => {
            h.status.dead = false;
            h.hp = 1;
            sfx('levelup');
            sc.say([`${npc.name} betet lange am Altar ...`, `${h.name} kehrt ins Leben zurück! (1 TP - Bettruhe empfohlen)`], back);
          });
        }, { ok: h => h.status.dead, right: h => h.status.dead ? fmt(100 * h.level) : '-', x: 104, y: 120 });
      } else if (v === 'curse') {
        BF.chooseHero(sc, 'Fluch brechen', h => {
          if (!h) return back();
          pay(50, () => { h.status.cursed = false; sfx('holy'); sc.say(`Der Fluch weicht von ${h.name}.`, back); });
        }, { ok: h => h.status.cursed, x: 104, y: 120 });
      } else if (v === 'sick') {
        BF.chooseHero(sc, 'Krankheit heilen', h => {
          if (!h) return back();
          pay(30, () => { h.status.diseased = false; sfx('holy'); sc.say(`${h.name} ist wieder gesund.`, back); });
        }, { ok: h => h.status.diseased, x: 104, y: 120 });
      } else if (v === 'water') {
        pay(10, () => { S.add('Holy Water', 1); sfx('buy'); sc.say('Eine Phiole geweihten Wassers. Wirksam gegen Untote!', back); });
      } else sc.say(`${npc.name}: Geht mit dem Licht.`);
    });
  }

  BF.Town = {
    open(sc, action, npc) {
      ({ shop_weapons: weaponShop, shop_items: itemShop, inn, temple })[action](sc, npc);
    }
  };
})(globalThis.BF = globalThis.BF || {});
