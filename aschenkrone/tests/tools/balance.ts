declare const process: { argv: string[] };
import { botRun } from '../bot';
const seeds = [1234, 7, 42, 99, 2024, 31337];
const sloppy = process.argv.includes('--sloppy');
// default: the bot takes the Chronicler's tasks and journal pages along (--noquests: without)
const quests = !process.argv.includes('--noquests');
// --notalents: the bot never spends talent points (compare with V3)
const talents = !process.argv.includes('--notalents');
// default: the bot goes to the traders after every floor (sells junk, buys potions and gear); --noshop: never
const shop = !process.argv.includes('--noshop');
for (const s of seeds) {
  const r = botRun(s, 40, { ...(sloppy ? { skills: false, potionAt: 0.2 } : {}), quests, talents, shop });
  const e = r.econ;
  const g = r.g;
  console.log(`seed ${s}: ${g.mode} in ${r.minutes.toFixed(1)} min (sim) · level ${g.hero.level} · deaths ${g.stats.deaths} · kills ${g.stats.kills} · floors ${r.floorTimes.map((t) => t.toFixed(0)).join('/')} s · minHP ${(r.minHp*100).toFixed(0)} % · potions ${r.potions} · dmg ${r.dmgTaken} · levels at exits ${r.levels.join('/')} · best ${g.stats.best?.name ?? '-'} (${g.stats.best?.rarity})${quests ? ` · tasks ${g.progress.quest.index}/6 · pages ${g.progress.pages.length}` : ''} · runes ${g.hero.runesFound.length} (${Object.values(g.hero.runes).join(',')})`);
  console.log(`   shards: earned ${e.earned} + sold ${e.sold} · potions bought ${e.potionsBought} (${e.potionShards}) · gear bought ${e.gearBought} (${e.gearShards}) · left ${g.hero.shards} · drops rare ${e.rares} / glutgeschmiedet ${e.uniques}`);
}
