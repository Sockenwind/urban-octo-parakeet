import { botRun } from '../bot';
const seeds = [1234, 7, 42, 99, 2024, 31337];
for (const s of seeds) {
  const r = botRun(s);
  const g = r.g;
  console.log(`seed ${s}: ${g.mode} in ${r.minutes.toFixed(1)} min (sim) · level ${g.hero.level} · deaths ${g.stats.deaths} · kills ${g.stats.kills} · floors ${r.floorTimes.map((t) => t.toFixed(0)).join('/')} s · minHP ${(r.minHp*100).toFixed(0)} % · potions ${r.potions} · dmg ${r.dmgTaken} · levels at exits ${r.levels.join('/')} · best ${g.stats.best?.name ?? '-'} (${g.stats.best?.rarity})`);
}
