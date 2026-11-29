/* =====================================================================
 * scene_menu.js — MENU_OVERLAY
 * ---------------------------------------------------------------------
 * Status · Ausrüstung · Gegenstände · Zauber · Traglast · Suchen ·
 * Rasten · Speichern · Optionen. Liegt transparent über der Erkundung.
 * ===================================================================== */
(function (BF) {
  'use strict';
  const G = BF.GFX, P = BF.PAL, R = BF.Rules, S = BF.State, UI = BF.UI;
  const Game = BF.Game;
  const sfx = id => BF.Audio.sfx(id);
  const ONOFF = v => (v ? 'AN' : 'AUS');

  /** Heldenauswahl als Menü. right(h) liefert Zusatztext, ok(h) die Wählbarkeit. */
  function chooseHero(layer, title, cb, o) {
    o = o || {};
    const m = new UI.Menu({
      x: o.x !== undefined ? o.x : 104, y: o.y !== undefined ? o.y : 60, w: o.w || 148, title,
      items: S.party.map(h => ({
        label: h.name, value: h,
        right: o.right ? o.right(h) : `TP ${h.hp}/${h.maxHp}`,
        enabled: o.ok ? o.ok(h) : true
      })),
      onCancel: () => { layer.pop(m); cb(null); },
      onSelect: it => { layer.pop(m); cb(it.value); }
    });
    layer.push(m);
    return m;
  }

  /* ---------------- Optionen (auch vom Titelbildschirm) ---------------- */
  BF.openOptions = function (layer, done) {
    const o = S.options;
    const speeds = ['', 'langsam', 'mittel', 'schnell'];
    const items = () => [
      { label: 'Musik', value: 'music', right: ONOFF(o.music) },
      { label: 'Soundeffekte', value: 'sfx', right: ONOFF(o.sfx) },
      { label: 'EP-Faktor', value: 'xp', right: 'x' + o.xpMult + (o.xpMult === 1 ? ' BFRPG' : o.xpMult === 5 ? ' Demo' : '') },
      { label: 'Schatz-EP (1GM=1EP)', value: 'txp', right: ONOFF(o.treasureXP) },
      { label: 'Würfeldetails', value: 'dice', right: ONOFF(o.showDice) },
      { label: 'Textgeschw.', value: 'speed', right: speeds[o.textSpeed] },
      { label: 'Auto-Fackel', value: 'torch', right: ONOFF(o.autoTorch) },
      { label: 'Zurück', value: 'back' }
    ];
    const m = new UI.Menu({
      x: 16, y: 40, w: 224, title: 'Optionen', items: items(),
      onCancel: () => { layer.pop(m); S.saveOptions(); done && done(); },
      onSelect: it => {
        switch (it.value) {
          case 'music': o.music = !o.music; BF.Audio.setMusic(o.music); break;
          case 'sfx': o.sfx = !o.sfx; BF.Audio.setSfx(o.sfx); break;
          case 'xp': { const seq = [1, 2, 5, 10]; o.xpMult = seq[(seq.indexOf(o.xpMult) + 1) % seq.length]; break; }
          case 'txp': o.treasureXP = !o.treasureXP; break;
          case 'dice': o.showDice = !o.showDice; break;
          case 'speed': o.textSpeed = o.textSpeed % 3 + 1; break;
          case 'torch': o.autoTorch = !o.autoTorch; break;
          case 'back': layer.pop(m); S.saveOptions(); done && done(); return;
        }
        m.items = items();
        S.saveOptions();
      }
    });
    layer.push(m);
  };
  BF.chooseHero = chooseHero;

  class MenuOverlay extends UI.Layered {
    constructor(explore) {
      super();
      this.mode = BF.MODES.MENU;
      this.transparent = true;
      this.ex = explore;
    }
    enter() { this.openMain(); }
    close() { Game.pop(this); }

    openMain() {
      const dungeon = this.ex.isDungeon();
      const m = new UI.Menu({
        x: 4, y: 4, w: 96, title: 'Menü',
        items: [
          { label: 'Status', value: 'status' },
          { label: 'Ausrüstung', value: 'equip' },
          { label: 'Gegenstände', value: 'items' },
          { label: 'Zauber', value: 'spells' },
          { label: 'Traglast', value: 'load' },
          { label: 'Suchen', value: 'search', enabled: dungeon },
          { label: 'Rasten', value: 'rest', enabled: this.ex.type !== 'town' },
          { label: 'Speichern', value: 'save' },
          { label: 'Optionen', value: 'options' }
        ],
        onCancel: () => this.close(),
        onSelect: it => this.choose(it.value)
      });
      this.main = m;
      this.push(m);
    }
    choose(v) {
      switch (v) {
        case 'status': chooseHero(this, 'Status', h => h && this.statusPage(h)); break;
        case 'equip': chooseHero(this, 'Ausrüstung', h => h && this.equipMenu(h), { right: h => BF.T.clsShort[h.cls] }); break;
        case 'items': this.itemsMenu(); break;
        case 'spells': this.spellCasterMenu(); break;
        case 'load': this.loadPage(); break;
        case 'search': this.close(); this.ex.search(); break;
        case 'rest':
          this.confirm('8 Stunden rasten? (Zauber werden erneuert, Wachen können überrascht werden)', ok => {
            if (ok) { this.close(); this.ex.rest(); }
          });
          break;
        case 'save':
          if (S.save()) { sfx('save'); this.say('Spielstand gespeichert.'); }
          else this.say('Speichern fehlgeschlagen (localStorage nicht verfügbar).');
          break;
        case 'options': BF.openOptions(this); break;
      }
    }

    /* ---------------- Status ---------------- */
    statusPage(hero) {
      let idx = S.party.indexOf(hero);
      const panel = new UI.Panel({
        onKey: btn => {
          if (btn === 'left' || btn === 'up') { idx = (idx + S.party.length - 1) % S.party.length; sfx('cursor'); }
          else if (btn === 'right' || btn === 'down') { idx = (idx + 1) % S.party.length; sfx('cursor'); }
          else if (btn === 'a' || btn === 'b') { sfx('cancel'); this.pop(panel); }
        },
        onDraw: ctx => this.drawStatus(ctx, S.party[idx])
      });
      this.push(panel);
    }
    drawStatus(ctx, h) {
      G.window(ctx, 0, 0, 256, 240, { title: 'Status' });
      BF.Sprites.drawHero(ctx, h, 12, 14, { scale: 2 });
      G.text(ctx, h.name, 52, 14, P.gold, 2);
      G.text(ctx, `${BF.tr('race', h.race)} ${BF.tr('cls', h.cls)}`, 52, 34, P.white);
      const nx = R.nextLevelXp(h);
      G.text(ctx, `Stufe ${h.level}   EP ${h.xp}/${nx === Infinity ? '-' : nx}`, 52, 44, P.white);
      const enc = S.enc(h);
      G.text(ctx, `TP ${h.hp}/${h.maxHp}  RK ${R.armorClass(h)}  AB +${R.attackBonus(h)}  Bew ${enc.move}'`, 12, 58, UI.hpColor(h));
      R.STATS.forEach((s, i) => {
        const x = 12 + (i % 3) * 80, y = 72 + Math.floor(i / 3) * 10;
        const mod = R.abilityMod(h.abilities[s]);
        G.text(ctx, `${s} ${String(h.abilities[s]).padStart(2)} (${R.fmtMod(mod)})`, x, y, mod > 0 ? P.lgreen : mod < 0 ? P.salmon : P.white);
      });
      const w = R.heroWeapon(h);
      const dmgMod = (R.isRanged(w) ? 0 : R.abilityMod(h.abilities.STR)) + (w.magic || 0);
      G.text(ctx, `Waffe:   ${BF.tr('item', w.fullName)} (${w.damage.replace('d', 'W')}${dmgMod ? R.fmtMod(dmgMod) : ''})`, 12, 96, P.white);
      G.text(ctx, `Rüstung: ${BF.tr('item', h.equip.armor)}${h.equip.shield ? ' + Schild' : ''}`, 12, 106, P.white);
      G.text(ctx, 'Rettungswürfe (W20 ≥):', 12, 120, P.gold);
      const st = R.saveTargets(h);
      const SHORT = { death_poison: 'Tod/Gift', wands: 'Stäbe', paralysis_petrify: 'Lähmung', dragon_breath: 'Odem', spells: 'Zauber' };
      R.SAVE_TYPES.forEach((k, i) => {
        const b = R.saveBonus(h, k);
        const x = 12 + (i % 2) * 122, y = 130 + Math.floor(i / 2) * 10;
        G.text(ctx, SHORT[k], x, y, P.lgray);
        G.textRight(ctx, `${st[k]}${b ? '(' + R.fmtMod(b) + ')' : ''}`, x + 108, y, P.white);
      });
      let y = 164;
      const sk = R.thiefSkills(h);
      if (sk) {
        G.text(ctx, 'Diebesfertigkeiten:', 12, y, P.gold);
        y += 10;
        Object.keys(sk).forEach((k, i) => {
          G.text(ctx, `${BF.tr('skill', k)} ${sk[k]}%`, 12 + (i % 2) * 120, y + Math.floor(i / 2) * 9, P.lgray);
        });
        y += 40;
      }
      const ct = R.casterType(h);
      if (ct && !sk) {
        const slots = R.spellSlots(h);
        G.text(ctx, 'Zauberslots: ' + (slots.some(n => n) ? slots.map((n, i) => n ? `${i + 1}.Grad ${R.slotsLeft(h, i + 1)}/${n}` : '').filter(Boolean).join('  ') : 'noch keine'), 12, y, P.sky);
        y += 10;
      }
      const notes = [];
      if (R.darkvision(h)) notes.push(`Dunkelsicht ${R.darkvision(h)}'`);
      if (h.status.dead) notes.push('TOT');
      if (h.status.diseased) notes.push('krank');
      if (h.status.cursed) notes.push('verflucht');
      if (notes.length) G.text(ctx, notes.join(', '), 12, Math.min(y, 216), P.salmon);
      G.text(ctx, '< > Held wechseln', 150, 226, P.gray);
    }

    /* ---------------- Ausrüstung ---------------- */
    equipMenu(h) {
      const items = () => [
        { label: 'Waffe', value: 'weapon', right: BF.tr('item', h.equip.weapon || 'Fists') },
        { label: 'Rüstung', value: 'armor', right: BF.tr('item', h.equip.armor) },
        { label: 'Schild', value: 'shield', right: h.equip.shield ? 'Ja' : 'Nein' }
      ];
      const m = new UI.Menu({
        x: 32, y: 120, w: 216, title: `${h.name} (RK ${R.armorClass(h)})`, items: items(),
        onCancel: () => this.pop(m),
        onSelect: it => this.equipSlot(h, it.value, () => { m.items = items(); m.title = `${h.name} (RK ${R.armorClass(h)})`; })
      });
      this.push(m);
    }
    equipSlot(h, slot, refresh) {
      const kind = slot;
      const cands = S.packList().filter(e => e.def && e.def.kind === kind);
      const opts = cands.map(e => {
        const ok = kind === 'weapon' ? R.canUseWeapon(h, e.name) : kind === 'armor' ? R.canUseArmor(h, e.name) : R.canUseShield(h);
        return { label: BF.tr('item', e.name), value: e.name, enabled: ok.ok, right: ok.ok ? 'x' + e.qty : ok.reason };
      });
      const current = kind === 'weapon' ? h.equip.weapon : kind === 'armor' ? (h.equip.armor !== 'No Armor' ? h.equip.armor : null) : (h.equip.shield ? 'Shield' : null);
      if (current) opts.push({ label: 'Ablegen', value: '__off' });
      if (!opts.length) { this.say('Keine passenden Gegenstände im Gepäck.'); return; }
      this.ask(null, opts, v => {
        if (!v) return;
        if (kind === 'weapon') {
          if (h.equip.weapon) S.add(h.equip.weapon, 1);
          if (v === '__off') h.equip.weapon = null;
          else {
            S.remove(v, 1);
            h.equip.weapon = v;
            if (h.equip.shield && !R.canUseShield(h).ok) { h.equip.shield = false; S.add('Shield', 1); this.say('Zweihandwaffe: Der Schild kommt ins Gepäck.'); }
          }
        } else if (kind === 'armor') {
          if (h.equip.armor && h.equip.armor !== 'No Armor') S.add(h.equip.armor, 1);
          if (v === '__off') h.equip.armor = 'No Armor';
          else { S.remove(v, 1); h.equip.armor = v; }
        } else {
          if (v === '__off') { h.equip.shield = false; S.add('Shield', 1); }
          else if (!h.equip.shield) { S.remove('Shield', 1); h.equip.shield = true; }
        }
        sfx('confirm');
        refresh();
      }, { x: 40, y: 40, w: 208, title: 'Wählen' });
    }

    /* ---------------- Gegenstände ---------------- */
    itemsMenu() {
      const build = () => {
        const list = S.packList().map(e => ({ label: BF.tr('item', e.name), value: e.name, right: e.qty }));
        list.push({ label: `Rationen: ${S.data.food} Tage`, value: '__food', color: P.lgray });
        list.push({ label: `Wasser: ${S.data.water}/${S.data.waterskins}`, value: '__water', color: P.lgray });
        return list;
      };
      const m = new UI.Menu({
        x: 40, y: 4, w: 212, rows: 12, title: `Gepäck (${S.goldText()})`, items: build(),
        onCancel: () => this.pop(m),
        onSelect: it => this.itemAction(it.value, () => { m.items = build(); m.index = Math.min(m.index, m.items.length - 1); m.title = `Gepäck (${S.goldText()})`; })
      });
      this.push(m);
    }
    itemAction(name, refresh) {
      if (name === '__food') { this.say('Rationen werden täglich verbraucht (1 pro Held). Ohne Verpflegung gibt es keine Heilung, sondern -1 TP pro Tag.'); return; }
      if (name === '__water') { this.say('Wasserschläuche werden täglich verbraucht und in der Stadt kostenlos aufgefüllt.'); return; }
      const d = R.itemDef(name);
      const opts = [];
      const usable = ['Potion of Healing', 'Torch', 'Lantern', 'Oil Flask'].includes(name) || (d && d.kind === 'scroll');
      if (usable) opts.push({ label: 'Benutzen', value: 'use' });
      if (d && ['weapon', 'armor', 'shield'].includes(d.kind)) opts.push({ label: 'Ausrüsten', value: 'equip' });
      opts.push({ label: 'Info', value: 'info' }, { label: 'Wegwerfen (1)', value: 'drop' });
      this.ask(BF.tr('item', name), opts, v => {
        if (v === 'use') this.useItem(name, refresh);
        else if (v === 'equip') {
          const slot = d.kind;
          chooseHero(this, 'Wer?', h => { if (h) this.equipSlot(h, slot, refresh); });
        } else if (v === 'info') this.say(this.itemInfo(name, d));
        else if (v === 'drop') { S.remove(name, 1); sfx('cancel'); refresh(); }
      });
    }
    itemInfo(name, d) {
      if (!d) return name;
      const g = `${String(d.weight).replace('.', ',')} Pfd., ${S.fmtGold(d.price)}`;
      if (d.kind === 'weapon') return `${BF.tr('item', name)}: Schaden ${d.def.damage.replace('d', 'W')}${d.def.magic ? '+' + d.def.magic : ''}, Größe ${d.def.size}, ${d.def.type === 'ranged' ? 'Fernkampf' : 'Nahkampf'}. ${g}`;
      if (d.kind === 'armor') return `${BF.tr('item', name)}: RK ${d.def.ac}, Bewegung ${d.def.move_light}'/${d.def.move_heavy}'. ${g}`;
      if (d.kind === 'shield') return `Schild: RK +1. Nicht mit Zweihandwaffen. ${g}`;
      if (d.kind === 'scroll') return `Eine Schriftrolle mit dem Zauber "${BF.tr('spell', d.def.spell)}". Ein Magier kann sie mit "Magie lesen" ins Zauberbuch übertragen.`;
      const info = {
        'Torch': "Brennt 1W4+4 Turns, Lichtradius 30'.",
        'Lantern': "Lichtradius 30'. Braucht Öl (18+1W6 Turns pro Flasche).",
        'Oil Flask': 'Brennstoff für die Laterne oder Wurfwaffe (1W8 Feuer + 1W8 nächste Runde).',
        'Holy Water': 'Im Kampf werfen: 1W8 Schaden gegen Untote.',
        "Thieves' Picks": 'Nötig, damit Diebe Schlösser knacken können.',
        'Potion of Healing': 'Heilt 1W6+1 TP (auch im Kampf).'
      };
      return `${BF.tr('item', name)}: ${info[name] || ''} ${g}`;
    }
    useItem(name, refresh) {
      const d = R.itemDef(name);
      if (name === 'Potion of Healing') {
        chooseHero(this, 'Wer trinkt?', h => {
          if (!h) return;
          if (!R.isAlive(h)) { this.say(`Für ${h.name} kommt jede Hilfe zu spät.`); return; }
          S.remove(name, 1);
          const amt = BF.rollDice('1d6+1');
          h.hp = Math.min(h.maxHp, h.hp + amt);
          sfx('heal');
          this.say(`${h.name} erhält ${amt} TP zurück.`);
          refresh();
        }, { ok: h => R.isAlive(h) });
      } else if (name === 'Torch' || name === 'Lantern' || name === 'Oil Flask') {
        const kind = name === 'Torch' ? 'torch' : 'lantern';
        if (S.lightActive()) {
          this.confirm(`Es brennt bereits Licht (${S.lightText()}). Ersetzen?`, ok => { if (ok) this.lightUp(kind, refresh); });
        } else this.lightUp(kind, refresh);
      } else if (d && d.kind === 'scroll') {
        const spell = d.def.spell;
        chooseHero(this, 'Wer liest?', h => {
          if (!h) return;
          S.remove(name, 1);
          h.spellbook.push(spell);
          sfx('spell');
          this.say(`${h.name} liest die Rolle mit "Magie lesen" und überträgt "${BF.tr('spell', spell)}" ins Zauberbuch!`);
          refresh();
        }, {
          ok: h => R.isAlive(h) && (h.spellbook || []).includes('Read Magic') && !h.spellbook.includes(spell),
          right: h => !(h.spellbook || []).includes('Read Magic') ? 'kein Magier' : h.spellbook.includes(spell) ? 'bekannt' : 'OK'
        });
      }
    }
    lightUp(kind, refresh) {
      const m = S.lightSource(kind);
      if (!m) { this.say(kind === 'lantern' ? 'Dafür braucht ihr eine Laterne und eine Ölflasche.' : 'Keine Fackeln mehr!'); return; }
      sfx('torch');
      this.ex.computeVisibility();
      this.say(m + (this.ex.isDungeon() ? '' : ' (Licht brennt nur im Dungeon ab.)'));
      refresh();
    }

    /* ---------------- Zauber ---------------- */
    spellCasterMenu() {
      const casters = S.party.filter(h => R.casterType(h));
      if (!casters.length) { this.say('Niemand in der Gruppe kann zaubern.'); return; }
      chooseHero(this, 'Wer zaubert?', h => { if (h) this.spellList(h); }, {
        ok: h => !!R.casterType(h) && R.isAlive(h),
        right: h => {
          const s = R.spellSlots(h);
          return R.casterType(h) ? s.map((n, i) => n ? `${R.slotsLeft(h, i + 1)}/${n}` : null).filter(Boolean).join(' ') || '-' : '-';
        }
      });
    }
    spellList(h) {
      const known = R.knownSpells(h);
      if (!known.length) { this.say(R.casterType(h) === 'Cleric' ? 'Kleriker erhalten ihre ersten Zauber auf Stufe 2.' : 'Das Zauberbuch ist leer.'); return; }
      const m = new UI.Menu({
        x: 16, y: 30, w: 232, rows: Math.min(10, known.length), title: `${h.name} (K = nur Kampf)`,
        items: known.map(s => {
          const use = BF.Spells.fieldUse(s.def);
          const combat = BF.Spells.combatTarget(s.def);
          return {
            label: BF.tr('spell', s.def.name), value: s,
            right: `${s.level}.G ${R.slotsLeft(h, s.level)}/${R.spellSlots(h)[s.level - 1] || 0}${use ? '' : combat ? ' K' : ''}`,
            enabled: !!use
          };
        }),
        onCancel: () => this.pop(m),
        onSelect: it => this.castField(h, it.value, () => {
          m.items.forEach(x => { x.right = `${x.value.level}.G ${R.slotsLeft(h, x.value.level)}/${R.spellSlots(h)[x.value.level - 1] || 0}`; });
        })
      });
      this.push(m);
    }
    castField(h, sp, refresh) {
      const use = BF.Spells.fieldUse(sp.def);
      const name = BF.tr('spell', sp.def.name);
      if (use === 'read') { this.say('Es gibt nichts zu lesen. (Schriftrollen: Gegenstände > Benutzen)'); return; }
      if (R.slotsLeft(h, sp.level) <= 0) { sfx('error'); this.say(`${h.name} hat keine Slots des ${sp.level}. Grades mehr. (Rasten erneuert sie)`); return; }
      if (use === 'ally') {
        chooseHero(this, name, t => {
          if (!t) return;
          if (!R.isAlive(t)) { this.say(`Für ${t.name} kommt jede Hilfe zu spät.`); return; }
          R.useSlot(h, sp.level);
          if (BF.Spells.kind(sp.def) === 'heal') {
            const amt = BF.rollDice(sp.def.dice, { level: h.level });
            t.hp = Math.min(t.maxHp, t.hp + amt);
            sfx('heal');
            this.say(`${h.name} wirkt ${name}: ${t.name} +${amt} TP.`);
          } else { sfx('spell'); this.say(`${t.name} fühlt sich mutiger.`); }
          refresh();
        }, { ok: t => R.isAlive(t) });
      } else if (use === 'light') {
        R.useSlot(h, sp.level);
        const m = S.lightSource('spell', h.level);
        sfx('spell');
        this.ex.computeVisibility();
        this.say(`${h.name} wirkt Licht. ${m}`);
        refresh();
      } else if (use === 'knock') {
        const ex = this.ex;
        const dv = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[ex.dir];
        const tx = ex.px + dv[0], ty = ex.py + dv[1];
        const ch = ex.tileAt(tx, ty);
        const chestKey = `${ex.mapId}:${tx},${ty}`;
        if (ch === 'L') {
          R.useSlot(h, sp.level);
          S.setTileMod(ex.mapId, tx, ty, '/');
          sfx('door');
          ex.computeVisibility();
          this.say('KLACK! Die Tür springt auf.');
        } else if (ch === 'C' && ex.map.chests[`${tx},${ty}`] && ex.map.chests[`${tx},${ty}`].locked && !S.flag(chestKey + ':unlocked')) {
          R.useSlot(h, sp.level);
          S.flag(chestKey + ':unlocked', true);
          sfx('door');
          this.say('KLACK! Das Schloss der Truhe springt auf.');
        } else this.say('Vor euch ist nichts verschlossen. (Schaut auf eine verschlossene Tür oder Truhe.)');
        refresh();
      }
    }

    /* ---------------- Traglast ---------------- */
    loadPage() {
      const panel = new UI.Panel({
        onKey: btn => { if (btn === 'a' || btn === 'b') { sfx('cancel'); this.pop(panel); } },
        onDraw: ctx => {
          G.window(ctx, 0, 0, 256, 240, { title: 'Traglast' });
          G.text(ctx, 'Held      Gewicht  leicht/schwer  Bew.', 8, 14, P.gold);
          S.party.forEach((h, i) => {
            const e = S.enc(h);
            const y = 28 + i * 12;
            const col = e.state === 'over' ? P.bred : e.state === 'heavy' ? P.gold : P.white;
            G.text(ctx, h.name.padEnd(9), 8, y, h.status.dead ? P.gray : P.white);
            G.textRight(ctx, `${e.weight.toFixed(1).replace('.', ',')}`, 98, y, col);
            G.text(ctx, `${e.light}/${e.heavy}`, 116, y, P.lgray);
            G.textRight(ctx, `${e.move}'`, 236, y, col);
          });
          const pm = S.partyMove();
          const lines = [
            `Gepäck: ${S.packWeight().toString().replace('.', ',')} Pfd. + Münzen ${S.coinWeight().toString().replace('.', ',')} Pfd.`,
            `(gleichmäßig auf ${S.living().length} Helden verteilt)`,
            `Gruppentempo: ${pm}' pro Runde`,
            `Erkundung: ${pm * 3}' pro Turn = ${S.stepsPerTurn()} Felder`,
            '',
            'Leicht: volle Bewegung der Rüstung.',
            'Schwer: reduzierte Bewegung.',
            'Darüber: keine Bewegung möglich!',
            "Rüstung: ohne 40'/30', Leder 30'/20',",
            "Kette & Platte 20'/10'.",
            '10 Münzen = 1 Pfund.'
          ];
          lines.forEach((l, i) => G.text(ctx, l, 8, 84 + i * 11, i < 4 ? P.white : P.lgray));
        }
      });
      this.push(panel);
    }

    /* ---------------- Ablauf ---------------- */
    key(btn, raw) { this.keyWidgets(btn, raw); }
    update(dt) { this.updateWidgets(dt); }
    draw(ctx, t) {
      if (this.widgets.length && this.widgets[0] === this.main) {
        UI.drawPartyBox(ctx, 104, 4, 148, S.party);
        G.window(ctx, 104, 98, 148, 54);
        G.text(ctx, `Gold  ${S.goldText()}`, 112, 105, P.gold);
        G.text(ctx, `Tag ${S.day()}  ${S.clock()}`, 112, 115, P.white);
        G.text(ctx, `Licht ${S.lightText()}`, 112, 125, S.lightActive() ? P.lgreen : P.gray);
        G.text(ctx, `Proviant ${S.data.food}T  Wasser ${S.data.water}`, 112, 135, P.lgray);
      }
      this.drawWidgets(ctx);
    }
  }

  BF.Scenes.Menu = MenuOverlay;
})(globalThis.BF = globalThis.BF || {});
