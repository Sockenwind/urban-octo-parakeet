import { describe, expect, it } from 'vitest';
import { RUNES, runeSkillsOf, runesOf } from '../src/data/runes';
import { SKILL_UNLOCK } from '../src/data/skills';
import { CLASSES } from '../src/data/classes';
import { TALENTS, TIER_GATE, canLearn, ranksValid, sumTalents, talentPoints, type TalentId } from '../src/data/talents';
import { hurtHero, killEnemy } from '../src/game/combat';
import { Game } from '../src/game/game';
import { addXp } from '../src/game/progression';
import { addRune, grantRune, hasRune, setRune } from '../src/game/runes';
import { applySave, makeSave, parseSave } from '../src/game/save';
import { freePoints, learnTalent, resetTalents } from '../src/game/talents';
import { acceptQuest, turnInQuest } from '../src/game/quests';
import { xpToNext } from '../src/data/balance';
import { T } from '../src/i18n/de';
import { talentText } from '../src/ui/heroBook';

function heroAt(level: number, seed = 5): Game {
  const g = new Game(seed);
  g.startFloor(1);
  g.hero.level = level;
  g.recomputeStats();
  g.hero.hp = g.hero.stats.maxHp;
  return g;
}

/** A spot in a room without braziers or enemies close by. */
function quietSpot(g: Game): void {
  const room = g.layout.rooms.find((r) => !g.layout.braziers.some((b) => Math.hypot(b.x - r.cx, b.y - r.cy) < 9))!;
  g.hero.x = g.hero.px = room.cx + 0.5;
  g.hero.y = g.hero.py = room.cy + 0.5;
  g.enemies = [];
}

function learn(g: Game, id: TalentId, n: number): void {
  for (let i = 0; i < n; i++) expect(learnTalent(g, id)).toBe('ok');
}

describe('skills by level', () => {
  it('only Glutschlag and the roll at level 1; the others open one after another', () => {
    expect(CLASSES.ritter.bar.filter((s) => SKILL_UNLOCK[s] === 1)).toEqual(['glutschlag', 'rolle']);
    expect(CLASSES.weberin.bar.filter((s) => SKILL_UNLOCK[s] === 1)).toEqual(['lichtnadel', 'rolle']);
    const g = heroAt(1);
    quietSpot(g);
    const fails: string[] = [];
    g.bus.on('fail', (e) => fails.push(`${e.reason}:${e.skill}`));
    g.hero.glut = 100;
    g.queueSkill('schildsturm', g.hero.x + 3, g.hero.y);
    g.step(1 / 60);
    expect(g.hero.action).toBeNull();
    expect(fails).toEqual(['locked:schildsturm']);
    expect(T.skillLocked(SKILL_UNLOCK.schildsturm)).toContain('4');
    g.hero.level = 4;
    g.queueSkill('schildsturm', g.hero.x + 3, g.hero.y);
    g.step(1 / 60);
    expect(g.hero.action?.kind).toBe('charge');
  });

  it('announces a new skill on the level that unlocks it', () => {
    const g = heroAt(1);
    const learned: string[] = [];
    g.bus.on('skillUnlocked', (e) => learned.push(e.skill));
    let xp = 0;
    for (let l = 1; l < 8; l++) xp += xpToNext(l);
    addXp(g, xp);
    expect(g.hero.level).toBe(8);
    expect(learned).toEqual(['flammenwirbel', 'schildsturm', 'aschenschrei', 'glutnova']);
  });
});

