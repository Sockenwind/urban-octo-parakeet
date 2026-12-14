declare const process: { argv: string[] };
import { botRun } from '../bot';
import { armorReduction } from '../../src/data/balance';
import { estimateDps } from '../../src/items/stats';
import { Achievements } from '../../src/game/achievements';
import { ACHIEVEMENTS } from '../../src/data/achievements';
import { QUESTS } from '../../src/data/quests';
const seeds = [1234, 7, 42, 99, 2024, 31337];
const sloppy = process.argv.includes('--sloppy');
// default: the bot takes the Chronicler's tasks and journal pages along (--noquests: without)
const quests = !process.argv.includes('--noquests');
// --notalents: the bot never spends talent points (compare with V3)
const talents = !process.argv.includes('--notalents');
// default: the bot goes to the traders after every floor (sells junk, buys potions and gear); --noshop: never
const shop = !process.argv.includes('--noshop');
// default: the greedy smith-bot reforges whatever it can afford (the worst case for the forge); --nocraft: never
const craft = !process.argv.includes('--nocraft');
// default: all three acts, down to the Extinguished; --act1: stop at the pit warden, --act2: at the wax saint
const acts = process.argv.includes('--act1') ? 1 : process.argv.includes('--act2') ? 2 : 3;
// --shafts[=minutes]: after the Extinguished break the crown and go down the Glutschächte (default 60 sim minutes)
const shaftArg = process.argv.find((a) => a.startsWith('--shafts'));
const shafts = shaftArg ? Number(shaftArg.split('=')[1] ?? 60) || 60 : 0;
for (const s of seeds) {
  // achievements as one fresh profile per seed: what a single playthrough unlocks
  const ach = new Achievements();
  const deathFloors: number[] = [];
  const r = botRun(s, [40, 90, 150][acts - 1], { ...(sloppy ? { skills: false, potionAt: 0.2 } : {}), quests, talents, shop, craft, acts, shafts, onGame: (g) => {
    ach.attach(g);
    g.bus.on('heroDeath', () => deathFloors.push(g.floor));
  } });
  const e = r.econ;
  const g = r.g;
  console.log(`seed ${s}: ${r.won ? 'won' : g.mode} in ${r.minutes.toFixed(1)} min (sim, acts end ${r.actTimes.map((t) => (t / 60).toFixed(0)).join('/')} min) · floor ${g.floor} · level ${g.hero.level} · deaths ${g.stats.deaths} · kills ${g.stats.kills} · floors ${r.floorTimes.map((t) => t.toFixed(0)).join('/')} s · minHP ${(r.minHp*100).toFixed(0)} % · potions ${r.potions} · dmg ${r.dmgTaken} · levels at exits ${r.levels.join('/')} · best ${g.stats.best?.name ?? '-'} (${g.stats.best?.rarity})${quests ? ` · tasks ${g.progress.quest.index}/${QUESTS.length} · pages ${g.progress.pages.length}` : ''} · runes ${g.hero.runesFound.length} (${Object.values(g.hero.runes).join(',')})`);
  console.log(`   deaths per floor: ${[...Array(16).keys()].map((i) => deathFloors.filter((f) => f === i + 1).length).join(' ')}`);
  console.log(`   shards: earned ${e.earned} + sold ${e.sold} · potions bought ${e.potionsBought} (${e.potionShards}) · gear bought ${e.gearBought} (${e.gearShards}) · left ${g.hero.shards} · drops rare ${e.rares} / glutgeschmiedet ${e.uniques}`);
  const st = g.hero.stats;
  const ehp = st.maxHp / (1 - armorReduction(st.armor, 11));
  console.log(`   forge: ${e.reforges} reforges (${e.reforgeShards} shards) · ${e.salvaged} salvaged · end: dps ${estimateDps(st).toFixed(1)} · ehp ${ehp.toFixed(0)} · materials ${g.hero.materials.asche}/${g.hero.materials.kerne}`);
  if (shafts) {
    const runs = r.shaftRuns.map((x) => `${x.depth} (${(x.time / 60).toFixed(0)} min, ${x.deaths} deaths, level ${x.level})`);
    const deepest = Math.max(0, ...r.shaftRuns.map((x) => x.depth));
    console.log(`   shafts: deepest ${deepest} · runs ${runs.join(' / ')}`);
    console.log(`   shaft deaths per depth: ${[...Array(deepest).keys()].map((i) => r.shaftDeaths[i + 1] ?? 0).join(' ')} · bosses ${g.progress.shaft.bosses}`);
  }
  const missing = ACHIEVEMENTS.filter((d) => !ach.unlocked.has(d.id)).map((d) => `${d.id} ${ach.stats[d.stat]}/${d.goal}`);
  console.log(`   achievements ${ach.count}/${ACHIEVEMENTS.length} · missing: ${missing.join(', ')}`);
}
