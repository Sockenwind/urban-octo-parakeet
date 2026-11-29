/* =====================================================================
 * scene_title.js — TITLE_SCREEN: Titel, Party-Generator, Arena,
 *                  Game Over und Abspann
 * ===================================================================== */
(function (BF) {
  'use strict';
  const G = BF.GFX, P = BF.PAL, R = BF.Rules, S = BF.State, UI = BF.UI;
  const Game = BF.Game;

  const RACE_INFO = {
    Human: 'Keine Beschränkungen. +10 % auf alle erhaltenen EP.',
    Dwarf: "CON≥9, CHA≤17. Dunkelsicht 60'. Findet Steinfallen und Geheimgänge (1-2 auf W6). Keine großen Waffen. RW-Boni +4/+3.",
    Elf: "INT≥9, CON≤17. Max. W6 TP. Dunkelsicht 60'. Findet Geheimtüren (1-2 auf W6). Immun gegen Ghul-Lähmung. Kombiklassen möglich.",
    Halfling: 'DEX≥9, STR≤17. Max. W6 TP. Keine großen Waffen. +1 Fernkampf, +1 Initiative, +2 RK gegen Große. Verstecken. RW-Boni.'
  };
  const CLASS_INFO = {
    'Fighter': 'W8 TP. Alle Waffen und Rüstungen. Bester Angriffsbonus.',
    'Cleric': 'W6 TP. Alle Rüstungen, nur stumpfe Waffen. Göttliche Zauber ab Stufe 2. Untote vertreiben.',
    'Magic-User': 'W4 TP. Nur Dolch oder Stab, keine Rüstung. Arkane Zauber ab Stufe 1.',
    'Thief': 'W4 TP. Nur Lederrüstung, kein Schild. Diebesfertigkeiten, Hinterhalt (+4, doppelter Schaden).',
    'Fighter/Magic-User': 'Nur Elfen: Kämpfer und Magier zugleich. W6 TP. EP beider Tabellen.',
    'Magic-User/Thief': 'Nur Elfen: Magier und Dieb zugleich. W4 TP, Lederrüstung.'
  };

  /** Startet ein neues Spiel in der Stadt */
  function startAdventure(party, gold, pack) {
    S.newGame(party, { gold, pack });
    const town = BF.Maps.get('town');
    Game.fade(() => {
      const ex = new BF.Scenes.Explore('town', town.start.x, town.start.y);
      Game.replace(ex);
      ex.intro = [
        'Eichenfurt im Grenzland. Seit Wochen überfallen Goblins und Orks aus den Grauwacht-Höhlen die Händler.',
        'Der Rat bittet euch: Befreit die Höhlen von Grukk, dem Grottenschrat-Häuptling!',
        'Tipp: Sprecht mit den Leuten (Enter). Esc/X öffnet das Menü. Rüstet euch im Laden aus!'
      ];
    });
  }

  /* ================= TITELBILDSCHIRM ================= */
  class Title extends UI.Layered {
    constructor() {
      super();
      this.mode = BF.MODES.TITLE;
      this.stars = Array.from({ length: 60 }, (_, i) => ({ x: G.hash(i, 1, 7) % 256, y: G.hash(i, 2, 7) % 150, p: G.hash(i, 3, 7) % 100 }));
    }
    enter() {
      BF.Audio.play('title');
      this.openMain();
    }
    resume() { BF.Audio.play('title'); }
    openMain() {
      this.clearWidgets();
      const hasSave = S.hasSave();
      const m = new UI.Menu({
        x: 72, y: 122, w: 112, title: null, index: hasSave ? 1 : 0,
        items: [
          { label: 'Neues Spiel', value: 'new' },
          { label: 'Fortsetzen', value: 'load', enabled: hasSave },
          { label: 'Monster-Arena', value: 'arena' },
          { label: 'Optionen', value: 'options' }
        ],
        cancelable: false,
        onSelect: it => this.choose(it.value)
      });
      this.push(m);
    }
    choose(v) {
      if (v === 'new') {
        this.ask(null, [
          { label: 'Vorgefertigte Gruppe', value: 'pre' },
          { label: 'Eigene Gruppe erstellen', value: 'custom' }
        ], r => {
          if (r === 'pre') this.premade();
          else if (r === 'custom') Game.fade(() => Game.replace(new PartyCreate()));
        }, { x: 52, y: 170, w: 152 });
      } else if (v === 'load') {
        if (S.load()) {
          const loc = S.data.loc;
          Game.fade(() => Game.replace(new BF.Scenes.Explore(loc.map, loc.x, loc.y)));
        } else this.say('Der Spielstand konnte nicht geladen werden.');
      } else if (v === 'arena') this.arena();
      else if (v === 'options') BF.openOptions(this, () => {});
    }
    premade() {
      const pm = S.premadeParty();
      const panel = new UI.Panel({
        onDraw: (ctx) => {
          G.window(ctx, 8, 8, 240, 150, { title: 'Die Helden' });
          pm.party.forEach((h, i) => {
            const y = 20 + i * 34;
            BF.Sprites.drawHero(ctx, h, 16, y);
            G.text(ctx, `${h.name}`, 38, y, P.gold);
            G.text(ctx, `${BF.tr('race', h.race)} ${BF.tr('cls', h.cls)}`, 92, y, P.white);
            G.text(ctx, `TP ${h.hp}  RK ${R.armorClass(h)}  ${BF.tr('item', h.equip.weapon)}`, 38, y + 10, P.lgray);
            G.text(ctx, R.STATS.map(s => `${s[0]}${h.abilities[s]}`).join(' '), 38, y + 20, P.gray);
          });
        }
      });
      this.push(panel);
      this.ask('Mit dieser Gruppe aufbrechen?', [{ label: 'Ja', value: true }, { label: 'Nein', value: false }], ok => {
        this.pop(panel);
        if (ok) startAdventure(pm.party, pm.gold, pm.pack);
      });
    }
    arena() {
      const mons = BF.GAME_DB.monsters.map(m => ({ label: BF.tr('monster', m.name), value: m.name, right: m.hd }));
      const m = new UI.Menu({
        x: 40, y: 24, w: 176, rows: 12, title: 'Monster-Arena', items: mons,
        onCancel: () => this.pop(m),
        onSelect: it => {
          this.ask('Stufe der Testgruppe?', [1, 3, 5, 8].map(l => ({ label: 'Stufe ' + l, value: l })), lv => {
            if (!lv) return;
            this.pop(m);
            const pm = S.premadeParty();
            pm.party.forEach(h => {
              for (let i = 0; i < 20 && h.level < lv; i++) { R.awardXP(h, 1e7); R.levelUp(h); }
              h.xp = R.xpForLevel(h.cls, h.level);
            });
            S.newGame(pm.party, pm);
            const def = R.monsterDef(it.value);
            const n = def.xp >= 280 ? 1 : 3;
            const enemies = Array.from({ length: n }, () => R.createMonster(it.value));
            Game.push(new BF.Scenes.Combat(enemies, { backdrop: 'arena', canFlee: true, arena: true }, () => {
              Game.fade(() => Game.replace(new Title()));
            }));
          });
        }
      });
      this.push(m);
    }
    update(dt) { this.updateWidgets(dt); }
    key(btn, raw) { this.keyWidgets(btn, raw); }
    draw(ctx, t) {
      G.rect(ctx, 0, 0, 256, 240, '#000018');
      this.stars.forEach(s => {
        const on = Math.floor(t / 400 + s.p) % 7 !== 0;
        if (on) G.rect(ctx, s.x, s.y, 1, 1, s.p > 70 ? P.white : P.gray);
      });
      for (let x = 0; x < 256; x += 16) G.draw(ctx, 't_mountain', x, 176, { variant: 'night' });
      for (let x = 0; x < 256; x += 16) { G.draw(ctx, 't_grass', x, 208, { variant: 'night' }); G.draw(ctx, 't_grass', x, 224, { variant: 'night' }); }
      const bob = Math.round(Math.sin(t / 500) * 3);
      G.draw(ctx, 'm_dragon', 184, 80 + bob, { scale: 3 });
      ['h_fighter', 'h_cleric', 'h_thief', 'h_mage'].forEach((id, i) => G.draw(ctx, id, 20 + i * 20, 196, { flip: Math.floor(t / 400) % 2 === 1 }));
      G.textShadow(ctx, 'BASIC FANTASY', Math.round(128 - G.textW('BASIC FANTASY', 2) / 2), 18, P.gold, 2, P.rust);
      G.textShadow(ctx, '8-BIT', Math.round(128 - G.textW('8-BIT', 3) / 2), 42, P.bred, 3, P.dred);
      G.textCenter(ctx, 'Ein Rollenspiel nach BFRPG 3rd Ed.', 128, 76, P.lgray);
      G.textCenter(ctx, 'OGL v1.0a  -  Demo', 128, 228, P.gray);
      this.drawWidgets(ctx);
    }
  }

  /* ================= PARTY-GENERATOR ================= */
  class PartyCreate extends UI.Layered {
    constructor() {
      super();
      this.mode = BF.MODES.TITLE;
      this.party = [];          // {hero, kit}
      this.cur = null;
      this.step = 'roll';
      this.nameBuf = '';
      this.wantsRawKeys = false;
    }
    enter() { BF.Audio.play('title'); this.newHero(); }
    newHero() {
      this.cur = { abilities: R.rollAbilities(), race: null, cls: null };
      this.stepRoll();
    }
    clearAll() { this.clearWidgets(); this.wantsRawKeys = false; }

    stepRoll() {
      this.clearAll();
      this.step = 'roll';
      const m = new UI.Menu({
        x: 104, y: 160, w: 144, title: 'Attribute',
        items: [
          { label: 'Annehmen', value: 'ok' },
          { label: 'Neu würfeln (3W6)', value: 'reroll' },
          { label: this.party.length ? 'Letzten entfernen' : 'Abbrechen', value: 'back' }
        ],
        cancelable: false,
        onSelect: it => {
          if (it.value === 'ok') this.stepRace();
          else if (it.value === 'reroll') { this.cur.abilities = R.rollAbilities(); BF.Audio.sfx('swing'); }
          else if (this.party.length) { this.party.pop(); this.newHero(); }
          else Game.fade(() => Game.replace(new Title()));
        }
      });
      this.push(m);
    }
    stepRace() {
      this.clearAll();
      this.step = 'race';
      const items = BF.EXT.raceOrder.map(r => {
        const c = R.raceCheck(r, this.cur.abilities);
        return { label: BF.tr('race', r), value: r, enabled: c.ok, right: c.ok ? '' : c.reason };
      });
      const m = new UI.Menu({
        x: 104, y: 120, w: 144, title: 'Volk', items, index: Math.max(0, items.findIndex(i => i.enabled)),
        onChange: it => { this.infoText = RACE_INFO[it.value]; },
        onSelect: it => { this.cur.race = it.value; this.stepClass(); },
        onCancel: () => this.stepRoll()
      });
      this.infoText = RACE_INFO[m.item.value];
      this.push(m);
    }
    stepClass() {
      this.clearAll();
      this.step = 'class';
      const items = BF.EXT.classOrder
        .filter(c => BF.EXT.races[this.cur.race].classes.includes(c))
        .map(c => {
          const chk = R.classCheck(c, this.cur.race, this.cur.abilities);
          return { label: BF.tr('cls', c), value: c, enabled: chk.ok, right: chk.ok ? '' : chk.reason };
        });
      if (!items.some(i => i.enabled)) {
        this.say('Mit diesen Werten ist keine Klasse möglich. Bitte neu würfeln.', () => this.stepRoll());
        return;
      }
      const m = new UI.Menu({
        x: 104, y: 100, w: 144, title: 'Klasse', items, index: Math.max(0, items.findIndex(i => i.enabled)),
        onChange: it => { this.infoText = CLASS_INFO[it.value]; },
        onSelect: it => { this.cur.cls = it.value; this.stepName(); },
        onCancel: () => this.stepRace()
      });
      this.infoText = CLASS_INFO[m.item.value];
      this.push(m);
    }
    stepName() {
      this.clearAll();
      this.step = 'name';
      this.nameBuf = '';
      this.wantsRawKeys = true;
    }
    stepSummary() {
      this.clearAll();
      this.step = 'summary';
      const hero = R.createHero({ name: this.nameBuf || R.randomName(), race: this.cur.race, cls: this.cur.cls, abilities: this.cur.abilities });
      const goldRoll = BF.Dice.roll('3d6');
      const gold = goldRoll.total * 10;
      const kit = S.buyStarterKit(hero, gold);
      this.cur.hero = hero;
      this.cur.kit = kit;
      this.cur.gold = gold;
      this.cur.goldText = `3W6 [${goldRoll.rolls[0].results.join(',')}] × 10 = ${gold} GM`;
      const m = new UI.Menu({
        x: 104, y: 196, w: 144,
        items: [{ label: 'Übernehmen', value: 'ok' }, { label: 'Verwerfen', value: 'redo' }],
        cancelable: false,
        onSelect: it => {
          if (it.value === 'ok') {
            this.party.push({ hero, kit });
            if (this.party.length >= 4) this.stepReview();
            else this.newHero();
          } else this.newHero();
        }
      });
      this.push(m);
    }
    stepReview() {
      this.clearAll();
      this.step = 'review';
      const missing = ['Fighter', 'Cleric', 'Magic-User', 'Thief'].filter(c => !this.party.some(p => R.hasClass(p.hero, c)));
      this.reviewHint = missing.length ? 'Hinweis: Es fehlt ' + missing.map(c => BF.tr('cls', c)).join(', ') + '.' : 'Eine klassische Gruppe!';
      const m = new UI.Menu({
        x: 104, y: 186, w: 152,
        items: [{ label: 'Abenteuer beginnen', value: 'go' }, { label: 'Letzten neu', value: 'redo' }],
        cancelable: false,
        onSelect: it => {
          if (it.value === 'go') {
            const pack = {};
            let gold = 0;
            this.party.forEach(p => {
              gold += p.kit.left;
              Object.keys(p.kit.items).forEach(k => { pack[k] = (pack[k] || 0) + p.kit.items[k]; });
            });
            startAdventure(this.party.map(p => p.hero), Math.floor(gold * 100) / 100, pack);
          } else { this.party.pop(); this.newHero(); }
        }
      });
      this.push(m);
    }

    key(btn, raw) {
      if (this.step === 'name' && !this.busy) {
        if (raw === 'Enter' || (btn === 'a' && !raw)) { BF.Audio.sfx('confirm'); this.stepSummary(); return; }
        if (raw === 'Escape' || (btn === 'b' && !raw)) { BF.Audio.sfx('cancel'); this.stepClass(); return; }
        if (raw === 'Backspace') { this.nameBuf = this.nameBuf.slice(0, -1); return; }
        if (raw && raw.length === 1 && this.nameBuf.length < 8 && BF.Font.glyphs[raw] && raw !== ' ') {
          this.nameBuf += this.nameBuf.length === 0 ? raw.toUpperCase() : raw;
          BF.Audio.sfx('cursor');
        }
        return;
      }
      this.keyWidgets(btn, raw);
    }
    update(dt) { this.updateWidgets(dt); }

    draw(ctx, t) {
      G.rect(ctx, 0, 0, 256, 240, '#000018');
      G.window(ctx, 0, 0, 256, 22);
      G.text(ctx, 'HELDENERSTELLUNG', 8, 7, P.gold);
      G.textRight(ctx, `Held ${Math.min(4, this.party.length + 1)} von 4`, 248, 7, P.white);
      // Bisherige Gruppe
      G.window(ctx, 0, 24, 100, 216, { title: 'Gruppe' });
      for (let i = 0; i < 4; i++) {
        const y = 36 + i * 50;
        const p = this.party[i];
        if (p) {
          BF.Sprites.drawHero(ctx, p.hero, 8, y);
          G.text(ctx, p.hero.name, 28, y, P.gold);
          G.text(ctx, BF.T.clsShort[p.hero.cls] + ' ' + BF.tr('race', p.hero.race).slice(0, 7), 28, y + 10, P.white);
          G.text(ctx, `TP ${p.hero.hp} RK ${R.armorClass(p.hero)}`, 28, y + 20, P.lgray);
        } else {
          G.text(ctx, i === this.party.length ? '...' : '-', 28, y + 4, P.gray);
        }
      }
      // Rechter Bereich je nach Schritt
      const ab = this.cur && this.cur.abilities;
      if (ab && this.step !== 'review') {
        G.window(ctx, 104, 24, 152, 72, { title: '3W6' });
        R.STATS.forEach((s, i) => {
          const col = i % 2, row = Math.floor(i / 2);
          const x = 112 + col * 70, y = 34 + row * 18;
          const mod = R.abilityMod(ab[s]);
          G.text(ctx, s, x, y, P.lgray);
          G.text(ctx, String(ab[s]).padStart(2), x + 24, y, P.white);
          G.text(ctx, `(${R.fmtMod(mod)})`, x + 38, y, mod > 0 ? P.lgreen : mod < 0 ? P.salmon : P.gray);
        });
      }
      if (this.step === 'roll') {
        G.window(ctx, 104, 98, 152, 60);
        const races = BF.EXT.raceOrder.filter(r => R.raceCheck(r, ab).ok).map(r => BF.tr('race', r));
        const classes = ['Fighter', 'Cleric', 'Magic-User', 'Thief'].filter(c => ab[BF.GAME_DB.classes[c].prime_req] >= 9).map(c => BF.T.clsShort[c]);
        G.wrap('Völker: ' + races.join(', '), 23).concat(G.wrap('Klassen: ' + (classes.join(' ') || 'keine'), 23))
          .slice(0, 5).forEach((l, i) => G.text(ctx, l, 112, 106 + i * 10, P.white));
      }
      if ((this.step === 'race' || this.step === 'class') && this.infoText) {
        const y = this.step === 'race' ? 178 : 168;
        G.window(ctx, 104, y, 152, 240 - y);
        G.wrap(this.infoText, 23).slice(0, 6).forEach((l, i) => G.text(ctx, l, 112, y + 7 + i * 9, P.lgray));
      }
      if (this.step === 'name') {
        G.window(ctx, 104, 100, 152, 104, { title: 'Name' });
        const cursor = Math.floor(t / 300) % 2 ? '_' : ' ';
        G.text(ctx, this.nameBuf + cursor, 116, 116, P.gold, 2);
        G.text(ctx, 'Tippe einen Namen', 112, 140, P.lgray);
        G.text(ctx, '(max. 8 Zeichen)', 112, 150, P.lgray);
        G.text(ctx, 'Enter = OK', 112, 162, P.gray);
        G.text(ctx, '(leer = Zufallsname)', 112, 172, P.gray);
        G.text(ctx, `${BF.tr('race', this.cur.race)} ${BF.tr('cls', this.cur.cls)}`, 112, 190, P.white);
      }
      if (this.step === 'summary' && this.cur.hero) {
        const h = this.cur.hero;
        G.window(ctx, 104, 98, 152, 96, { title: h.name });
        const lines = [
          `${BF.tr('race', h.race)} ${BF.tr('cls', h.cls)}`,
          `TP: W${R.hitDie(h)}[${h.hdRolls[0]}]${R.fmtMod(R.abilityMod(h.abilities.CON))} = ${h.hp}`,
          `RK ${R.armorClass(h)}  AB +${R.attackBonus(h)}`,
          this.cur.goldText,
          'Kauf: ' + this.cur.kit.bought.map(b => BF.tr('item', b)).filter((v, i, a) => a.indexOf(v) === i).join(', '),
          `Rest: ${S.fmtGold(this.cur.kit.left)}`
        ];
        let y = 108;
        lines.forEach(l => G.wrap(l, 23).forEach(w => { if (y < 188) G.text(ctx, w, 112, y, P.white); y += 9; }));
      }
      if (this.step === 'review') {
        G.window(ctx, 104, 24, 152, 156, { title: 'Bereit?' });
        G.wrap(this.reviewHint, 23).forEach((l, i) => G.text(ctx, l, 112, 36 + i * 10, P.gold));
        let gold = 0;
        this.party.forEach(p => { gold += p.kit.left; });
        G.text(ctx, `Gruppengold: ${S.fmtGold(gold)}`, 112, 70, P.white);
        G.wrap('Waffen & Rüstung wurden vom Startgold (3W6×10 GM) gekauft. Den Rest gibt es in Eichenfurt.', 23)
          .forEach((l, i) => G.text(ctx, l, 112, 86 + i * 10, P.lgray));
      }
      this.drawWidgets(ctx);
    }
  }

  /* ================= GAME OVER ================= */
  class GameOver extends UI.Layered {
    constructor() { super(); this.mode = BF.MODES.TITLE; }
    enter() {
      BF.Audio.play('gameover');
      const m = new UI.Menu({
        x: 64, y: 150, w: 128, cancelable: false,
        items: [
          { label: 'Spielstand laden', value: 'load', enabled: S.hasSave() },
          { label: 'Titelbildschirm', value: 'title' }
        ],
        onSelect: it => {
          if (it.value === 'load' && S.load()) {
            const loc = S.data.loc;
            Game.fade(() => Game.replace(new BF.Scenes.Explore(loc.map, loc.x, loc.y)));
          } else Game.fade(() => Game.replace(new Title()));
        }
      });
      this.push(m);
    }
    key(btn, raw) { this.keyWidgets(btn, raw); }
    update(dt) { this.updateWidgets(dt); }
    draw(ctx, t) {
      G.rect(ctx, 0, 0, 256, 240, '#100000');
      G.textShadow(ctx, 'GAME OVER', Math.round(128 - G.textW('GAME OVER', 3) / 2), 60, P.bred, 3, P.dred);
      G.textCenter(ctx, 'Die Gruppe ist gefallen ...', 128, 100, P.lgray);
      G.textCenter(ctx, 'Ihre Knochen ruhen in der Finsternis.', 128, 114, P.gray);
      this.drawWidgets(ctx);
    }
  }

  /* ================= ABSPANN ================= */
  class Ending extends UI.Layered {
    constructor(onDone) { super(); this.mode = BF.MODES.TITLE; this.onDone = onDone; this.scroll = 0; }
    enter() { BF.Audio.play('victory'); }
    key(btn) { if ((btn === 'a' || btn === 'b') && this.scroll > 8) { BF.Audio.sfx('confirm'); this.onDone(); } }
    update(dt) { this.scroll += dt / 1000; }
    draw(ctx, t) {
      G.rect(ctx, 0, 0, 256, 240, '#000018');
      const st = S.data.stats;
      const lines = [
        ['SIEG!', P.gold], ['', null],
        ['Grukk der Grottenschrat ist besiegt.', P.white],
        ['Die Grauwacht-Höhlen sind befreit,', P.white],
        ['und Eichenfurt feiert seine Helden.', P.white], ['', null],
        [`Tage im Grenzland: ${S.day()}`, P.lgray],
        [`Kämpfe: ${st.battles}   Besiegte Gegner: ${st.kills}`, P.lgray],
        [`Gruppengold: ${S.goldText()}`, P.lgray], ['', null]
      ];
      S.party.forEach(h => lines.push([`${h.name}: Stufe ${h.level} ${BF.tr('cls', h.cls)}${h.status.dead ? ' (gefallen)' : ''}`, h.status.dead ? P.gray : P.white]));
      lines.push(['', null], ['DANKE FÜRS SPIELEN!', P.gold], ['', null], ['Basic Fantasy RPG - OGL v1.0a', P.gray]);
      const top = Math.max(16, 240 - this.scroll * 30);
      lines.forEach(([l, c], i) => { if (l) G.textCenter(ctx, l, 128, Math.round(top + i * 12), c, l === 'SIEG!' ? 2 : 1); });
      ['h_fighter', 'h_cleric', 'h_thief', 'h_mage'].forEach((id, i) => G.draw(ctx, id, 96 + i * 18, 210, { flip: Math.floor(t / 300 + i) % 2 === 0 }));
      if (this.scroll > 8 && Math.floor(t / 400) % 2) G.textCenter(ctx, 'Weiter mit Enter', 128, 228, P.white);
    }
  }

  BF.Scenes.Title = Title;
  BF.Scenes.PartyCreate = PartyCreate;
  BF.Scenes.GameOver = GameOver;
  BF.Scenes.Ending = Ending;
})(globalThis.BF = globalThis.BF || {});
