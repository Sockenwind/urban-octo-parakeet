/* =====================================================================
 * combat.js — Kampf-Engine (reine Logik, ohne Grafik)
 * ---------------------------------------------------------------------
 * Ablauf (BFRPG-Kampfrunde, 10 Sekunden):
 *   start()      Überraschung (1W6, 1–2 überrascht; Elf in der Gruppe:
 *                nur 1; Grottenschrate überraschen auf 1–3) und Moral-
 *                test, falls die Gegner in Unterzahl sind.
 *   beginRound() Initiative 1W6 + DEX-Mod (Halblinge +1, Zombies immer
 *                zuletzt). Gleichstand = gleichzeitig: Wer im selben
 *                Initiative-Schritt fällt, handelt trotzdem noch.
 *   step()       führt die nächste Aktion aus → Ereignisliste für die UI
 *   endRound()   brennendes Öl, Regeneration, Laufzeiten, Moral (50 %)
 *   rewards()    EP (geteilt), Gold, Stufenaufstiege
 * Ereignisse: {t:'msg'|'sfx'|'actor'|'hitEnemy'|'hitHero'|'hp'|
 *              'enemyGone'|'heroDown'|'heal'|'fx', ...}
 * ===================================================================== */
(function (BF) {
  'use strict';
  const R = BF.Rules;
  const RNG = BF.RNG;
  const Dice = BF.Dice;
  const LETTERS = 'ABCDEFGHIJ';
  const fmt = n => (n >= 0 ? '+' + n : String(n));

  /* ---------------- Zauber-Metadaten ---------------- */
  const Spells = {
    /** Interner Effekt-Typ eines Zaubers */
    kind(def) {
      const map = {
        heal: 'heal', buff_ac_saves: 'protEvil', illuminate_30ft: 'light', cure_fear: 'fear',
        buff_attack_morale: 'bless', paralyze: 'hold', prevent_casting: 'silence',
        summon_weapon: 'hammer', auto_hit_damage: 'missile', sleep: 'sleep',
        set_ac_14_melee_17_ranged: 'shield', ally_control: 'charm', entangle: 'web',
        invisible_until_attack: 'invis', auto_unlock: 'knock', double_attacks_move: 'haste',
        read_scrolls: 'read'
      };
      if (def.effect && map[def.effect]) return map[def.effect];
      if (def.effect && def.effect.startsWith('decoys')) return 'mirror';
      if (def.dice && def.target === 'aoe_20ft') return 'fireball';
      if (def.dice && def.target === 'line_60ft') return 'bolt';
      return 'none';
    },
    /** Zielauswahl im Kampf: 'enemy' | 'group' | 'all' | 'ally' | 'self' | 'party' | 'none' | null */
    combatTarget(def) {
      return ({
        heal: 'ally', protEvil: 'ally', fear: 'ally', invis: 'ally',
        light: 'enemy', hammer: 'enemy', missile: 'enemy', charm: 'enemy',
        hold: 'group', sleep: 'group', web: 'group', bolt: 'group',
        fireball: 'all', bless: 'party', haste: 'party', silence: 'none',
        shield: 'self', mirror: 'self'
      })[Spells.kind(def)] || null;
    },
    /** Nutzung außerhalb des Kampfes: 'ally' | 'light' | 'knock' | 'read' | null */
    fieldUse(def) {
      return ({ heal: 'ally', fear: 'ally', light: 'light', knock: 'knock', read: 'read' })[Spells.kind(def)] || null;
    }
  };

  /* ---------------- Kampf-Engine ---------------- */
  class CombatEngine {
    constructor(party, enemies, env) {
      this.party = party;
      this.enemies = enemies;
      this.env = Object.assign({
        dark: false,          // Dungeon ohne Licht: −4 für Helden ohne Dunkelsicht
        daylight: false,      // Oberwelt bei Tag: Goblins −1
        dungeon: false,
        canFlee: true,
        xpMult: 1,
        treasureXP: false,
        showDice: false,
        bonusGold: 0,
        noSurprise: false,
        partyMove: 30,
        intro: null,
        inventory: { has: () => false, remove: () => false }
      }, env || {});
      this.round = 0;
      this.result = null;               // 'victory' | 'defeat' | 'fled'
      this.queue = [];
      this.currentInit = null;
      this.surprise = { party: false, enemies: false };
      this.morale50Checked = false;
      this.moraleSoloChecked = false;
      this.initialEnemyCount = enemies.length;
      party.forEach(h => { h.cs = {}; h.cmd = null; });
      enemies.forEach(m => { m.cs = m.cs || {}; });
      this.labelEnemies();
    }

    /* ---------- Hilfsfunktionen ---------- */
    labelEnemies() {
      const counts = {}, idx = {};
      this.enemies.forEach(m => { counts[m.display] = (counts[m.display] || 0) + 1; });
      this.enemies.forEach(m => {
        if (counts[m.display] > 1) {
          const i = idx[m.display] || 0;
          m.label = `${m.display} ${LETTERS[i]}`;
          idx[m.display] = i + 1;
        } else m.label = m.display;
      });
    }
    msg(ev, text) { ev.push({ t: 'msg', text }); }
    dice(ev, text) { if (this.env.showDice) ev.push({ t: 'msg', text: '  (' + text + ')', dice: true }); }
    heroAlive(h) { return R.isAlive(h); }
    heroCanAct(h) { return R.isAlive(h) && !(h.cs.paralyzed > 0); }
    /** Noch ein aktiver Gegner? (nicht besiegt, geflohen, vertrieben, bezaubert) */
    monActive(m) { return m.hp > 0 && !m.cs.fled && !m.cs.turned && !m.cs.charmed; }
    monCanAct(m) { return m.hp > 0 && !m.cs.fled && !m.cs.turned && !(m.cs.asleep > 0) && !(m.cs.held > 0) && !m.cs.webbed; }
    livingHeroes() { return this.party.filter(h => R.isAlive(h)); }
    activeEnemies() { return this.enemies.filter(m => this.monActive(m)); }
    retarget(t) {
      if (t && this.monActive(t)) return t;
      const a = this.activeEnemies();
      return a.length ? RNG.pick(a) : null;
    }
    groupOf(t) {
      const ref = this.retarget(t);
      return ref ? this.activeEnemies().filter(m => m.name === ref.name) : [];
    }
    checkEnd() {
      if (this.result) return this.result;
      if (!this.livingHeroes().length) this.result = 'defeat';
      else if (!this.activeEnemies().length) this.result = 'victory';
      return this.result;
    }

    /** Verfügbare Befehle für das Kampfmenü */
    commandsFor(h) {
      const list = [{ id: 'attack', label: 'Angriff' }];
      const known = R.knownSpells(h).filter(s => Spells.combatTarget(s.def));
      if (known.length) list.push({ id: 'magic', label: 'Magie', enabled: known.some(s => R.slotsLeft(h, s.level) > 0) });
      list.push({ id: 'item', label: 'Gegenstand', enabled: this.combatItems().length > 0 });
      list.push({ id: 'defend', label: 'Abwehr' });
      if (R.hasClass(h, 'Cleric')) list.push({ id: 'turn', label: 'Vertreiben' });
      if (R.hasClass(h, 'Thief')) list.push({ id: 'hide', label: 'Verstecken' });
      list.push({ id: 'flee', label: 'Flucht', enabled: this.env.canFlee });
      return list;
    }
    combatSpells(h) { return R.knownSpells(h).filter(s => Spells.combatTarget(s.def)); }
    combatItems() {
      const inv = this.env.inventory;
      return [['Potion of Healing', 'ally'], ['Holy Water', 'enemy'], ['Oil Flask', 'enemy']]
        .filter(([n]) => inv.has(n)).map(([name, target]) => ({ name, target }));
    }

    /* ---------- Kampfbeginn ---------- */
    start() {
      const ev = [];
      this.msg(ev, this.env.intro || this.introText());
      if (!this.env.noSurprise) {
        let partyOn = 2;
        if (this.livingHeroes().some(h => R.race(h).surpriseReduce)) partyOn -= 1;
        if (this.enemies.some(m => R.monHas(m, 'surprise_1_to_3'))) partyOn += 1;
        const pr = RNG.die(6), er = RNG.die(6);
        let ps = pr <= partyOn, es = er <= 2;
        this.dice(ev, `Überraschung: Gruppe W6 ${pr} (≤${partyOn}), Gegner W6 ${er} (≤2)`);
        if (ps && es) { ps = false; es = false; }
        this.surprise = { party: ps, enemies: es };
        if (es) this.msg(ev, 'Die Gegner sind überrascht!');
        if (ps) this.msg(ev, 'Ihr werdet überrascht!');
      }
      if (this.activeEnemies().length < this.livingHeroes().length) this.moraleCheck(ev, true);
      this.checkEnd();
      return ev;
    }
    introText() {
      const groups = {};
      this.enemies.forEach(m => { groups[m.name] = (groups[m.name] || 0) + 1; });
      const names = Object.keys(groups);
      if (names.length === 1) {
        const n = names[0], c = groups[n];
        if (c === 1) return `${BF.T.monsterFem[n] ? 'Eine' : 'Ein'} ${BF.tr('monster', n)} erscheint!`;
        return `${c} ${BF.T.monsterPl[n] || n} erscheinen!`;
      }
      return 'Gegner: ' + names.map(n => `${groups[n]} ${groups[n] > 1 ? BF.T.monsterPl[n] : BF.tr('monster', n)}`).join(', ') + '!';
    }

    /* ---------- Runde ---------- */
    beginRound() {
      this.round++;
      const ev = [];
      const partySkip = this.round === 1 && this.surprise.party;
      const enemySkip = this.round === 1 && this.surprise.enemies;
      const actors = [];
      if (!partySkip) {
        this.party.forEach(h => {
          if (!this.heroCanAct(h)) return;
          if (!h.cmd) h.cmd = { type: 'defend' };
          if (h.cmd.type === 'defend') h.cs.defending = true;
          const init = RNG.die(6) + R.abilityMod(h.abilities.DEX) + (R.race(h).initBonus || 0);
          actors.push({ kind: 'hero', ref: h, init });
        });
      } else this.msg(ev, 'Die Gruppe ist überrascht und kann nicht handeln!');
      if (!enemySkip) {
        this.enemies.forEach(m => {
          if (!this.monCanAct(m)) return;
          actors.push({ kind: 'mon', ref: m, init: R.monHas(m, 'always_last_init') ? -99 : RNG.die(6) });
        });
      }
      RNG.shuffle(actors);                          // zufällige Reihenfolge bei Gleichstand
      actors.sort((a, b) => b.init - a.init);
      this.queue = actors;
      if (this.env.showDice) {
        let line = 'Initiative:';
        actors.forEach(a => {
          const part = ` ${a.kind === 'hero' ? a.ref.name : a.ref.label} ${a.init < -50 ? '-' : a.init}`;
          if ((line + part).length > 38) { this.msg(ev, line); line = ' '; }
          line += part;
        });
        this.msg(ev, line);
      }
      return ev;
    }

    /** Nächste Aktion. null = Runde vorbei (oder Kampf entschieden). */
    step() {
      if (this.result) return null;
      const a = this.queue.shift();
      if (!a) return null;
      this.currentInit = a.init;
      const simultaneous = x => x.cs.downRound === this.round && x.cs.downInit === a.init;
      if (a.kind === 'hero') {
        const h = a.ref;
        if (!R.isAlive(h) && !simultaneous(h)) return [];
        if (h.cs.paralyzed > 0) return [];
        const ev = this.heroAct(h, !R.isAlive(h));
        this.checkEnd();
        return ev;
      }
      const m = a.ref;
      if (m.hp <= 0 && !simultaneous(m)) return [];
      if (m.cs.fled || m.cs.turned || m.cs.asleep > 0 || m.cs.held > 0 || m.cs.webbed) return [];
      const ev = this.monAct(m, m.hp <= 0);
      this.checkEnd();
      return ev;
    }

    endRound() {
      const ev = [];
      if (this.result) return ev;
      // Brennendes Öl (2. Runde)
      this.enemies.forEach(m => {
        if (m.hp > 0 && m.cs.burning) {
          m.cs.burning = 0;
          if (R.monHas(m, 'fire_immune')) return;
          const d = Dice.rollDice('1d8');
          this.msg(ev, `${m.label} brennt: ${d} Schaden!`);
          this.damageMonster(m, d, ev, { fire: true });
        }
      });
      // Regeneration (Troll) — Feuerschaden regeneriert nicht
      this.enemies.forEach(m => {
        if (m.hp > 0 && R.monHas(m, 'regenerate')) {
          const cap = m.maxHp - (m.cs.fireDmg || 0);
          const heal = Math.min(3, cap - m.hp);
          if (heal > 0) { m.hp += heal; this.msg(ev, `${m.label} regeneriert ${heal} TP!`); }
        }
      });
      // Laufzeiten
      this.party.forEach(h => {
        const c = h.cs;
        c.defending = false;
        ['blessed', 'shieldSpell', 'hasted', 'hammer'].forEach(k => { if (c[k] > 0) c[k]--; });
        if (c.paralyzed > 0) {
          c.paralyzed--;
          if (c.paralyzed === 0 && R.isAlive(h)) this.msg(ev, `${h.name} kann sich wieder bewegen.`);
        }
        if (c.hidden && c.hiddenRound < this.round) c.hidden = false;
        h.cmd = null;
      });
      this.enemies.forEach(m => {
        if (m.cs.asleep > 0) {
          m.cs.asleep--;
          if (m.cs.asleep === 0 && m.hp > 0 && !m.cs.fled) this.msg(ev, `${m.label} erwacht.`);
        }
      });
      if (this.checkEnd()) return ev;
      this.moraleChecks(ev);
      this.checkEnd();
      return ev;
    }

    /* ---------- Moral ---------- */
    moraleCheck(ev, outnumbered) {
      const active = this.activeEnemies();
      if (!active.length || active.some(m => m.boss)) return false;
      const morale = Math.max(...active.map(m => m.morale));
      if (morale >= 12) return false;                       // furchtlos (z. B. Untote)
      const roll = Dice.rollDice('2d6');
      this.dice(ev, `Moral${outnumbered ? ' (Unterzahl)' : ''}: 2W6 ${roll} gegen ${morale}`);
      if (roll <= morale) return false;
      active.forEach(m => { m.cs.fled = true; ev.push({ t: 'enemyGone', mon: m, how: 'flee' }); });
      ev.push({ t: 'sfx', id: 'flee' });
      this.msg(ev, active.length > 1 ? 'Die Gegner ergreifen die Flucht!' : `${active[0].label} ergreift die Flucht!`);
      return true;
    }
    moraleChecks(ev) {
      if (this.initialEnemyCount > 1) {
        const out = this.enemies.filter(m => !this.monActive(m)).length;
        if (!this.morale50Checked && out * 2 >= this.initialEnemyCount) {
          this.morale50Checked = true;
          this.moraleCheck(ev);
        }
      } else if (!this.moraleSoloChecked) {
        const m = this.enemies[0];
        if (this.monActive(m) && m.hp * 2 <= m.maxHp) {
          this.moraleSoloChecked = true;
          this.moraleCheck(ev);
        }
      }
    }

    /* ---------- Schaden ---------- */
    damageMonster(m, dmg, ev, opts) {
      opts = opts || {};
      if (m.hp <= 0) return;
      m.hp = Math.max(0, m.hp - dmg);
      if (opts.fire) m.cs.fireDmg = (m.cs.fireDmg || 0) + dmg;
      ev.push({ t: 'hitEnemy', mon: m });
      if (m.hp <= 0) {
        m.cs.downRound = this.round;
        m.cs.downInit = this.currentInit;
        ev.push({ t: 'enemyGone', mon: m, how: 'die' }, { t: 'sfx', id: 'kill' });
        this.msg(ev, m.info.undead ? `${m.label} ist vernichtet!` : `${m.label} ist besiegt!`);
      } else if (m.cs.asleep > 0) {
        m.cs.asleep = 0;
        this.msg(ev, `${m.label} erwacht!`);
      }
    }
    damageHero(h, dmg, ev) {
      if (!R.isAlive(h)) return;
      h.hp = Math.max(0, h.hp - dmg);
      ev.push({ t: 'hitHero', hero: h }, { t: 'hp', who: h, hp: h.hp }, { t: 'sfx', id: 'hurt' });
      if (h.hp <= 0) {
        h.status.dead = true;
        h.cs.downRound = this.round;
        h.cs.downInit = this.currentInit;
        ev.push({ t: 'heroDown', hero: h }, { t: 'sfx', id: 'death' });
        this.msg(ev, `${h.name} ist gefallen!`);
      }
    }
    healHero(h, amt, ev) {
      h.hp = Math.min(h.maxHp, h.hp + amt);
      ev.push({ t: 'heal', who: h }, { t: 'hp', who: h, hp: h.hp }, { t: 'sfx', id: 'heal' });
    }

    /* ---------- Angriffswürfe ---------- */
    heroAttack(h, target, ev, opts) {
      opts = opts || {};
      const w = R.heroWeapon(h);
      const ranged = R.isRanged(w);
      let bonus = R.attackBonus(h) + R.abilityMod(ranged ? h.abilities.DEX : h.abilities.STR) + (w.magic || 0);
      if (ranged) bonus += R.race(h).rangedBonus || 0;
      if (h.cs.blessed > 0) bonus += 1;
      if (opts.sneak) bonus += 4;
      if (this.env.dark && !R.darkvision(h)) bonus -= 4;
      if (h.status.cursed) bonus -= 2;
      if (target.cs.webbed) bonus += 2;
      const helpless = target.cs.asleep > 0 || target.cs.held > 0;
      const vulnerable = !R.monHas(target, 'silver_or_magic') || (w.magic || 0) > 0;
      const roll = RNG.die(20);
      const total = roll + bonus;
      let hit;
      if (!vulnerable) hit = false;
      else if (helpless) hit = true;
      else if (roll === 1) hit = false;
      else if (roll === 20) hit = true;
      else hit = total >= target.ac;
      this.dice(ev, `W20 ${roll}${fmt(bonus)}=${total} gegen RK ${target.ac}`);
      if (!hit) {
        ev.push({ t: 'sfx', id: 'miss' });
        this.msg(ev, !vulnerable ? 'Die Waffe zeigt keine Wirkung!' : roll === 1 ? 'Patzer! Daneben!' : 'Verfehlt!');
        return false;
      }
      const dr = Dice.roll(w.damage);
      let dmg = Math.max(1, dr.total + (ranged ? 0 : R.abilityMod(h.abilities.STR)) + (w.magic || 0));
      if (opts.sneak) dmg *= 2;
      if (helpless) dmg *= 2;
      let note = '';
      if (R.monHas(target, 'half_damage_edged') && !R.isBlunt(w)) {
        dmg = Math.max(1, Math.floor(dmg / 2));
        note = ' (halbiert)';
      }
      this.dice(ev, `Schaden ${dr.text}`);
      const prefix = helpless ? 'Wehrlos! ' : roll === 20 ? 'Volltreffer! ' : '';
      ev.push({ t: 'sfx', id: 'hit' });
      this.msg(ev, `${prefix}Treffer für ${dmg} Schaden!${note}`);
      this.damageMonster(target, dmg, ev);
      return true;
    }

    /** Wurfangriff mit Gegenständen (Weihwasser, Öl): AB + DEX */
    throwAttack(h, target, ev) {
      let bonus = R.attackBonus(h) + R.abilityMod(h.abilities.DEX) + (R.race(h).rangedBonus || 0);
      if (h.cs.blessed > 0) bonus += 1;
      if (this.env.dark && !R.darkvision(h)) bonus -= 4;
      const roll = RNG.die(20);
      const hit = roll !== 1 && (roll === 20 || roll + bonus >= target.ac || target.cs.asleep > 0 || target.cs.held > 0);
      this.dice(ev, `W20 ${roll}${fmt(bonus)}=${roll + bonus} gegen RK ${target.ac}`);
      if (!hit) { ev.push({ t: 'sfx', id: 'miss' }); this.msg(ev, 'Daneben!'); }
      return hit;
    }

    heroAC(h, attacker) {
      let ac = R.armorClass(h);
      if (h.cs.defending) ac += 2;
      if (h.cs.protEvil) ac += 2;
      if (attacker && attacker.info.large && R.race(h).acVsLarge) ac += R.race(h).acVsLarge;
      if (h.cs.shieldSpell > 0) ac = Math.max(ac, 14);
      return ac;
    }

    monsterAttack(m, h, dice, ev) {
      if (h.cs.mirror > 0 && RNG.random() < h.cs.mirror / (h.cs.mirror + 1)) {
        h.cs.mirror--;
        this.msg(ev, `Ein Spiegelbild zerplatzt! (${h.cs.mirror} übrig)`);
        return { hit: false };
      }
      let bonus = m.ab;
      if (this.env.daylight && R.monHas(m, 'sunlight')) bonus -= 1;
      if (m.cs.blinded) bonus -= 4;
      const ac = this.heroAC(h, m);
      const roll = RNG.die(20);
      const total = roll + bonus;
      const hit = roll !== 1 && (roll === 20 || total >= ac);
      this.dice(ev, `W20 ${roll}${fmt(bonus)}=${total} gegen RK ${ac}`);
      if (!hit) {
        ev.push({ t: 'sfx', id: 'miss' });
        this.msg(ev, `${h.name} weicht aus!`);
        return { hit: false };
      }
      const dmg = Math.max(1, Dice.rollDice(dice));
      this.msg(ev, `Treffer für ${dmg} Schaden!`);
      this.damageHero(h, dmg, ev);
      return { hit: true, dmg };
    }

    /** Sondereffekte nach einem Monstertreffer */
    onHitSpecial(m, h, ev) {
      if (!R.isAlive(h)) return;
      if (R.monHas(m, 'paralysis_save') && !(h.cs.paralyzed > 0)) {
        if (m.info.undead === 'Ghoul' && R.race(h).ghoulImmune) {
          this.msg(ev, `${h.name} ist immun gegen Ghul-Lähmung.`);
        } else {
          const s = R.rollSave(h, 'paralysis_petrify');
          this.dice(ev, `RW Lähmung: W20 ${s.roll}${fmt(s.bonus)} gegen ${s.target}`);
          if (!s.success) {
            h.cs.paralyzed = Dice.rollDice('2d4');
            this.msg(ev, `${h.name} ist gelähmt!`);
          }
        }
      }
      if (R.monHas(m, 'disease_5pct') && !h.status.diseased && RNG.chance(5)) {
        h.status.diseased = true;
        this.msg(ev, `${h.name} wurde mit einer Krankheit infiziert!`);
      }
    }

    pickHeroTarget() {
      const alive = this.livingHeroes();
      const visible = alive.filter(h => !h.cs.invisible && !h.cs.hidden);
      const pool = visible.length ? visible : alive;
      return pool.length ? RNG.pick(pool) : null;
    }

    /* ---------- Monster-Aktionen ---------- */
    monAct(m, lastBreath) {
      const ev = [{ t: 'actor', who: m }];
      if (lastBreath) this.msg(ev, `Mit letzter Kraft schlägt ${m.label} zurück!`);
      if (m.cs.charmed) return this.charmedAct(m, ev);
      if (R.monHas(m, 'fire_breath') && (m.cs.breaths || 0) < 3 && RNG.random() < 0.35) return this.breath(m, ev);
      const target = this.pickHeroTarget();
      if (!target) return ev;
      this.msg(ev, `${m.label} greift ${target.name} an!`);
      ev.push({ t: 'sfx', id: 'enemyAttack' });
      const hits = [];
      m.attacks.forEach(atk => {
        if (!R.isAlive(target)) return;
        const r = this.monsterAttack(m, target, atk, ev);
        hits.push(r.hit);
        if (r.hit) this.onHitSpecial(m, target, ev);
      });
      if (R.monHas(m, 'hug') && hits[0] && hits[1] && R.isAlive(target)) {
        const d = Dice.rollDice('2d8');
        this.msg(ev, `${m.label} umklammert ${target.name}: ${d}!`);
        this.damageHero(target, d, ev);
      }
      return ev;
    }
    charmedAct(m, ev) {
      const foes = this.activeEnemies();
      if (!foes.length) { this.msg(ev, `${m.label} wartet friedlich ab.`); return ev; }
      const t = RNG.pick(foes);
      this.msg(ev, `${m.label} (bezaubert) greift ${t.label} an!`);
      const roll = RNG.die(20);
      if (roll !== 1 && (roll === 20 || roll + m.ab >= t.ac)) {
        const d = Math.max(1, Dice.rollDice(m.attacks[0]));
        this.msg(ev, `Treffer für ${d} Schaden!`);
        this.damageMonster(t, d, ev);
      } else this.msg(ev, 'Verfehlt!');
      return ev;
    }
    breath(m, ev) {
      m.cs.breaths = (m.cs.breaths || 0) + 1;
      this.msg(ev, `${m.label} speit einen Feuerstrahl!`);
      ev.push({ t: 'fx', kind: 'fire' }, { t: 'sfx', id: 'fire' });
      const dmg = Dice.rollDice('10d8');
      this.livingHeroes().forEach(h => {
        const s = R.rollSave(h, 'dragon_breath');
        const d = s.success ? Math.floor(dmg / 2) : dmg;
        this.msg(ev, `${h.name}: ${d} Schaden${s.success ? ' (halbiert)' : ''}!`);
        this.damageHero(h, d, ev);
      });
      return ev;
    }

    /* ---------- Helden-Aktionen ---------- */
    heroAct(h, lastBreath) {
      const ev = [{ t: 'actor', who: h }];
      const cmd = h.cmd || { type: 'defend' };
      if (lastBreath) this.msg(ev, `Mit letzter Kraft handelt ${h.name}!`);
      if (h.cs.hammer > 0 && !cmd.hammerNew) {
        this.hammerAttack(h, null, ev);
        if (this.checkEnd()) return ev;
      }
      switch (cmd.type) {
        case 'attack': this.doAttack(h, cmd, ev); break;
        case 'spell': this.castSpell(h, cmd, ev); break;
        case 'item': this.useItem(h, cmd, ev); break;
        case 'turn': this.turnUndead(h, ev); break;
        case 'hide': this.hide(h, ev); break;
        case 'flee': this.flee(h, ev); break;
        default: this.msg(ev, `${h.name} geht in Abwehrhaltung.`);
      }
      return ev;
    }

    doAttack(h, cmd, ev) {
      const w = R.heroWeapon(h);
      if (w.rof && h.cs.reloading) {
        this.msg(ev, `${h.name} lädt die Armbrust nach.`);
        h.cs.reloading = false;
        return;
      }
      const n = h.cs.hasted > 0 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const target = this.retarget(cmd.target);
        if (!target) break;
        const sneak = i === 0 && R.hasClass(h, 'Thief') && (h.cs.hidden || (this.round === 1 && this.surprise.enemies));
        this.msg(ev, sneak ? `${h.name} greift ${target.label} aus dem Hinterhalt an!` : `${h.name} greift ${target.label} an!`);
        ev.push({ t: 'sfx', id: 'swing' });
        this.heroAttack(h, target, ev, { sneak });
        h.cs.hidden = false;
        if (this.checkEnd()) break;
      }
      h.cs.invisible = false;
      if (w.rof) h.cs.reloading = true;
    }

    hammerAttack(h, target, ev) {
      const t = this.retarget(target);
      if (!t) return;
      this.msg(ev, `Der spirituelle Hammer schlägt nach ${t.label}!`);
      const roll = RNG.die(20);
      const bonus = R.attackBonus(h);
      const hit = roll !== 1 && (roll === 20 || roll + bonus >= t.ac);
      this.dice(ev, `W20 ${roll}${fmt(bonus)}=${roll + bonus} gegen RK ${t.ac}`);
      if (!hit) { this.msg(ev, 'Verfehlt!'); return; }
      const d = Dice.rollDice('1d6+1');
      ev.push({ t: 'sfx', id: 'hit' });
      this.msg(ev, `Treffer für ${d} Schaden!`);
      this.damageMonster(t, d, ev);
    }

    castSpell(h, cmd, ev) {
      const sp = cmd.spell;
      const d = sp.def;
      const name = BF.tr('spell', d.name);
      if (!R.useSlot(h, sp.level)) { this.msg(ev, `${h.name} hat keine Zauberkraft mehr!`); return; }
      this.msg(ev, `${h.name} wirkt ${name}!`);
      ev.push({ t: 'sfx', id: 'spell' });
      h.cs.invisible = false;
      const ctx = { level: h.level };
      const kind = Spells.kind(d);
      const ally = cmd.target && !cmd.target.isMonster ? cmd.target : h;

      switch (kind) {
        case 'heal': {
          if (!R.isAlive(ally)) { this.msg(ev, `Für ${ally.name} kommt jede Hilfe zu spät.`); break; }
          const amt = Dice.rollDice(d.dice, ctx);
          this.healHero(ally, amt, ev);
          ev.push({ t: 'fx', kind: 'heal' });
          this.msg(ev, `${ally.name} erhält ${amt} TP zurück.`);
          break;
        }
        case 'protEvil':
          ally.cs.protEvil = true;
          this.msg(ev, `${ally.name} ist vor Bösem geschützt (RK/RW +${d.bonus}).`);
          break;
        case 'fear':
          ally.cs.fearless = true;
          this.msg(ev, `${ally.name} schöpft neuen Mut.`);
          break;
        case 'light': {
          const t = this.retarget(cmd.target);
          if (!t) break;
          const s = R.monsterSave(t, 'spells');
          ev.push({ t: 'fx', kind: 'light' });
          if (s.success) this.msg(ev, `${t.label} widersteht dem grellen Licht.`);
          else { t.cs.blinded = true; this.msg(ev, `${t.label} ist geblendet (-4)!`); }
          break;
        }
        case 'bless': {
          const r = Dice.rollDice(d.duration_rounds, ctx);
          this.livingHeroes().forEach(x => { x.cs.blessed = r; });
          ev.push({ t: 'fx', kind: 'buff' });
          this.msg(ev, `Die Gruppe ist gesegnet (+${d.bonus}, ${r} Runden).`);
          break;
        }
        case 'hold': {
          const group = this.groupOf(cmd.target);
          const max = Dice.rollDice(d.max_targets, ctx);
          let n = 0;
          group.forEach(m => {
            if (n >= max) return;
            if (!m.info.humanoid) { this.msg(ev, `${m.label} ist keine Person!`); return; }
            n++;
            const s = R.monsterSave(m, d.save);
            if (s.success) this.msg(ev, `${m.label} widersteht.`);
            else { m.cs.held = 99; this.msg(ev, `${m.label} ist festgehalten!`); }
          });
          break;
        }
        case 'silence':
          this.msg(ev, 'Eine unheimliche Stille breitet sich aus.');
          break;
        case 'hammer':
          h.cs.hammer = Dice.rollDice(d.duration_rounds, ctx);
          cmd.hammerNew = true;
          this.hammerAttack(h, cmd.target, ev);
          break;
        case 'missile': {
          const count = Dice.rollDice(d.missiles, ctx);
          ev.push({ t: 'fx', kind: 'missile' });
          for (let i = 0; i < count; i++) {
            const t = this.retarget(cmd.target);
            if (!t) break;
            const dmg = Dice.rollDice(d.dice, ctx);
            this.msg(ev, `Ein Geschoss trifft ${t.label}: ${dmg}!`);
            this.damageMonster(t, dmg, ev);
          }
          break;
        }
        case 'sleep': {
          const group = this.groupOf(cmd.target);
          ev.push({ t: 'fx', kind: 'sleep' });
          group.forEach(m => {
            if (m.hd > d.max_hd || m.info.undead || m.boss) { this.msg(ev, `${m.label} ist unbeeindruckt.`); return; }
            const s = R.monsterSave(m, d.save);
            if (s.success) this.msg(ev, `${m.label} widersteht.`);
            else { m.cs.asleep = Dice.rollDice(d.duration_rounds, ctx); this.msg(ev, `${m.label} schläft ein!`); }
          });
          break;
        }
        case 'shield':
          h.cs.shieldSpell = Dice.rollDice(d.duration_rounds, ctx);
          this.msg(ev, `Eine Barriere schützt ${h.name} (RK 14).`);
          break;
        case 'charm': {
          const t = this.retarget(cmd.target);
          if (!t) break;
          if (!t.info.humanoid || t.hd > d.max_hd || t.boss) { this.msg(ev, `${t.label} lässt sich nicht bezaubern.`); break; }
          const s = R.monsterSave(t, d.save);
          if (s.success) this.msg(ev, `${t.label} widersteht.`);
          else {
            t.cs.charmed = true;
            ev.push({ t: 'enemyGone', mon: t, how: 'charm' });
            this.msg(ev, `${t.label} ist bezaubert und hilft euch!`);
          }
          break;
        }
        case 'web': {
          this.groupOf(cmd.target).forEach(m => {
            const s = R.monsterSave(m, d.save);
            if (s.success) this.msg(ev, `${m.label} entgeht dem Netz.`);
            else { m.cs.webbed = true; this.msg(ev, `${m.label} verfängt sich im Netz!`); }
          });
          break;
        }
        case 'invis':
          ally.cs.invisible = true;
          this.msg(ev, `${ally.name} wird unsichtbar!`);
          break;
        case 'mirror': {
          const n = Dice.rollDice(Dice.extract(d.effect) || '1d4+1', ctx);
          h.cs.mirror = n;
          this.msg(ev, `${n} Spiegelbilder umgeben ${h.name}!`);
          break;
        }
        case 'haste': {
          const r = Dice.rollDice(d.duration_rounds, ctx);
          this.livingHeroes().forEach(x => { x.cs.hasted = r; });
          ev.push({ t: 'fx', kind: 'buff' });
          this.msg(ev, `Die Gruppe ist beschleunigt (${r} Runden)!`);
          break;
        }
        case 'fireball':
        case 'bolt': {
          const targets = kind === 'fireball' ? this.activeEnemies() : this.groupOf(cmd.target);
          const dmg = Dice.rollDice(d.dice, ctx);
          ev.push({ t: 'fx', kind: kind === 'fireball' ? 'fire' : 'bolt' }, { t: 'sfx', id: kind === 'fireball' ? 'fire' : 'bolt' });
          targets.forEach(m => {
            if (kind === 'fireball' && R.monHas(m, 'fire_immune')) { this.msg(ev, `${m.label} ist immun gegen Feuer!`); return; }
            const s = R.monsterSave(m, d.save);
            const dd = s.success ? Math.floor(dmg / 2) : dmg;
            this.msg(ev, `${m.label}: ${dd} Schaden${s.success ? ' (halb)' : ''}!`);
            this.damageMonster(m, dd, ev, { fire: kind === 'fireball' });
          });
          break;
        }
        default:
          this.msg(ev, 'Der Zauber verpufft wirkungslos.');
      }
    }

    useItem(h, cmd, ev) {
      const name = cmd.item;
      const inv = this.env.inventory;
      const label = BF.tr('item', name);
      if (!inv.has(name)) { this.msg(ev, `${h.name} sucht vergeblich: ${label} ist aufgebraucht!`); return; }
      if (name === 'Potion of Healing') {
        const t = cmd.target && !cmd.target.isMonster ? cmd.target : h;
        if (!R.isAlive(t)) { this.msg(ev, `Für ${t.name} kommt jede Hilfe zu spät.`); return; }
        inv.remove(name, 1);
        const amt = Dice.rollDice(Dice.extract(R.itemDef(name).def.effect));
        this.msg(ev, t === h ? `${h.name} trinkt einen Heiltrank.` : `${h.name} gibt ${t.name} einen Heiltrank.`);
        this.healHero(t, amt, ev);
        this.msg(ev, `${t.name} erhält ${amt} TP zurück.`);
        return;
      }
      const t = this.retarget(cmd.target);
      if (!t) return;
      inv.remove(name, 1);
      h.cs.invisible = false;
      if (name === 'Holy Water') {
        this.msg(ev, `${h.name} wirft Weihwasser auf ${t.label}!`);
        if (!this.throwAttack(h, t, ev)) return;
        if (!t.info.undead) { this.msg(ev, 'Das Weihwasser zeigt keine Wirkung.'); return; }
        const d = Dice.rollDice(Dice.extract(R.itemDef(name).def.effect));
        ev.push({ t: 'sfx', id: 'holy' });
        this.msg(ev, `Es zischt! ${d} Schaden!`);
        this.damageMonster(t, d, ev);
      } else if (name === 'Oil Flask') {
        this.msg(ev, `${h.name} schleudert brennendes Öl auf ${t.label}!`);
        if (!this.throwAttack(h, t, ev)) return;
        if (R.monHas(t, 'fire_immune')) { this.msg(ev, `${t.label} ist immun gegen Feuer!`); return; }
        const d = Dice.rollDice('1d8');
        ev.push({ t: 'fx', kind: 'fire' }, { t: 'sfx', id: 'fire' });
        this.msg(ev, `Flammen! ${d} Schaden!`);
        this.damageMonster(t, d, ev, { fire: true });
        if (t.hp > 0) t.cs.burning = 1;
      }
    }

    turnUndead(h, ev) {
      this.msg(ev, `${h.name} hebt das heilige Symbol!`);
      ev.push({ t: 'sfx', id: 'holy' }, { t: 'fx', kind: 'light' });
      const undead = this.activeEnemies().filter(m => m.info.undead);
      if (!undead.length) { this.msg(ev, 'Hier gibt es keine Untoten.'); return; }
      const roll = RNG.die(20);
      const pool0 = Dice.rollDice('2d6');
      let pool = pool0, turned = 0, first = true;
      undead.slice().sort((a, b) => a.hd - b.hd).forEach(m => {
        const need = R.turnUndeadTarget(h.level, m.info.undead);
        this.dice(ev, `${m.label}: W20 ${roll}, benötigt ${need === null ? '-' : need}`);
        if (need === null || roll < need) return;
        if (!first && pool < m.hd) return;               // TW-Vorrat (2W6) erschöpft
        pool -= m.hd;
        first = false;
        m.cs.turned = true;
        turned++;
        ev.push({ t: 'enemyGone', mon: m, how: 'turn' });
        this.msg(ev, `${m.label} flieht vor dem heiligen Licht!`);
      });
      if (turned) this.dice(ev, `2W6 TW-Vorrat: ${pool0}`);
      else this.msg(ev, 'Die Untoten trotzen dem Symbol!');
    }

    hide(h, ev) {
      let pct = R.thiefSkills(h).hide;
      const rh = R.race(h).hide;
      if (rh) pct = Math.max(pct, this.env.dungeon ? rh.dungeon : rh.outdoor);
      const roll = RNG.die(100);
      this.dice(ev, `W100 ${roll} gegen ${pct}%`);
      if (roll <= pct) {
        h.cs.hidden = true;
        h.cs.hiddenRound = this.round;
        this.msg(ev, `${h.name} verschwindet in den Schatten!`);
      } else this.msg(ev, `${h.name} findet kein Versteck.`);
    }

    flee(h, ev) {
      if (!this.env.canFlee) { this.msg(ev, 'Es gibt kein Entkommen!'); return; }
      const foes = this.activeEnemies();
      const em = foes.length ? Math.max(...foes.map(m => m.move)) : 0;
      const chance = Math.max(10, Math.min(90, 50 + (this.env.partyMove - em)));
      const roll = RNG.die(100);
      this.dice(ev, `Flucht: W100 ${roll} gegen ${chance}%`);
      if (roll <= chance) {
        this.result = 'fled';
        ev.push({ t: 'sfx', id: 'flee' });
        this.msg(ev, 'Die Gruppe flieht!');
      } else this.msg(ev, 'Die Flucht misslingt!');
    }

    /* ---------- Belohnung ---------- */
    rewards() {
      const ev = [];
      const defeated = this.enemies.filter(m => m.hp <= 0 || m.cs.turned || m.cs.charmed);
      const fled = this.enemies.some(m => m.cs.fled);
      const xp = defeated.reduce((s, m) => s + m.xp, 0);
      let gold = this.env.bonusGold || 0;
      defeated.forEach(m => {
        if (!m.info.noGold) gold += Dice.rollDice(`${Math.max(1, Math.ceil(m.hd))}d6`);
      });
      const total = Math.floor((xp + (this.env.treasureXP ? gold : 0)) * this.env.xpMult);
      const alive = this.livingHeroes();
      this.msg(ev, fled && !defeated.length ? 'Die Gegner sind geflohen.' : 'Sieg!');
      if (!alive.length) return { ev, gold: 0, xp: 0 };
      const share = Math.floor(total / alive.length);
      if (total > 0) this.msg(ev, `${total} EP, je Held ${share} EP.`);
      if (gold > 0) this.msg(ev, `Ihr findet ${gold} Goldmünzen.`);
      alive.forEach(h => {
        const got = R.awardXP(h, share);
        if (got < share) this.dice(ev, `${h.name}: max. 1 Stufe pro Vergabe`);
        const lv = R.levelUp(h);
        if (lv.length) {
          ev.push({ t: 'sfx', id: 'levelup' });
          lv.forEach(t => this.msg(ev, t));
        }
      });
      return { ev, gold, xp: total, kills: defeated.length };
    }

    /** Aufräumen nach dem Kampf (flüchtige Zustände entfernen) */
    cleanup() { this.party.forEach(h => { h.cs = {}; h.cmd = null; }); }

    /* ---------- Automatischer Kampf (Tests / KI) ---------- */
    autoCommands() {
      this.party.forEach(h => {
        if (!this.heroCanAct(h)) return;
        h.cmd = { type: 'attack', target: RNG.pick(this.activeEnemies()) };
      });
    }
    runAuto(maxRounds) {
      const log = [];
      const push = evs => evs.forEach(e => { if (e.t === 'msg') log.push(e.text); });
      push(this.start());
      for (let r = 0; r < (maxRounds || 50) && !this.result; r++) {
        this.autoCommands();
        push(this.beginRound());
        let evs;
        while ((evs = this.step()) !== null) push(evs);
        push(this.endRound());
      }
      return log;
    }
  }

  BF.Spells = Spells;
  BF.CombatEngine = CombatEngine;
})(globalThis.BF = globalThis.BF || {});
