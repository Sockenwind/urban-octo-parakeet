// Difficulty tuning: runs the normal and the sloppy bot over six seeds under several settings at once.
// Each setting multiplies the current data (enemy damage/life/xp, boss, quest xp) or replaces a SCALING or ELITE value:
//   npm run tune -- --cfg='[{"name":"base"},{"name":"harder","dmg":1.15,"sdmg":1.16,"bossHp":1.2}]'
// Prints wins, deaths (and on which floors), potions, lowest life, minutes, levels and boss fight seconds.
declare const process: { argv: string[] };
import { botRun } from '../bot';
import { ELITE, ENEMIES } from '../../src/data/enemies';
import { HERO, SCALING } from '../../src/data/balance';
import { QUESTS } from '../../src/data/quests';

type Cfg = { name: string; dmg?: number; hp?: number; boss?: number; bossHp?: number; sdmg?: number; eliteDmg?: number; eliteHp?: number; regen?: number; xpq?: number; xp?: number; ward?: number; armor?: number; burst?: number; split?: number };
const W = (o: object) => o as Record<string, number>;
const orig = {
  enemies: Object.fromEntries(Object.entries(ENEMIES).map(([k, d]) => [k, { dmg: d.dmg, hp: d.hp, xp: d.xp }])),
  scaling: { ...SCALING },
  regen: HERO.regenPct,
  elite: { ...ELITE },
  xpq: QUESTS.map((q) => q.reward.xpShare),
};
function apply(c: Cfg) {
  for (const [k, d] of Object.entries(ENEMIES)) {
    const o = orig.enemies[k];
    const isBoss = k === 'grubenvogt' || k === 'wachsheilige';
    W(d).dmg = o.dmg * (isBoss ? (c.boss ?? c.dmg ?? 1) : (c.dmg ?? 1));
    W(d).hp = o.hp * (isBoss ? (c.bossHp ?? 1) : (c.hp ?? 1));
    W(d).xp = o.xp * (c.xp ?? 1);
  }
  W(SCALING).dmg = c.sdmg ?? orig.scaling.dmg;
  W(SCALING).eliteDmg = c.eliteDmg ?? orig.scaling.eliteDmg;
  W(SCALING).eliteHp = c.eliteHp ?? orig.scaling.eliteHp;
  W(HERO).regenPct = c.regen ?? orig.regen;
  // elite affixes (ENTSCHEIDUNGEN 70): what the ward lets through, the front armor, the burst, the copies' life
  W(ELITE).wardTaken = c.ward ?? orig.elite.wardTaken;
  W(ELITE).armorTaken = c.armor ?? orig.elite.armorTaken;
  W(ELITE).burstMult = c.burst ?? orig.elite.burstMult;
  W(ELITE).splitHp = c.split ?? orig.elite.splitHp;
  QUESTS.forEach((q, i) => (W(q.reward).xpShare = orig.xpq[i] * (c.xpq ?? 1)));
}

const seeds = [1234, 7, 42, 99, 2024, 31337];
const arg = process.argv.find((a) => a.startsWith('--cfg='));
const cfgs: Cfg[] = arg ? JSON.parse(arg.slice(6)) : [{ name: 'base' }];
// default: both acts (down to the wax saint); --act1: stop at the pit warden
const acts = process.argv.includes('--act1') ? 1 : 2;
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const c of cfgs) {
  apply(c);
  for (const sloppy of [false, true]) {
    const df: number[] = [];
    const bt: number[] = [];
    const rs = seeds.map((s) => botRun(s, acts === 2 ? 90 : 45, { acts, ...(sloppy ? { skills: false, potionAt: 0.2 } : {}), quests: true, talents: true, shop: true, craft: true, onGame: (g) => { g.bus.on('heroDeath', () => df.push(g.floor)); let w = 0; g.bus.on('bossWake', () => (w = g.time)); g.bus.on('victory', () => bt.push(g.time - w)); } }));
    const wins = rs.filter((r) => r.won).length;
    const deaths = rs.map((r) => r.g.stats.deaths);
    console.log(
      `${c.name.padEnd(28)} ${sloppy ? 'sloppy' : 'normal'} · wins ${wins}/6 · deaths ${deaths.join('/')} · potions ${rs.map((r) => r.potions).join('/')} · minHP med ${(med(rs.map((r) => r.minHp)) * 100).toFixed(0)} % · min ${rs.map((r) => r.minutes.toFixed(0)).join('/')} · lv ${rs.map((r) => r.g.hero.level).join('/')} · exits ${rs[0].levels.join('/')} · death floors ${df.sort().join('')} · boss s ${bt.map((t) => t.toFixed(0)).join('/')}`,
    );
  }
}
