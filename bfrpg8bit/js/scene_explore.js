/* =====================================================================
 * scene_explore.js — OVERWORLD_MAP / TOWN_EXPLORATION /
 *                    DUNGEON_EXPLORATION
 * ---------------------------------------------------------------------
 * Tile-basierte Bewegung (weiches Scrollen), NPCs, Übergänge, Zeit,
 * Zufallsbegegnungen. Im Dungeon: Sichtfeld mit Sichtlinien (Fog of
 * War), Fackel-/Laternen-Timer, Dunkelsicht, Geheimtüren (Suchen,
 * passive Elfen-Wahrnehmung), Fallen, verschlossene Türen, Truhen
 * und der Bosskampf.
 * ===================================================================== */
(function (BF) {
  'use strict';
  const G = BF.GFX, P = BF.PAL, R = BF.Rules, S = BF.State, UI = BF.UI, M = BF.Maps;
  const RNG = BF.RNG, Dice = BF.Dice, EXT = BF.EXT;
  const Game = BF.Game;
  const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const STEP_MS = 150;
  const sfx = id => BF.Audio.sfx(id);

  class Explore extends UI.Layered {
    constructor(mapId, x, y) {
      super();
      this.animT = 0;
      this.loadMap(mapId, x, y);
    }

    /* ---------------- Karte laden ---------------- */
    loadMap(mapId, x, y) {
      this.map = M.get(mapId);
      this.mapId = mapId;
      this.type = this.map.type;
      this.legend = M.legend[this.type];
      const sz = M.size(this.map);
      this.w = sz.w; this.h = sz.h;
      this.px = x; this.py = y;
      this.dir = 'down';
      this.moving = null;
      this.stepsSince = 0;
      this.walkFrame = 0;
      this.idle = 0;
      this.mode = { overworld: BF.MODES.OVERWORLD, town: BF.MODES.TOWN, dungeon: BF.MODES.DUNGEON }[this.type];
      this.npcs = (this.map.npcs || []).map(n => Object.assign({}, n, { hx: n.x, hy: n.y, mt: G.hash(n.x, n.y, 3) % 1000, mv: null }));
      this.vis = this.type === 'dungeon' ? new Uint8Array(this.w * this.h) : null;
      this.explored = this.type === 'dungeon' ? S.explored(mapId, this.w, this.h) : null;
      S.data.loc = { map: mapId, x, y };
      this.banner = { text: this.map.name, t: 2600 };
      this.clearWidgets();
      if (this.type === 'dungeon') {
        this.computeVisibility();
        if (!S.lightActive()) this.pendingDark = true;
      } else {
        this.pendingDark = false;
      }
      if (this.type === 'town') S.refillWater();
      BF.Audio.play(this.map.music);
      Game.updateModeLabel();
    }
    enter() { BF.Audio.play(this.map.music); }
    resume() {
      BF.Audio.play(this.map.music);
      if (this.type === 'dungeon') this.computeVisibility();
      Game.updateModeLabel();
    }

    /* ---------------- Tile-Abfragen ---------------- */
    tileAt(x, y) {
      const b = M.baseTile(this.map, x, y);
      if (b === null) return null;
      const mod = S.tileMod(this.mapId, x, y);
      return mod !== undefined ? mod : b;
    }
    info(ch) { return ch === null ? null : this.legend[ch]; }
    npcAt(x, y) { return this.npcs.find(n => n.x === x && n.y === y); }
    isDungeon() { return this.type === 'dungeon'; }

    /* ---------------- Update ---------------- */
    update(dt) {
      this.updateWidgets(dt);
      this.animT += dt;
      if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
      if (this.bumpCD > 0) this.bumpCD -= dt;
      this.updateNPCs(dt);
      if (this.moving) {
        this.moving.t += dt;
        if (this.moving.t >= STEP_MS) {
          this.px = this.moving.tx; this.py = this.moving.ty;
          this.moving = null;
          this.arrive();
        }
        return;
      }
      if (this.busy || Game.fadeState || Game.top !== this) { this.idle = 0; return; }
      if (this.intro) { const lines = this.intro; this.intro = null; this.say(lines); return; }
      if (this.pendingDark) { this.pendingDark = false; this.darkPrompt(); return; }
      const d = BF.Input.dir();
      if (d) { this.idle = 0; this.tryMove(d); }
      else this.idle += dt;
    }

    key(btn, raw) {
      if (this.keyWidgets(btn, raw)) return;
      if (this.moving || Game.fadeState) return;
      // Kurze Tipp-Eingaben (Taste schon vor dem nächsten Frame losgelassen) direkt umsetzen
      if (DIRV[btn]) { this.idle = 0; this.tryMove(btn); return; }
      if (btn === 'a') this.interact();
      else if (btn === 'b') this.openMenu();
    }

    openMenu() {
      sfx('confirm');
      Game.push(new BF.Scenes.Menu(this));
    }

    /* ---------------- Bewegung ---------------- */
    bump() {
      if (this.bumpCD > 0) return;
      this.bumpCD = 220;
      sfx('bump');
    }
    tryMove(d) {
      this.dir = d;
      const [dx, dy] = DIRV[d];
      const nx = this.px + dx, ny = this.py + dy;
      if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) {
        if (this.map.exit) this.useLink(this.map.exit);
        else this.bump();
        return;
      }
      if (this.npcAt(nx, ny)) { this.bump(); return; }
      const ch = this.tileAt(nx, ny);
      const inf = this.info(ch);
      if (inf.door) { this.openDoor(nx, ny); return; }
      if (inf.locked) { this.lockedDoor(nx, ny); return; }
      if (inf.chest) { this.chest(nx, ny); return; }
      if (inf.boss) { if (!S.flag(this.map.boss.flag)) this.bossFight(); return; }
      if (inf.knownTrap) { this.knownTrap(nx, ny); return; }
      if (!inf.pass) { this.bump(); return; }
      if (S.partyMove() <= 0) {
        const over = S.living().filter(h => S.enc(h).state === 'over').map(h => h.name);
        this.say(`Überladen! ${over.join(', ')} kann sich nicht bewegen. (Menü: Traglast / Gegenstände wegwerfen)`);
        return;
      }
      this.startMove(nx, ny);
    }
    startMove(nx, ny) {
      this.moving = { fx: this.px, fy: this.py, tx: nx, ty: ny, t: 0 };
      this.walkFrame ^= 1;
      if (this.isDungeon()) sfx('step');
    }

    /** Nach jedem Schritt: Zeit, Licht, Sicht, Übergänge, Fallen, Begegnungen */
    arrive() {
      S.data.loc = { map: this.mapId, x: this.px, y: this.py };
      S.data.stats.steps++;
      const ch = this.tileAt(this.px, this.py);
      const inf = this.info(ch);
      const msgs = [];
      if (this.type === 'overworld') msgs.push(...S.advanceTurns(EXT.overworldTurnsPerStep));
      if (this.isDungeon()) {
        S.data.stepAcc = (S.data.stepAcc || 0) + 1;
        if (S.data.stepAcc >= S.stepsPerTurn()) {
          S.data.stepAcc = 0;
          msgs.push(...S.advanceTurns(1, { dungeon: true }));
        }
        this.computeVisibility();
        this.elfPassive(msgs);
      }
      if (this.checkWipe()) return;
      // Übergänge
      if (this.type === 'overworld') {
        const link = this.map.links[this.px + ',' + this.py];
        if (link) {
          if (msgs.length) this.say(msgs, () => this.useLink(link));
          else this.useLink(link);
          return;
        }
      }
      if (inf.stairs) {
        const s = this.map.stairs[inf.stairs];
        if (s) { sfx('stairs'); this.useLink(s); return; }
      }
      if (inf.trap) this.triggerTrap(this.px, this.py, msgs);
      const then = () => {
        if (this.checkWipe()) return;
        if (this.bossNear()) { this.bossFight(); return; }
        this.encounterCheck(inf);
      };
      if (msgs.length) this.say(msgs, then);
      else then();
    }

    useLink(link) {
      Game.fade(() => {
        this.loadMap(link.map, link.x, link.y);
      });
    }

    encounterCheck(inf) {
      let rate = 0, table = null;
      if (this.type === 'overworld') { rate = inf.rate || 0; table = inf.terrain; }
      else if (this.isDungeon()) { rate = this.map.rate; table = this.map.encounters; }
      if (!rate) return false;
      this.stepsSince++;
      if (this.stepsSince < 5 || RNG.random() >= rate) return false;
      this.stepsSince = 0;
      this.startBattle(M.rollEncounter(table));
      return true;
    }

    /* ---------------- Kampf ---------------- */
    startBattle(group, opts) {
      opts = opts || {};
      const enemies = group.map(g => R.createMonster(g.monster, g));
      const terrain = this.type === 'overworld' ? (this.info(this.tileAt(this.px, this.py)).terrain || 'plains') : this.type;
      const env = {
        dark: this.isDungeon() && !S.lightActive(),
        daylight: this.type === 'overworld' && S.isDaylight(),
        dungeon: this.isDungeon(),
        canFlee: !opts.boss,
        backdrop: terrain,
        boss: !!opts.boss,
        intro: opts.intro || null
      };
      S.data.stats.battles++;
      Game.push(new BF.Scenes.Combat(enemies, env, (result, info) => this.afterBattle(result, opts, info)));
    }
    afterBattle(result, opts, info) {
      if (result === 'defeat') {
        Game.fade(() => Game.replace(new BF.Scenes.GameOver()));
        return;
      }
      // Zeitskala: 60 Kampfrunden (à 10 Sek.) = 1 Turn — Fackeln brennen auch im Kampf
      S.data.roundAcc = (S.data.roundAcc || 0) + ((info && info.rounds) || 0);
      if (S.data.roundAcc >= 60) {
        const turns = Math.floor(S.data.roundAcc / 60);
        S.data.roundAcc -= turns * 60;
        const msgs = S.advanceTurns(turns, { dungeon: this.isDungeon() });
        this.computeVisibility();
        if (msgs.length) this.say(msgs);
      }
      if (opts.boss && result === 'victory') {
        const b = this.map.boss;
        S.flag(b.flag, true);
        S.setTileMod(this.mapId, b.x, b.y, '.');
        this.computeVisibility();
        this.say(['Grukk, der Grottenschrat-Häuptling, ist besiegt!',
          'Hinter dem Thron glänzt eine große Schatztruhe ...']);
      }
    }
    checkWipe() {
      if (S.living().length) return false;
      Game.fade(() => Game.replace(new BF.Scenes.GameOver()));
      return true;
    }

    /* ---------------- Boss ---------------- */
    bossNear() {
      const b = this.map.boss;
      if (!b || S.flag(b.flag)) return false;
      return Math.max(Math.abs(b.x - this.px), Math.abs(b.y - this.py)) <= 2 && this.vis[b.y * this.w + b.x] > 0;
    }
    bossFight() {
      const b = this.map.boss;
      if (!b || S.flag(b.flag) || this.busy) return;
      BF.Audio.play('boss');
      this.say(b.speech, () => this.startBattle(b.group, { boss: true, intro: b.intro }));
    }

    /* ---------------- Interaktion ---------------- */
    interact() {
      const [dx, dy] = DIRV[this.dir];
      const tx = this.px + dx, ty = this.py + dy;
      let npc = this.npcAt(tx, ty);
      const inf = this.info(this.tileAt(tx, ty));
      if (!npc && inf && inf.counter) npc = this.npcAt(tx + dx, ty + dy);
      if (npc) { this.talk(npc); return; }
      if (inf) {
        if (inf.chest) { this.chest(tx, ty); return; }
        if (inf.door) { this.openDoor(tx, ty); return; }
        if (inf.locked) { this.lockedDoor(tx, ty); return; }
        if (inf.boss && !S.flag(this.map.boss.flag)) { this.bossFight(); return; }
        if (inf.knownTrap) { this.knownTrap(tx, ty); return; }
        if (this.tileAt(tx, ty) === 'c') { this.say('Die Truhe ist leer.'); return; }
      }
      this.openMenu();
    }
    talk(npc) {
      sfx('confirm');
      const facing = { up: 'down', down: 'up', left: 'right', right: 'left' };
      npc.face = facing[this.dir];
      this.say(npc.text, () => { if (npc.action) BF.Town.open(this, npc.action, npc); });
    }

    openDoor(x, y) {
      S.setTileMod(this.mapId, x, y, '/');
      sfx('door');
      this.computeVisibility();
    }

    /* ---------------- Gruppenhelfer ---------------- */
    bestThief() {
      return S.living().filter(h => R.hasClass(h, 'Thief'))
        .sort((a, b) => R.thiefSkills(b).open_locks - R.thiefSkills(a).open_locks)[0] || null;
    }
    knockCaster() {
      return S.living().find(h => (h.spellbook || []).includes('Knock') && R.slotsLeft(h, 2) > 0) || null;
    }
    strongest() { return S.living().slice().sort((a, b) => b.abilities.STR - a.abilities.STR)[0]; }
    passTurn(n) {
      const msgs = S.advanceTurns(n || 1, { dungeon: this.isDungeon() });
      if (this.isDungeon()) this.computeVisibility();
      return msgs;
    }
    hurt(h, dmg, msgs) {
      h.hp = Math.max(0, h.hp - dmg);
      if (h.hp <= 0) { h.status.dead = true; msgs.push(`${h.name} stirbt!`); sfx('death'); }
    }

    /* ---------------- Schlösser (Türen & Truhen) ---------------- */
    lockChoices() {
      const opts = [];
      const thief = this.bestThief();
      if (thief) {
        const picks = S.has("Thieves' Picks");
        opts.push({ label: `Knacken (${thief.name})`, value: 'pick', enabled: picks, right: picks ? R.thiefSkills(thief).open_locks + '%' : 'Werkz.' });
      }
      const s = this.strongest();
      opts.push({ label: `Aufbrechen (${s.name})`, value: 'force', right: Math.max(1, 2 + R.abilityMod(s.abilities.STR)) + '/6' });
      const k = this.knockCaster();
      if (k) opts.push({ label: `Klopfen (${k.name})`, value: 'knock' });
      return opts;
    }
    /** Führt eine Schloss-Aktion aus; cb(true) bei Erfolg */
    doLock(v, cb) {
      if (v === 'pick') {
        const t = this.bestThief();
        const sk = R.thiefSkills(t).open_locks;
        const roll = Dice.rollDice('d%');
        const msgs = this.passTurn(1);
        if (roll <= sk) { sfx('door'); this.say([`${t.name} knackt das Schloss! (W100: ${roll} ≤ ${sk}%)`].concat(msgs), () => cb(true)); }
        else { sfx('error'); this.say([`${t.name} scheitert am Schloss. (W100: ${roll} > ${sk}%)`].concat(msgs), () => cb(false)); }
      } else if (v === 'force') {
        const h = this.strongest();
        const need = Math.max(1, 2 + R.abilityMod(h.abilities.STR));
        const roll = RNG.die(6);
        const msgs = this.passTurn(1);
        Game.shake(6);
        sfx('hit');
        const ok = roll <= need;
        msgs.unshift(ok ? `${h.name} bricht das Schloss auf! (W6: ${roll} ≤ ${need})` : `${h.name} wirft sich dagegen - es hält. (W6: ${roll} > ${need})`);
        this.say(msgs, () => {
          // Lärm lockt Wesen an (1 auf W6)
          if (this.isDungeon() && RNG.die(6) === 1) {
            this.say('Der Lärm hat etwas angelockt!', () => { cb(ok); this.startBattle(M.rollEncounter(this.map.encounters)); });
          } else cb(ok);
        });
      } else if (v === 'knock') {
        const k = this.knockCaster();
        R.useSlot(k, 2);
        sfx('spell');
        this.say(`${k.name} wirkt Klopfen: Mit einem lauten KLACK springt das Schloss auf!`, () => cb(true));
      } else cb(false);
    }

    lockedDoor(x, y) {
      const opts = this.lockChoices().concat([{ label: 'Weggehen', value: null }]);
      this.ask('Die Tür ist verschlossen.', opts, v => {
        if (!v) return;
        this.doLock(v, ok => { if (ok) this.openDoor(x, y); });
      });
    }

    /* ---------------- Truhen ---------------- */
    chest(x, y) {
      const key = x + ',' + y;
      const def = (this.map.chests || {})[key];
      if (!def) return;
      const fk = this.mapId + ':' + key;
      const locked = def.locked && !S.flag(fk + ':unlocked');
      const trapped = def.trap && !S.flag(fk + ':disarmed');
      const opts = [{ label: 'Öffnen', value: 'open' }];
      const thief = this.bestThief();
      if (thief) opts.push({ label: `Fallen suchen (${thief.name})`, value: 'traps', right: R.thiefSkills(thief).remove_traps + '%' });
      if (locked) opts.push(...this.lockChoices());
      opts.push({ label: 'Weggehen', value: null });
      this.ask(locked ? 'Eine verschlossene Schatztruhe.' : 'Eine Schatztruhe!', opts, v => {
        if (!v) return;
        if (v === 'open') {
          if (locked) { sfx('error'); this.say('Die Truhe ist verschlossen.'); return; }
          if (trapped) {
            const msgs = [];
            this.triggerChestTrap(def, msgs);
            S.flag(fk + ':disarmed', true);
            this.say(msgs, () => { if (!this.checkWipe()) this.loot(x, y, def); });
            return;
          }
          this.loot(x, y, def);
        } else if (v === 'traps') {
          const sk = R.thiefSkills(thief).remove_traps;
          const roll = Dice.rollDice('d%');
          const msgs = this.passTurn(1);
          if (roll <= sk && trapped) {
            S.flag(fk + ':disarmed', true);
            sfx('secret');
            msgs.unshift(`${thief.name} findet eine Giftnadel und entschärft sie! (W100: ${roll})`);
          } else {
            msgs.unshift(`${thief.name} findet keine Falle.`);
          }
          this.say(msgs);
        } else {
          this.doLock(v, ok => { if (ok) { S.flag(fk + ':unlocked', true); this.say('Das Schloss ist offen.'); } });
        }
      });
    }
    triggerChestTrap(def, msgs) {
      const victim = this.bestThief() || S.living()[0];
      sfx('trap');
      Game.shake(6);
      msgs.push(`Eine Giftnadel sticht ${victim.name}!`);
      const s = R.rollSave(victim, 'death_poison');
      if (s.success) msgs.push(`${victim.name} widersteht dem Gift. (RW Tod/Gift: ${s.roll}${R.fmtMod(s.bonus)} ≥ ${s.target})`);
      else {
        const d = Dice.rollDice('2d4');
        msgs.push(`Gift! ${victim.name} erleidet ${d} Schaden.`);
        this.hurt(victim, d, msgs);
      }
    }
    loot(x, y, def) {
      S.setTileMod(this.mapId, x, y, 'c');
      sfx('chest');
      const parts = [];
      if (def.gold) { S.addGold(def.gold); parts.push(`${def.gold} Goldmünzen`); }
      Object.keys(def.items || {}).forEach(k => {
        S.add(k, def.items[k]);
        parts.push(`${def.items[k]}× ${BF.tr('item', k)}`);
      });
      const msgs = ['Ihr findet: ' + parts.join(', ') + '!'];
      this.treasureXP(def.gold || 0, msgs);
      this.say(msgs, () => {
        if (def.final) {
          S.flag('victory', true);
          Game.fade(() => Game.push(new BF.Scenes.Ending(() => Game.fade(() => Game.pop()))));
        }
      });
    }
    /** Optional: 1 GM Schatz = 1 EP (× EP-Faktor), gleichmäßig verteilt */
    treasureXP(gold, msgs) {
      if (!S.options.treasureXP || gold <= 0) return;
      const alive = S.living();
      const total = Math.floor(gold * S.options.xpMult);
      const share = Math.floor(total / alive.length);
      msgs.push(`Schatz-EP: ${total} (je ${share}).`);
      alive.forEach(h => {
        R.awardXP(h, share);
        const lv = R.levelUp(h);
        if (lv.length) { sfx('levelup'); msgs.push(...lv); }
      });
    }

    /* ---------------- Fallen ---------------- */
    triggerTrap(x, y, msgs) {
      const t = (this.map.traps || {})[x + ',' + y] || { kind: 'darts' };
      sfx('trap');
      Game.shake(8);
      Game.flash('#F83800', 3);
      S.setTileMod(this.mapId, x, y, t.kind === 'pit' ? 'x' : '.');
      const alive = S.living();
      if (t.kind === 'pit') {
        const v = alive[0];
        msgs.push(`Eine Fallgrube öffnet sich unter ${v.name}!`);
        const s = R.rollSave(v, 'dragon_breath');
        if (s.success) msgs.push(`${v.name} springt zur Seite! (RW ${s.roll}${R.fmtMod(s.bonus)} ≥ ${s.target})`);
        else { const d = Dice.rollDice('1d6'); msgs.push(`${v.name} stürzt hinein: ${d} Schaden!`); this.hurt(v, d, msgs); }
      } else if (t.kind === 'rune') {
        msgs.push('Eine Fluchrune am Boden glüht violett auf!');
        alive.forEach(h => {
          const s = R.rollSave(h, 'spells');
          if (!s.success && !h.status.cursed) { h.status.cursed = true; msgs.push(`${h.name} ist verflucht! (-2 auf Angriff & RW)`); }
        });
        if (!alive.some(h => h.status.cursed)) msgs.push('Alle widerstehen dem Fluch.');
        else msgs.push('(Der Tempel in Eichenfurt kann Flüche brechen.)');
      } else {
        const v = RNG.pick(alive);
        msgs.push('Klick! Pfeile schießen aus der Wand!');
        const s = R.rollSave(v, 'dragon_breath');
        if (s.success) msgs.push(`${v.name} duckt sich weg!`);
        else { const d = Dice.rollDice('1d4+1'); msgs.push(`${v.name} wird getroffen: ${d} Schaden!`); this.hurt(v, d, msgs); }
      }
    }
    knownTrap(x, y) {
      const thief = this.bestThief();
      const opts = [];
      if (thief) opts.push({ label: `Entschärfen (${thief.name})`, value: 'disarm', right: R.thiefSkills(thief).remove_traps + '%' });
      opts.push({ label: 'Vorsichtig umgehen', value: 'around' }, { label: 'Zurück', value: null });
      this.ask('Vor euch liegt eine Falle.', opts, v => {
        if (v === 'disarm') {
          const sk = R.thiefSkills(thief).remove_traps;
          const roll = Dice.rollDice('d%');
          const msgs = this.passTurn(1);
          if (roll <= sk) { S.setTileMod(this.mapId, x, y, '.'); sfx('secret'); msgs.unshift(`${thief.name} entschärft die Falle! (W100: ${roll})`); }
          else msgs.unshift(`${thief.name} scheitert. (W100: ${roll} > ${sk}%)`);
          this.say(msgs);
        } else if (v === 'around') {
          const msgs = this.passTurn(1);
          msgs.unshift('Ihr tastet euch vorsichtig an der Falle vorbei (1 Turn).');
          this.say(msgs, () => this.startMove(x, y));
        }
      });
    }

    /* ---------------- Suchen & Wahrnehmung ---------------- */
    search() {
      sfx('search');
      if (!this.isDungeon()) { this.say('Ihr sucht die Gegend ab, findet aber nichts Besonderes.'); return; }
      const found = [];
      const alive = S.living();
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const x = this.px + dx, y = this.py + dy;
        const ch = this.tileAt(x, y);
        if (ch !== 'S' && ch !== '^') continue;
        for (const h of alive) {
          let ok;
          if (ch === 'S') ok = RNG.die(6) <= (R.race(h).searchDoors || 1);
          else if (R.hasClass(h, 'Thief')) ok = Dice.rollDice('d%') <= R.thiefSkills(h).remove_traps;
          else ok = RNG.die(6) <= (R.race(h).searchTraps || 1);
          if (ok) {
            S.setTileMod(this.mapId, x, y, ch === 'S' ? '+' : 'x');
            found.push(ch === 'S' ? `${h.name} entdeckt eine Geheimtür!` : `${h.name} entdeckt eine Falle!`);
            break;
          }
        }
      }
      const msgs = this.passTurn(1);
      if (found.length) { sfx('secret'); msgs.unshift(...found); }
      else msgs.unshift('Ihr sucht 10 Minuten lang, findet aber nichts.');
      this.computeVisibility();
      this.say(msgs, () => {
        if (!this.checkWipe() && RNG.die(12) === 1) this.startBattle(M.rollEncounter(this.map.encounters));
      });
    }
    /** Elfen bemerken Geheimtüren im Vorbeigehen (1 auf W6) */
    elfPassive(msgs) {
      const elves = S.living().filter(h => R.race(h).passiveDoors);
      if (!elves.length) return;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const x = this.px + dx, y = this.py + dy;
        if (this.tileAt(x, y) !== 'S') return;
        for (const e of elves) {
          if (RNG.die(6) <= R.race(e).passiveDoors) {
            S.setTileMod(this.mapId, x, y, '+');
            sfx('secret');
            msgs.push(`${e.name} bemerkt etwas Seltsames an der Wand: eine Geheimtür!`);
            break;
          }
        }
      });
    }

    /* ---------------- Rasten ---------------- */
    rest() {
      if (this.type === 'town') { this.say('In der Stadt rastet man besser im Gasthaus.'); return; }
      const alive = S.living();
      const msgs = ['Die Gruppe schlägt ein Lager auf und ruht 8 Stunden.'];
      // Nachtwache: Begegnungen möglich (Dungeon 2×, draußen 1× je 1 auf W6)
      const checks = this.isDungeon() ? 2 : 1;
      for (let i = 0; i < checks; i++) {
        if (RNG.die(6) === 1) {
          msgs.push(...S.advanceTurns(12 + i * 24, {}));
          msgs.push('Alarm! Etwas nähert sich dem Lager!');
          this.say(msgs, () => this.startBattle(M.rollEncounter(this.isDungeon() ? this.map.encounters : (this.info(this.tileAt(this.px, this.py)).terrain || 'plains'))));
          return;
        }
      }
      msgs.push(...S.advanceTurns(48, {}));
      alive.forEach(h => R.restoreSlots(h));
      msgs.push('Die Zauber sind erneuert. (Heilung: 1 TP je 24 Std. mit Rationen & Wasser)');
      sfx('heal');
      this.say(msgs);
    }

    /* ---------------- Licht ---------------- */
    darkPrompt() {
      const opts = [];
      if (S.has('Torch')) opts.push({ label: 'Fackel entzünden', value: 'torch', right: S.count('Torch') });
      if (S.has('Lantern') && S.has('Oil Flask')) opts.push({ label: 'Laterne füllen', value: 'lantern', right: S.count('Oil Flask') });
      opts.push({ label: 'Im Dunkeln gehen', value: null });
      const dv = S.living().filter(h => R.darkvision(h)).map(h => h.name);
      const q = 'Es ist stockdunkel!' + (dv.length ? ` (Dunkelsicht: ${dv.join(', ')})` : ' Niemand kann etwas sehen.');
      this.ask(q, opts, v => {
        if (!v) return;
        const m = S.lightSource(v);
        sfx('torch');
        this.computeVisibility();
        if (m) this.say(m);
      }, { qLines: 3 });
    }

    /* ---------------- Sichtfeld (Fog of War) ---------------- */
    computeVisibility() {
      if (!this.isDungeon()) return;
      const lightR = S.lightActive() ? EXT.lightRadiusTiles : 0;
      const dv = S.living().some(h => R.darkvision(h)) ? EXT.darkvisionTiles : 0;
      const maxR = Math.max(lightR, dv, 1);
      this.vis.fill(0);
      this.lightR = lightR;
      for (let dy = -maxR; dy <= maxR; dy++) for (let dx = -maxR; dx <= maxR; dx++) {
        const x = this.px + dx, y = this.py + dy;
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > maxR + 0.5) continue;
        if (!this.los(this.px, this.py, x, y)) continue;
        let v = 0;
        if (d <= lightR + 0.5) v = 3;
        else if (d <= dv + 0.5 || d <= 1.5) v = 2;
        if (v) {
          this.vis[y * this.w + x] = v;
          this.explored[y * this.w + x] = 1;
        }
      }
    }
    opaque(x, y) {
      const inf = this.info(this.tileAt(x, y));
      return !inf || !!inf.opaque;
    }
    /** Sichtlinie per Bresenham; Endfeld darf undurchsichtig sein (Wände sehen) */
    los(x0, y0, x1, y1) {
      let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy, x = x0, y = y0;
      while (!(x === x1 && y === y1)) {
        if (!(x === x0 && y === y0) && this.opaque(x, y)) return false;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x += sx; }
        if (e2 <= dx) { err += dx; y += sy; }
      }
      return true;
    }

    /* ---------------- NPCs ---------------- */
    updateNPCs(dt) {
      this.npcs.forEach(n => {
        if (n.mv) {
          n.mv.t += dt;
          if (n.mv.t >= 260) n.mv = null;
          return;
        }
        if (!n.wander || this.busy) return;
        n.mt += dt;
        if (n.mt < 1400) return;
        n.mt = G.hash(n.x, n.y, Math.floor(this.animT)) % 600;
        const dirs = Object.keys(DIRV);
        const d = dirs[RNG.int(0, 3)];
        const nx = n.x + DIRV[d][0], ny = n.y + DIRV[d][1];
        if (Math.abs(nx - n.hx) > 2 || Math.abs(ny - n.hy) > 2) return;
        const inf = this.info(this.tileAt(nx, ny));
        if (!inf || !inf.pass) return;
        if (nx === this.px && ny === this.py) return;
        if (this.moving && nx === this.moving.tx && ny === this.moving.ty) return;
        if (this.npcAt(nx, ny)) return;
        n.mv = { fx: n.x, fy: n.y, t: 0 };
        n.x = nx; n.y = ny;
      });
    }

    /* ---------------- Zeichnen ---------------- */
    spriteFor(ch, x, y, t) {
      const inf = this.info(ch);
      if (!inf) return null;
      if (inf.sprite === 't_water') return Math.floor(t / 600 + (x + y) * 0.5) % 2 ? 't_water_b' : 't_water';
      if (inf.sprite === 't_sconce') return Math.floor(t / 200 + x) % 2 ? 't_sconce_b' : 't_sconce';
      if (ch === 'F' && this.type === 'town') {
        const left = this.tileAt(x - 1, y) !== 'F', top = this.tileAt(x, y - 1) !== 'F';
        return 't_fountain_' + (top ? 't' : 'b') + (left ? 'l' : 'r');
      }
      return inf.sprite;
    }
    playerPos() {
      if (!this.moving) return { x: this.px * 16, y: this.py * 16 };
      const k = Math.min(1, this.moving.t / STEP_MS);
      return {
        x: (this.moving.fx + (this.moving.tx - this.moving.fx) * k) * 16,
        y: (this.moving.fy + (this.moving.ty - this.moving.fy) * k) * 16
      };
    }

    draw(ctx, t) {
      const pp = this.playerPos();
      const camX = Math.round(pp.x - 120), camY = Math.round(pp.y - 112);
      const x0 = Math.floor(camX / 16), y0 = Math.floor(camY / 16);
      const night = this.type === 'overworld' && !S.isDaylight();
      const outside = { overworld: 't_water', town: 't_tgrass', dungeon: null }[this.type];
      for (let ty = y0; ty <= y0 + 15; ty++) {
        for (let tx = x0; tx <= x0 + 16; tx++) {
          const sx = tx * 16 - camX, sy = ty * 16 - camY;
          const ch = this.tileAt(tx, ty);
          let id = ch === null ? (outside === 't_water' ? (Math.floor(t / 600 + (tx + ty) * 0.5) % 2 ? 't_water_b' : 't_water') : outside) : this.spriteFor(ch, tx, ty, t);
          if (!id) continue;
          let variant = night ? 'night' : '';
          if (this.isDungeon()) {
            if (ch === null) continue;
            const v = this.vis[ty * this.w + tx];
            if (v === 3) {
              const d = Math.hypot(tx - this.px, ty - this.py);
              if (d > this.lightR - 0.6 && G.hash(tx, ty, Math.floor(t / 180)) % 5 === 0) variant = 'dark';
            } else if (v === 2) variant = 'dvision';
            else if (this.explored[ty * this.w + tx]) variant = 'dark';
            else continue;
          }
          G.draw(ctx, id, sx, sy, { variant });
        }
      }
      // Boss
      const b = this.map.boss;
      if (b && !S.flag(b.flag)) {
        const v = this.vis[b.y * this.w + b.x];
        if (v >= 2) G.draw(ctx, b.sprite, b.x * 16 - camX, b.y * 16 - camY - Math.round(Math.abs(Math.sin(t / 300)) * 2), { variant: v === 2 ? 'dvision' : '' });
      }
      // NPCs
      this.npcs.forEach(n => {
        let nx = n.x * 16, ny = n.y * 16;
        if (n.mv) {
          const k = Math.min(1, n.mv.t / 260);
          nx = (n.mv.fx + (n.x - n.mv.fx) * k) * 16; ny = (n.mv.fy + (n.y - n.mv.fy) * k) * 16;
        }
        G.draw(ctx, n.sprite, nx - camX, ny - camY, { flip: Math.floor(t / 500 + n.hx) % 2 === 0, variant: night ? 'night' : '' });
      });
      // Spieler: erster lebender Held
      const leader = S.living()[0] || S.party[0];
      if (leader) {
        const flip = this.moving ? this.walkFrame === 1 : Math.floor(t / 600) % 2 === 1 && this.idle > 400;
        BF.Sprites.drawHero(ctx, leader, pp.x - camX, pp.y - camY, { flip });
      }
      this.drawHud(ctx, t);
      this.drawWidgets(ctx);
    }

    drawHud(ctx, t) {
      if (this.isDungeon()) {
        const lt = S.lightText();
        G.window(ctx, 4, 4, 104, 32);
        G.text(ctx, `Ebene ${this.map.floor}  ${S.clock()}`, 12, 11, P.white);
        const col = S.lightActive() ? (S.data.light.turns <= 2 ? P.gold : P.lgreen) : P.bred;
        G.text(ctx, lt, 12, 21, col);
        if (S.lightActive()) G.bar(ctx, 80, 23, 22, 4, S.data.light.turns / S.data.light.max, col);
      }
      if (this.banner && !this.busy) {
        const w = G.textW(this.banner.text) + 20;
        G.window(ctx, 128 - w / 2, this.isDungeon() ? 40 : 8, w, 20);
        G.textCenter(ctx, this.banner.text, 128, this.isDungeon() ? 47 : 15, P.gold);
      }
      if (this.idle > 1500 && !this.busy) {
        const party = S.party;
        UI.drawPartyBox(ctx, 168, 4, 84, party);
        G.window(ctx, 168, party.length * 20 + 18, 84, 32);
        G.text(ctx, S.goldText(), 176, party.length * 20 + 25, P.gold);
        G.text(ctx, `Tag ${S.day()} ${S.clock()}`, 176, party.length * 20 + 35, P.lgray);
      }
    }
  }

  BF.Scenes.Explore = Explore;
})(globalThis.BF = globalThis.BF || {});