describe('talents', () => {
  it('three branches of eight, every talent has a readable text', () => {
    for (const b of ['bollwerk', 'flamme', 'zorn']) expect(TALENTS.filter((d) => d.branch === b).length).toBe(8);
    for (const d of TALENTS)
      for (let r = 1; r <= d.maxRank; r++) {
        const s = talentText(d.id, r);
        expect(s).not.toMatch(/undefined|NaN/);
        expect(s.length).toBeGreaterThan(8);
      }
  });

  it('one point per level, deeper tiers open with points in the branch', () => {
    expect(talentPoints(1)).toBe(0);
    expect(talentPoints(10)).toBe(9);
    const g = heroAt(1);
    expect(learnTalent(g, 'wucht')).toBe('noPoints');
    g.hero.level = 12;
    expect(freePoints(g)).toBe(11);
    expect(learnTalent(g, 'raserei')).toBe('tierLocked');
    learn(g, 'wucht', 3);
    expect(learnTalent(g, 'wucht')).toBe('maxed');
    learn(g, 'raserei', 3);
    learn(g, 'blutdurst', 2);
    expect(canLearn(g.hero.talents, g.hero.level, 'todesstoss')).toBe('tierLocked');
    learn(g, 'blutdurst', 1);
    expect(TIER_GATE[3]).toBe(9);
    learn(g, 'todesstoss', 1);
    expect(freePoints(g)).toBe(1);
    expect(g.hero.stats.keystones.has('todesstoss')).toBe(true);
    // the knight earned exactly these points: no other branch can borrow them
    expect(ranksValid(g.hero.talents, 12)).toBe(true);
    expect(ranksValid(g.hero.talents, 9)).toBe(false);
    expect(ranksValid({ todesstoss: 1 }, 50)).toBe(false);
  });

  it('talents change the hero’s values', () => {
    const g = heroAt(10);
    const before = { ...g.hero.stats };
    learn(g, 'zaeheHaut', 3);
    learn(g, 'eisenhaut', 2);
    learn(g, 'feldscher', 1);
    learn(g, 'sturmbrecher', 2);
    const s = g.hero.stats;
    expect(s.maxHp).toBe(Math.round(before.maxHp * 1.15));
    expect(s.armor).toBe(Math.round(before.armor * 1.16));
    expect(s.potionHeal).toBeCloseTo(0.45);
    expect(s.chargeCd).toBe(4);
    expect(s.chargeStun).toBeCloseTo(1.6);
    expect(sumTalents({ wucht: 2, falkenauge: 3 }).stats).toEqual({ dmgPct: 12, critChance: 6 });
  });

  it('the Chronicler gives the points back for shards', () => {
    const g = heroAt(6);
    learn(g, 'glutherz', 3);
    const glut = g.hero.stats.glutMax;
    g.hero.shards = 10;
    expect(resetTalents(g)).toBe(false);
    g.hero.shards = 200;
    expect(resetTalents(g)).toBe(true);
    expect(g.hero.shards).toBe(140);
    expect(freePoints(g)).toBe(5);
    expect(g.hero.stats.glutMax).toBe(glut - 30);
  });

  it('Letzte Bastion survives one deadly hit, then needs time', () => {
    const g = heroAt(12);
    learn(g, 'zaeheHaut', 3);
    learn(g, 'eisenhaut', 3);
    learn(g, 'standhaft', 3);
    learn(g, 'letzteBastion', 1);
    // (unblockable: the start shield must not catch it)
    hurtHero(g, 99999, 1, undefined, undefined, true);
    expect(g.hero.dead).toBe(false);
    expect(g.hero.hp).toBe(1);
    expect(g.hero.invulnT).toBeGreaterThan(0);
    g.hero.invulnT = 0;
    hurtHero(g, 99999, 1, undefined, undefined, true);
    expect(g.hero.dead).toBe(true);
  });
});

describe('Glutrunen', () => {
  it('twelve runes per class, three per skill, every one with a text', () => {
    expect(RUNES.length).toBe(24);
    for (const cls of ['ritter', 'weberin'] as const) expect(runeSkillsOf(cls).flatMap((s) => runesOf(s)).length).toBe(12);
    for (const r of RUNES) expect(T.heroBook.runes.texts[r.id].text).not.toMatch(/undefined|NaN/);
  });

  it('a found rune is active when its skill has none; only found runes can be set', () => {
    const g = heroAt(8);
    expect(setRune(g, 'flammenwirbel', 'sog')).toBe(false);
    addRune(g, 'sog');
    expect(hasRune(g.hero, 'sog')).toBe(true);
    addRune(g, 'feuerspur');
    expect(hasRune(g.hero, 'feuerspur')).toBe(false);
    expect(setRune(g, 'flammenwirbel', 'feuerspur')).toBe(true);
    expect(hasRune(g.hero, 'sog')).toBe(false);
    expect(setRune(g, 'glutnova', 'feuerspur')).toBe(false);
  });

  it('runes for learned skills come first, none twice', () => {
    const g = heroAt(2);
    const got = new Set<string>();
    for (let i = 0; i < 3; i++) got.add(grantRune(g)!);
    expect([...got].every((id) => RUNES.find((r) => r.id === id)!.skill === 'flammenwirbel')).toBe(true);
    for (let i = 0; i < 9; i++) expect(grantRune(g)).not.toBeNull();
    expect(grantRune(g)).toBeNull();
    expect(new Set(g.hero.runesFound).size).toBe(12);
  });

  it('the first elite of a zone and the pit warden always leave one', () => {
    const g = heroAt(5);
    quietSpot(g);
    const e = g.spawnEnemy('aschling', g.hero.x + 1, g.hero.y, 3);
    e.elite = ['flink'];
    killEnemy(g, e);
    const rune = g.objects.find((o) => o.kind === 'rune');
    expect(rune).toBeDefined();
    expect(g.progress.runeZones).toEqual(['stollen']);
    // lying right next to the knight: walking there picks it up
    g.hero.x = rune!.x;
    g.hero.y = rune!.y;
    g.step(1 / 60);
    expect(rune!.active).toBe(true);
    expect(g.hero.runesFound).toEqual([rune!.rune]);
    const boss = g.spawnEnemy('aschling', g.hero.x + 1, g.hero.y, 3);
    boss.boss = { phase: 1, move: 'hammer', awake: true, summonT: 0, caged: false } as unknown as typeof boss.boss;
    killEnemy(g, boss);
    expect(g.hero.runesFound.length).toBe(2);
  });

  it('tasks of the Chronicler pay with runes', () => {
    const g = new Game(3);
    g.startHub();
    acceptQuest(g);
    g.progress.maxFloor = 2;
    turnInQuest(g);
    expect(g.hero.runesFound.length).toBe(0);
    acceptQuest(g);
    g.progress.pages = [0, 1];
    g.progress.delivered = [0, 1];
    expect(turnInQuest(g)).not.toBeNull();
    expect(g.hero.runesFound.length).toBe(1);
  });

  it('runes change what a skill does', () => {
    const g = heroAt(8);
    quietSpot(g);
    const h = g.hero;
    // Gebündelte Glut: only half the glut
    addRune(g, 'buendel');
    h.glut = 100;
    g.queueSkill('glutnova', h.x + 1, h.y);
    g.step(1 / 60);
    expect(h.glut).toBeCloseTo(50, 0);
    // Feuerspur: burning ground under the whirl
    addRune(g, 'feuerspur');
    h.action = null;
    h.glut = 80;
    g.queueSkill('flammenwirbel', h.x + 1, h.y);
    for (let i = 0; i < 40; i++) g.step(1 / 60);
    expect(g.hazards.some((z) => z.faction === 'hero')).toBe(true);
    // Kampfruf: more damage for a while
    addRune(g, 'kampfruf');
    h.action = null;
    h.glut = 80;
    g.queueSkill('aschenschrei', h.x + 1, h.y);
    for (let i = 0; i < 40; i++) g.step(1 / 60);
    expect(h.rageT).toBeGreaterThan(5);
  });
});

describe('save games with talents and runes', () => {
  it('round-trips talents, the rune book and the zones', () => {
    const g = heroAt(9);
    learn(g, 'wucht', 3);
    learn(g, 'raserei', 1);
    addRune(g, 'sog');
    addRune(g, 'erdstoss');
    addRune(g, 'feuerspur');
    setRune(g, 'flammenwirbel', 'feuerspur');
    g.progress.runeZones = ['stollen'];
    const s = parseSave(JSON.parse(JSON.stringify(makeSave(g))))!;
    const g2 = new Game(s.seed);
    applySave(g2, s);
    expect(g2.hero.talents).toEqual({ wucht: 3, raserei: 1 });
    expect(g2.hero.runesFound).toEqual(['sog', 'erdstoss', 'feuerspur']);
    expect(g2.hero.runes).toEqual({ flammenwirbel: 'feuerspur', schildsturm: 'erdstoss' });
    expect(g2.progress.runeZones).toEqual(['stollen']);
    expect(g2.hero.stats.dmgPct).toBeCloseTo(g.hero.stats.dmgPct);
  });

  it('gives back talents that do not fit and drops unknown runes', () => {
    const g = heroAt(4);
    const raw = JSON.parse(JSON.stringify(makeSave(g)));
    raw.hero.talents = { wucht: 3, falkenauge: 3 };
    raw.hero.runesFound = ['sog', 'gibtsnicht', 'sog'];
    raw.hero.runes = { flammenwirbel: 'sog', glutnova: 'sog', schildsturm: 'erdstoss' };
    raw.progress.runeZones = ['stollen', 'mond', 'stollen'];
    const s = parseSave(raw)!;
    expect(s.hero.talents).toEqual({});
    expect(s.hero.runesFound).toEqual(['sog']);
    expect(s.hero.runes).toEqual({ flammenwirbel: 'sog' });
    expect(s.progress.runeZones).toEqual(['stollen']);
  });

  it('a save from V3 keeps the slain warden and starts with free points', () => {
    const g = heroAt(7);
    g.progress.bossKilled = true;
    const raw = JSON.parse(JSON.stringify(makeSave(g)));
    raw.version = 3;
    delete raw.hero.talents;
    delete raw.hero.runesFound;
    delete raw.hero.runes;
    delete raw.progress.runeZones;
    const s = parseSave(raw)!;
    expect(s.progress.bossKilled).toBe(true);
    expect(s.hero.talents).toEqual({});
    expect(s.hero.runesFound).toEqual([]);
    const g2 = new Game(s.seed);
    applySave(g2, s);
    expect(freePoints(g2)).toBe(6);
  });
});
